# Simulation model: what the code does and what it assumes

This file is the companion of `docs/design.md` ("Simulation model") for the code in `src/sim/`. Sources are keys from `docs/research/formation.md` and `docs/research/presets.md`. Numbers marked "numerical" are not from the literature: they exist so the grid model behaves, and hill climbing may tune the ones flagged `uncertain` in `src/sim/params.ts`.

## Frame and conventions

- Cubic grid of `n^3` cells (default 128, multiples of 8, 96 to 192), box edge `boxCm` from the preset's cavity spec, cell size `h = boxCm / n`.
- +Y is up (gravity is -Y). Cell `(x, y, z)` has its centre at `((x + 0.5) / n - 0.5) * boxCm`. Crystal seed positions are in cell units with centres at integer + 0.5.
- Cavity generator (`cavity.ts`): host nodule (ellipsoid plus value-noise bumps), cavity (sphere, ellipsoid or lens, optional flattened floor for the Parana cap shape, surface noise), fluid inside, outside air around. Everything is a pure function of position and seed, so it is deterministic.
- Time: `yearsPerStep` (default 1000 yr) per step; `totalSteps = ceil(total years / yearsPerStep)`.

## One step (kernels in `src/sim/gpu/`)

1. `supply`: for each fluid cell, the permeability of the wall it touches. Wall = host, celadonite, chalcedony, opal-CT (porous). Permeability is `1 / (1 + (thickness / sealThicknessCm)^sealExponent)`, where thickness is the path length through solid cells from the host (kept per cell, `thick`). Quartz and calcite are impermeable. This is the sealing mechanism: a thicker lining passes less fluid.
2. `diffuse` x `diffusionIters`: Jacobi diffusion of dissolved silica through fluid cells (no flux into solids), plus recharge: `c += rechargeStep * permeability * (c_in - c)`, with `rechargeStep = 1 - exp(-rechargePerKyr * dt / 1000)`. The inflow concentration follows the preset (pulses included).
3. `nucleate` (three passes): candidate cells are picked by a hash of (cell, step, seed) with probability `nucleationDensity * (growth in cells per step)`, only in the faceted regime, on porous substrate cells with no crystal neighbour. New crystal ids are handed out in cell index order by a three pass stream compaction (count per workgroup, scan, write), so ids never depend on atomic order. The c-axis is drawn uniformly in solid angle from a cone of half angle `cAxisConeDeg` around the inward wall normal (estimated from the solid neighbourhood), with a random roll about the c-axis.
4. `growth` (reads a snapshot, writes changes into `delta`, applied afterwards by `apply`): per fluid cell with a solid face neighbour,
   - amorphous regime (`S_am = c / c_eq,am(T) > samThreshold` and a layer phase allowed): `fill += r * sqrt(k)` where `r` is the rate (below) and `k` the number of solid face neighbours. The `sqrt(k)` weighting makes the front speed independent of orientation on a cubic grid (exact for walls facing (1,0,0), (1,1,0) and (1,1,1)). At `fill >= 1` the cell turns solid, `born` is interpolated inside the step, and the material is opal-CT if `S_am > opalThreshold`, else chalcedony, else celadonite, according to the allowed phases of the stage. Optional gravity layering raises the rate on floors and lowers it under ceilings when `S_am > gravityThreshold`.
   - faceted regime (`S_qz > 1`, not amorphous): a fluid cell touching crystals joins the crystal whose kinetic Wulff polyhedron (exactly `crystalShape.ts`, same WGSL) contains the cell centre, choosing the crystal with the most negative gauge (deepest inside), ties to the lowest id. There is no atomic involved, so the result does not depend on scheduling. Each touching crystal accumulates the driving force of the cell with integer atomics (commutative, so deterministic).
   - Depletion: each growing cell removes `depletionPpm * (cells deposited)` ppm from its own concentration (floor at equilibrium). Mass is conserved only in this local sense (see "Assumptions").
5. `crystal`: the prism half width `m` of each crystal grows by `velQ * mean frontier driving force / 120 ppm` (at most 0.4 cell per step). The other faces keep their rate ratios: `r = m * rateR * (1 + A cos^2 51.79 deg) * terminationElongation`, same for `z` with `rateZ`, with `A = caxisAnisotropy`. A crystal is alive while it has any fluid neighbour.
6. End of growth (`finalize`): the mean wall permeability seen by the fluid decides `sealed` (below `sealThreshold`). Preset `end: 'auto'` keeps water (enhydro) if sealed and at least 64 fluid cells remain, else drains to gas. In the enhydro case the bubble volume is `enhydroBubbleFraction(T at end)` of the water, placed as the top layers of the void (flat meniscus). Geometric selection is not coded anywhere: it comes from crystals blocking each other's frontier cells.

## Time calibration (`calibration.ts`)

Rimstidt and Barnes (1980): `log k- = -0.707 - 2598 / T`, `Ea = 49.8 kJ/mol`, `k-(25 C) = 3.8e-10`. formation.md states that the units of `k-` are uncertain, so absolute rates are anchored, not derived:

1. Literal anchor. Reading `k-` as a flux coefficient in mol m^-2 s^-1 per (mol/kg), a driving force of 120 ppm SiO2 (2.0e-3 mol/kg) gives `J = 7.6e-13 mol m^-2 s^-1` and, with the quartz molar volume 22.7 cm^3/mol, `v = 5.4e-8 cm/yr` at 25 C. That is the value returned by `literalVelocity25CmPerYear()`.
2. Temperature: `v(T) = v(25) * exp(-Ea/R (1/T - 1/298.15))`, with the activation energy `activationEnergyKJ`.
3. Driving force: rate proportional to the excess over saturation `(c - c_eq)` in ppm, relative to 120 ppm (Rimstidt and Barnes: rate is proportional to the distance from equilibrium, not to the ratio). Quartz and amorphous silica use the same `k-`, as in formation.md; `quartzRateFactor` (default 0.8) lowers faceted growth (Sunagawa: spiral growth is slower than rough growth, qualitative).
4. Calibration factor `rateScale` (default 30, range 1 to 200). The literal anchor gives 1e8 years for a 3 cm lining, far beyond the 10^4 to 10^7 year episodes of formation.md section 8 (Golobradovo: about 12 Myr in total). The factor lifts the rate to about 1.6e-6 cm/yr at 25 C and 120 ppm excess. It stands for the effective surface of fibrous growth (chalcedony has a specific surface far above a smooth face) and for flow-through, both missing from `k-`. It is flagged `uncertain`.
5. Supply limit: the sim is not only kinetic. With `depletionPpm` (default 1500 ppm per cell of deposit) and `rechargePerKyr` (default 0.4 per 1000 yr at full permeability) the lining grows at about `rechargeRate * permeability * (c_in - c_eq) / depletion` cells per year when supply limits it. This is the "supply rate, not growth kinetics, sets the time scale" statement of formation.md section 1 (1700 L of 100 mg/L fluid per 5 cm cavity, Cartwright2026). Kinetics and supply act in series: the concentration at the wall adjusts until both agree.
6. Preset durations are sim choices (presets.md: "relative durations are always sim choices"). They were set so that at the default calibration the rim thicknesses match presets.md (celadonite about 1 to 2 mm, Moroccan opal-CT rim 0.4 cm at 80 C) and the stages end with the geometry the literature describes (Parana: hollow, druse of 1 to 2 cm points; Moroccan: about 99 percent filled; enhydro: sealed with water). Totals are 0.3 to 2.8 Myr, inside the stated range. The science hill climb shortened the Parana celadonite stage and lengthened both quartz-geode stages (see `hillclimb/log.md`).

At default settings `cellsPerStep` stays below 0.5 cell per step per 120 ppm of excess (the kernels cap the rate at 0.5 cell per step).

## Assumptions and simplifications

- Single solute (SiO2); Fe, Mn, Al and pigment only tint cells through the timeline texture and the crystal chemistry word (formation.md, simplification 1).
- Mass is not conserved globally: filling a cavity needs about 10^7 pore volumes, which a grid cannot represent. `depletionPpm` stands in for it (Heaney and Davis: depletion at the growing tips).
- Diffusion and mixing are numerical (`diffusionAlpha`, `diffusionIters`); real cavity fluid also convects.
- Calcite reuses the quartz polyhedron with ratios 1 : 1 : 1 and a weak elongation (`calciteAnisotropy`), driven by the stage's `calcite` track instead of silica, and nucleates on any solid.
- A crystal's chemistry word is packed at birth (Fe, Al, Mn bytes scaled to 125, 3400 and 100 ppm, dose byte). Zoning inside a crystal (amethyst only in later layers) must be read from `timeline(born)` per cell, as rendering.md recommends.
- The fine self-organised oscillation of agate bands (Heaney and Davis, Wang and Merino) is not modelled; bands come from the preset's supply pulses (coarse level) and from supply-limited growth.
- Moganite, infiltration channels, salinity and pH are not modelled.
- The bubble of an enhydro comes from thermal contraction only (presets.md: about 1 percent at 50 C), as a flat-topped gas region at the top of the water.

## Metrics for hill climbing

`Simulation.metrics()` returns time, stage, fill fraction, volumes per material, crystals nucleated, alive and surviving (exposed with at least 8 cells), mean and max crystal length along the c-axis, rim thickness at the free surface, mean wall permeability, the sealed flag and the enhydro water fraction.

The check page (`src/sim/check.ts`) adds a radial profile: 384 rays from the cavity centre to the host wall, with the median length of each material, of the solid laid down in each stage (by born time) and of the void, in cm and as a share of the wall distance. That is what a cut face shows, so photo proportions (rim share of the radius, hollow share) can be compared with it.

The science loop (`hillclimb/science.mjs`, targets in `hillclimb/targets.json`, history in `hillclimb/log.md`) scores these against literature and photo targets and tunes the `uncertain` parameters and the stage durations. The first run (December 2026) changed eight parameter defaults and three stage durations; each changed value carries a comment pointing to its cycle in the log.

## Verification

- `npm test`: parameter schema, presets, timeline, cavity generator, kernel source checks.
- `node scripts/sim-check.mjs [preset ...] [--n 128] [--seed 1] [--snap 0.4,0.7] [--p.key=value] [--dur 1,0.8,...]` (`--dur`: stage duration multipliers) runs headless Chrome on the GPU through `sim-check.html`, prints metrics, a per-stage log, the number of distinct crystals per 1 cm shell, a determinism hash of the final cell and born buffers, and writes PNG sections to `hillclimb/runs/sim/` (material, born time, band colour from the timeline, crystal id). The vite dev server takes the first free port from 5210 so it never clashes with the app on 5199.
