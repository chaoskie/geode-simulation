# Simulation model: what the code does and what it assumes

This file is the companion of `docs/design.md` ("Simulation model") for the code in `src/sim/`. Sources are keys from `docs/research/formation.md` and `docs/research/presets.md`. Numbers marked "numerical" are not from the literature: they exist so the grid model behaves, and hill climbing may tune the ones flagged `uncertain` in `src/sim/params.ts`.

## Frame and conventions

- Cubic grid of `n^3` cells (default 128, multiples of 8, 96 to 192), box edge `boxCm` from the preset's cavity spec, cell size `h = boxCm / n`.
- +Y is up (gravity is -Y). Cell `(x, y, z)` has its centre at `((x + 0.5) / n - 0.5) * boxCm`. Crystal seed positions are in cell units with centres at integer + 0.5.
- Cavity generator (`cavity.ts`): host nodule (ellipsoid plus value-noise bumps), cavity (sphere, ellipsoid, lens or the crack network, see "Crack cavity", optional flattened floor for the Parana cap shape, surface noise), fluid inside, outside air around. Everything is a pure function of position and seed, so it is deterministic.
- Time: `yearsPerStep` (default 1000 yr) per step; `totalSteps = ceil(total years / yearsPerStep)`.

## One step (kernels in `src/sim/gpu/`)

1. `supply`: for each fluid cell, the permeability of the wall it touches. Wall = host, celadonite, chalcedony, opal-CT (porous). Permeability is `1 / (1 + (thickness / sealThicknessCm)^sealExponent)`, where thickness is the path length through solid cells from the host (kept per cell, `thick`). This is the sealing mechanism: a thicker lining passes less fluid. **Druse permeability:** fluid that touches a crystal (quartz or calcite) is fed through the druse: `druseTransmission` times the permeability of the lining under the crystal. A crystal cell adds only a quarter of its path length to `thick` (`DRUSE_PATH`), so the druse does not add to the seal. Numerical, sourced only as "supply, not kinetics, sets the time scale" (Cartwright2026): grain boundaries and fluid inclusions between crystals are not resolved. Without it quartz covered the wall, cut every fluid cell off from its recharge and grew at a fraction of the kinetic rate (see "Time calibration").
2. `diffuse` x `diffusionIters`: Jacobi diffusion of dissolved silica through fluid cells (no flux into solids), plus recharge: `c += rechargeStep * permeability * (c_in - c)`, with `rechargeStep = 1 - exp(-rechargePerKyr * dt / 1000)`. The inflow concentration follows the preset (pulses included).
3. `nucleate` (three passes): candidate cells are picked by a hash of (cell, step, seed) with a probability per kind, in the faceted regime only. New crystal ids are handed out in cell index order by a three pass stream compaction (count per workgroup, scan, write), so ids never depend on atomic order. Three kinds of seed:
   - **Wall quartz** (as before): probability `nucleationDensity * (growth in cells per step)`, on porous substrate cells with no crystal neighbour. The c-axis is drawn uniformly in solid angle from a cone of half angle `cAxisConeDeg` around the inward wall normal (estimated from the solid neighbourhood), with a random roll about the c-axis.
   - **Secondary quartz** (new, the sugary quartz of ArduinRode2025; Sunagawa1999: at high driving force nucleation recurs in front of the growing tips): a fluid cell next to a quartz crystal can start a new crystal with probability `secondaryNucleation * velQ * max(c - secondarySqz * c_eq,qz, 0) / 120 ppm`. It only acts where `S_qz > secondarySqz`, so a preset gets a sugary zone only while its fluid is that supersaturated, and the zone coarsens when the supersaturation falls (presets.md section 1, stage II: "falling supersaturation, competitive growth"). The c-axis is drawn in a cone of `secondaryConeDeg` (default 90, a hemisphere) around the local surface normal, so the new crystals are randomly oriented. Most of them are overgrown by their neighbours: they raise the number of nuclei, lower the survivor ratio and give geometric selection a population to select from. The strength is numerical and has an upper bound: with a high density and a low `secondarySqz` nucleation feeds on itself (every new crystal is new surface) and the front breaks into runaway patches with a ragged hollow, so the quartz geode and enhydro presets use 0.3 and the default is 0.8.
   - **Calcite** (reworked): probability `calciteNucleation * velQ * calciteDrive`, only on a quartz crystal, and only when no calcite cell lies within `calciteSpacingCm`. No gap filling: the late stage grows a few separate crystals (Gilg2003: late euhedral crystals) of the habit the stage names.
4. `growth` (reads a snapshot, writes changes into `delta`, applied afterwards by `apply`): per fluid cell with a solid face neighbour,
   - amorphous regime (a layer phase allowed and the cell is a layer cell, see "Regime blending"): `fill += r * sqrt(k)` where `r` is the rate (below, zero below saturation) and `k` the number of solid face neighbours. The `sqrt(k)` weighting makes the front speed independent of orientation on a cubic grid (exact for walls facing (1,0,0), (1,1,0) and (1,1,1)). At `fill >= 1` the cell turns solid, `born` is interpolated inside the step, and the material is opal-CT if `S_am > opalThreshold`, else chalcedony, else celadonite, according to the allowed phases of the stage. Gravity layering (Gotze2020: sol particles settle when the silica concentration is high) multiplies the rate by `1 + 2 g` on floors and `1 - 0.8 g` under ceilings, with `g = gravityLayering * clamp((S_am - gravityThreshold) / gravityRamp, 0, 1)`: it grows with the S_am excess over the threshold instead of switching on, and every preset sets its own values (`gravityRamp` is numerical, the threshold is a guess in Gotze2020).
   - faceted regime (`S_qz > 1`, not a layer cell): a fluid cell touching crystals joins the crystal whose kinetic Wulff polyhedron (`crystalShape.ts`, same WGSL, selected by the crystal kind) contains the cell centre, choosing the crystal with the most negative gauge (deepest inside), ties to the lowest id. There is no atomic involved, so the result does not depend on scheduling. Each touching crystal accumulates the driving force of the cell with integer atomics (commutative, so deterministic).
   - Depletion: each growing cell removes `depletionPpm * (cells deposited)` ppm from its own concentration (floor at equilibrium). Mass is conserved only in this local sense (see "Assumptions").
5. `crystal`: the prism half width `m` of each crystal grows by `velQ * mean frontier driving force / 120 ppm` (at most 0.4 cell per step). The other faces keep their rate ratios: `r = m * rateR * (1 + A cos^2 51.79 deg) * terminationElongation`, same for `z` with `rateZ`, with `A = caxisAnisotropy`. A crystal is alive while it has any fluid neighbour.
6. End of growth (`finalize`): the mean wall permeability seen by the fluid decides `sealed` (below `sealThreshold`). Preset `end: 'auto'` keeps water (enhydro) if sealed and at least 64 fluid cells remain, else drains to gas. In the enhydro case the bubble volume is `enhydroBubbleFraction(T at end)` of the water, placed as the top layers of the void (flat meniscus). Geometric selection is not coded anywhere: it comes from crystals blocking each other's frontier cells.

## Regime blending

The switch between chalcedony and quartz at `samThreshold` was a knife edge: a stage whose silica crossed `S_am = 1` slowly made the result hinge on a 1 % change of the threshold. Now a fluid cell is a layer cell with probability `w = smoothstep((S_am - lo) / (hi - lo))` over a window `lo, hi = samThreshold * (1 -/+ regimeBlend)` (default 0.08, numerical, Sunagawa1999: the regimes grade into each other). The draw is a hash of (cell, step, seed), the same in `nucleate` and `growth`, so it is deterministic and both kernels agree. Inside the window the lining and the crystals grow side by side as a mosaic. Layer growth below saturation is zero, so the lower half of the window only costs quartz a little growth.

## Calcite crystals (`crystalShape.ts`)

Calcite is a separate crystal with its own polyhedron, not a blob. The crystal kind (crystals word 3, `CrystalKind` in `layout.ts`) is also the shape id: 0 quartz, 1 calcite cleavage rhombohedron e{10-14} (6 faces, normal 44.64 deg from c, 74.9 deg between neighbours), 2 calcite scalenohedron v{21-34}, the dog-tooth (12 faces at 69.0 deg from c, capped by a truncating e{10-14}, cap support 1.8 times the v faces, numerical). Both are built from Miller-Bravais indices, the lattice constants of calcite (a = 4.989, c = 17.062 angstrom, handbook values, not opened here) and the point group -3m, in TS (`calciteRhombFaces`, `calciteScalenoFaces`, `crystalSignedGauge`) and in WGSL (`crystalGauge`, `crystalNormal`, `crystalRay`, `crystalRayN`, `crystalFaceNormal`, all taking the kind). The `qz*` functions are unchanged. Support distances: rhombohedron `(d, d, d)`, scalenohedron `(d_v, d_e, -)` in crystals words 8 to 10, `d` growing with the prism half width like quartz (`calciteAnisotropy` 0 = equant).

The habit is chosen per stage (`calciteHabit`). Parana: scalenohedron, euhedral calcite on the amethyst (formation.md table: "rhombs/scalenohedra on quartz", Gilg2003; presets.md only says "euhedral to light yellow anhedral", so the pick between the two is a sim choice). Moroccan agate: rhombohedron, "small rhombs" (presets.md section 2 stage 5, DumanskaSlowik2013, Powolny2024).

What the renderer needs to draw calcite exactly (it draws calcite as cell surfaces today and tests `Quartz` cells only): in `crystalTest`, accept material 6 as well as 5 (`(cv & 255u) != 5u`), read the kind of each crystal (`cr[id * 16u + 3u]`: 0 quartz, 1 and 2 calcite) and call `crystalRayN(kind, ro, rdc, sizes)` and `crystalFaceNormal(kind, u32(h.z))` instead of `qzRayN` and `QZ_N`; `crystalShapeWgsl()` already provides them. Calcite is clear to honey-yellow and strongly birefringent (rendering.md, IOR about 1.66 and 1.49), so it wants its own medium in `crystalTransmit`, which takes `nMed`, and the cut-plane windows need the same kind switch.

## Fine banding and irregular pulses (`timeline.ts`)

- Pulses can be irregular: `jitter` varies each period by a factor `1 + jitter * u` and `ampJitter` the off level, `u` in [-1, 1] from a fixed hash of (stage, pulse number), so a preset stays deterministic and the timeline texture and the kernels agree. Evenly spaced pulses made bands like contour lines.
- A stage can carry an `oscillator`, a threshold-relaxation oscillator after Wang and Merino 1990 (autocatalytic crystallisation coupled to diffusion) and Heaney and Davis 1995 (depletion at the fibre tips switches growth off until the front fluid recovers): the front silica as a fraction `x` of the inflow relaxes to 1 at `ratePerKyr`; at `threshold` a burst drops it to `reset` (varied by `jitter` from burst to burst); the period `ln((1 - reset) / (1 - threshold)) / rate` is an outcome, not an input. It scales the supersaturation (`c_eq + (c_in - c_eq) * x / threshold`), so it never switches the regime by itself. This is a 0-D (lumped) version: the whole front oscillates in step, which gives wall-parallel bands. The rates are numerical. A period under about four steps is not resolved: one cell holds a single `born` time, but `born` is smooth across the lining and the renderer (and the band section of the check page) interpolates it, so bands finer than a cell show up.

## Material classes (`MATERIALS` in `layout.ts`, `materials.ts`, issue 36)

Kernels and shaders never test material ids against numbers or ranges. Each material has a row in `MATERIALS` (`id`, `name`, `cls`, `flags`; rows are indexed by id, at most `MAX_MATERIALS` = 32, tied to the histogram slots `STAT.MAT_WORDS` in the stats buffer) and a flag word:

| flag | meaning | materials today |
|---|---|---|
| `SOLID` | blocks fluid, solid in the distance field and the lining thickness | 1 to 6 |
| `WALL` | porous substrate: supplies fluid, quartz nucleates on it, wall normal | 1 to 4 |
| `CRYSTAL` | faceted crystal, cells carry a crystal id, druse supply | 5, 6 |
| `LAYER` | deposited lining, counted in the rim thickness | 2 to 4 |
| `VOID` | fluid or gas space (crystal surface touching it is exposed) | 0, 7 |
| `WATER` | void that is water | 0 |
| `OUTSIDE` | beyond the nodule | 8 |
| `BANDED` | layer coloured from the timeline by `born` (agate banding) | 3, 4 |

`OUTSIDE` and `BANDED` are additions to the six flags of the roadmap: the distance field and the cavity checks need "outside" apart from "void", and the renderer needs "banded" apart from "layer" (celadonite is a layer with a flat colour). The host rock is "solid and neither layer nor crystal" (`isRockMat`).

`materialWgsl()` turns the table into WGSL: a constant `M_<NAME>` per row (`M_FLUID`, `M_CELADONITE`, `M_OPALCT`, ...), `MAT_N`, `MAT_FLAGS` (`array<u32, 32>`, unused rows 0), one bit mask per flag (`MASK_SOLID`, ...; bit `m` is set when material `m` has the flag) and the helpers `isSolid(m)`, `isWall`, `isCrystalMat`, `isLayer`, `isVoid`, `isWater`, `isOutside`, `isBanded`, which take the material id (`cell & 255u`). The helpers are a shift and a mask on the constant (no table load) and are false for ids of 32 and up; `matFlags(m)` reads the table when the whole word is wanted. The sim header, `distanceField.ts`, the agate band stats shader in `renderer.ts` and the scene shader all include it, so the sim and the renderer cannot disagree about a class.

Tests that stay by id are the ones that name one material on purpose: the producer of a cell (`growth` writes `M_CHALCEDONY`, `nucleate` writes `M_QUARTZ`), "quartz" in the nucleation test for secondary quartz, calcite spacing, `M_FLUID` for "is a cell the fluid carries silica in", and the per material look of the scene shader (`M_QUARTZ`, `M_CALCITE`, `M_CELADONITE`, `M_HOST`, `M_OPALCT`) until the mineral table (issue 39) moves the optics into data. `tests/materials.test.ts` checks the flags against the old range predicates for ids 0 to 8, the 32 limit, the generated WGSL, and scans the kernels, the scene shader and the distance field for a material variable compared with an integer literal.

Adding a material: one row in `MATERIALS` (and `Material` for the id, appended from 9). Hash, render and the stats histogram need nothing else; a look for it is a scene shader change (until issue 39). The Blender builder `tools/blender/build_geode.py` still names materials by id (it reads the export, not the table).

## Time calibration (`calibration.ts`)

Rimstidt and Barnes (1980): `log k- = -0.707 - 2598 / T`, `Ea = 49.8 kJ/mol`, `k-(25 C) = 3.8e-10`. formation.md states that the units of `k-` are uncertain, so absolute rates are anchored, not derived:

1. Literal anchor. Reading `k-` as a flux coefficient in mol m^-2 s^-1 per (mol/kg), a driving force of 120 ppm SiO2 (2.0e-3 mol/kg) gives `J = 7.6e-13 mol m^-2 s^-1` and, with the quartz molar volume 22.7 cm^3/mol, `v = 5.4e-8 cm/yr` at 25 C. That is the value returned by `literalVelocity25CmPerYear()`.
2. Temperature: `v(T) = v(25) * exp(-Ea/R (1/T - 1/298.15))`, with the activation energy `activationEnergyKJ`.
3. Driving force: rate proportional to the excess over saturation `(c - c_eq)` in ppm, relative to 120 ppm (Rimstidt and Barnes: rate is proportional to the distance from equilibrium, not to the ratio). Quartz and amorphous silica use the same `k-`, as in formation.md; `quartzRateFactor` (default 0.8) lowers faceted growth (Sunagawa: spiral growth is slower than rough growth, qualitative).
4. Calibration factor `rateScale` (default 30, range 1 to 200). The literal anchor gives 1e8 years for a 3 cm lining, far beyond the 10^4 to 10^7 year episodes of formation.md section 8 (Golobradovo: about 12 Myr in total). The factor lifts the rate to about 1.6e-6 cm/yr at 25 C and 120 ppm excess. It stands for the effective surface of fibrous growth (chalcedony has a specific surface far above a smooth face) and for flow-through, both missing from `k-`. It is flagged `uncertain`.
5. Supply limit: the sim is not only kinetic. With `depletionPpm` (default 1500 ppm per cell of deposit) and `rechargePerKyr` (default 0.4 per 1000 yr at full permeability) the lining grows at about `rechargeRate * permeability * (c_in - c_eq) / depletion` cells per year when supply limits it. This is the "supply rate, not growth kinetics, sets the time scale" statement of formation.md section 1 (1700 L of 100 mg/L fluid per 5 cm cavity, Cartwright2026). Kinetics and supply act in series: the concentration at the wall adjusts until both agree.
6. Preset durations are sim choices (presets.md: "relative durations are always sim choices"). They were set so that at the default calibration the rim thicknesses match presets.md (celadonite about 1 to 2 mm, Moroccan opal-CT rim 0.4 cm at 80 C) and the stages end with the geometry the literature describes (Parana: hollow, druse of 1 to 2 cm points; Moroccan: about 99 percent filled; enhydro: sealed with water). Totals are 0.3 to 2.8 Myr, inside the stated range. The science hill climb shortened the Parana celadonite stage and lengthened both quartz-geode stages (see `hillclimb/log.md`).

The permeable druse (item above) changed the time scale of every quartz stage: an impermeable druse starved its own growth, so the stage durations the first science loop found (quartz geode quartz stage 2.6 Myr) were really measuring that starvation. With `druseTransmission` the quartz stage grows near the kinetic limit, so the quartz geode quartz stage is now 0.62 Myr, the enhydro quartz lining 0.30 Myr, and the Parana agate rim stage was tripled (1.68 Myr) to reach the 7 to 8 mm of agate the photos ask for, since the rim is limited by the supply through the sealing lining and grows more slowly than the duration. The durations are sim choices (presets.md); the totals are still 0.3 to 2.5 Myr.

At default settings `cellsPerStep` stays below 0.5 cell per step per 120 ppm of excess (the kernels cap the rate at 0.5 cell per step).

## Grid resolution

The default stays at n = 128 (cell 1.1 mm). Measured on the headless GPU (the whole run, seed 1): n = 128 takes 4.0 s (Parana, 2452 steps), 0.9 s, 1.3 s, 2.0 s (Moroccan, quartz geode, enhydro); n = 160 takes 7.3, 1.4, 2.1, 3.0 s (1.8 times); n = 192 takes 11.5, 2.0, 3.2, 5.0 s (2.9 times). The science scores at n = 160 are as good as at 128 or better (the celadonite skin is one cell instead of 1.3), but the per-cell nucleation densities are calibrated at 128: at n = 192 the quartz geode fills solid. A finer default needs the nucleation densities rescaled by the cell size and a look at the renderer's cost at 4 to 7 million cells first, so it is a follow-up, not part of this change; `gridN` 160 works as an option today.

## Assumptions and simplifications

- Single solute (SiO2); Fe, Mn, Al and pigment only tint cells through the timeline texture and the crystal chemistry word (formation.md, simplification 1).
- Mass is not conserved globally: filling a cavity needs about 10^7 pore volumes, which a grid cannot represent. `depletionPpm` stands in for it (Heaney and Davis: depletion at the growing tips).
- Diffusion and mixing are numerical (`diffusionAlpha`, `diffusionIters`); real cavity fluid also convects.
- Calcite is driven by the stage's `calcite` track instead of silica, grows as a rhombohedron or scalenohedron and nucleates sparsely on quartz (see "Calcite crystals").
- A crystal's chemistry word is packed at birth (Fe, Al, Mn bytes scaled to 125, 3400 and 100 ppm, dose byte). Since issue 28 the crystal also carries an iron record (word 14, `layout.ts`): `crystal.wgsl` updates a growth front Fe and a growth mean Fe each step the crystal grows (the Fe of the fluid then, weighted by the radial growth added), so the renderer can colour a crystal by its own history. The old content of word 14, the mean frontier driving force, was read by nothing. Fe is not a second solute: it only follows the timeline. The dose byte is the run's `irradiationDose` (one value per run). Heat treatment is not simulated: `heatTreatmentC` is a display parameter read by the renderer after growth (`research/heat-treatment.md`).
- The fine oscillation of agate bands is lumped (0-D, see "Fine banding"): no spatial pattern formation, no fibre twisting, no moganite.
- Secondary nucleation is a per-cell rule, so the number of nuclei depends on the grid: at n = 192 the quartz geode runs away with the densities calibrated at n = 128.
- Moganite, infiltration channels, salinity and pH are not modelled.
- The bubble of an enhydro comes from thermal contraction only (presets.md: about 1 percent at 50 C), as a flat-topped gas region at the top of the water.

## Metrics for hill climbing

`Simulation.metrics()` returns time, stage, fill fraction, volumes per material, crystals nucleated, alive and surviving (exposed with at least 8 cells), mean and max crystal length along the c-axis, rim thickness at the free surface, mean wall permeability, the sealed flag and the enhydro water fraction.

The check page (`src/sim/check.ts`) adds a radial profile: 384 rays from the cavity centre to the host wall, with the median length of each material, of the solid laid down in each stage (by born time) and of the void, in cm and as a share of the wall distance. That is what a cut face shows, so photo proportions (rim share of the radius, hollow share) can be compared with it.

Secondary nuclei count as nucleated, so the survivor ratio now measures how many of a large, mostly buried population survived.

The science loop (`hillclimb/science.mjs`, targets in `hillclimb/targets.json`, history in `hillclimb/log.md`) scores these against literature and photo targets and tunes the `uncertain` parameters and the stage durations. The first run (December 2026) changed eight parameter defaults and three stage durations; each changed value carries a comment pointing to its cycle in the log.

## Verification

- `npm test`: parameter schema, presets, timeline, cavity generator, kernel source checks.
- `node scripts/sim-check.mjs [preset ...] [--n 128] [--seed 1] [--snap 0.4,0.7] [--p.key=value] [--dur 1,0.8,...]` (`--dur`: stage duration multipliers) runs headless Chrome on the GPU through `sim-check.html`, prints metrics, a per-stage log, the number of distinct crystals per 1 cm shell, a determinism hash of the final cell and born buffers, and writes PNG sections to `hillclimb/runs/sim/` (material, born time, band colour from the timeline, crystal id). The vite dev server takes the first free port from 5210 so it never clashes with the app on 5199.

## Crystal size, unclaimed cells and the Moroccan cavity (issue 28)

- **Unclaimed quartz cells: none.** The check page counts quartz cells without a crystal id: 0 in every preset. A cell only turns quartz in `growth.wgsl` when a crystal wins it, and `nucleate.wgsl` writes the id with the seed. What the renderer draws as flat, part-violet "unclaimed" cells are cells of crystals too small for an exact polyhedron (a crystal under a cell in size, blur gaps), coloured by the Fe at nucleation. That is fixed on the render side by the iron record. The Parana run at seed 1 has 1396 alive quartz crystals, 1 of them under 8 cells.
- **Crystal size distribution.** See "Crystal size spread" below (the first version of this note, a narrow p10 to p90 of 0.57 to 0.74 cm at Parana seed 1, led to that change).
- **Moroccan agate.** The cavity was filled to 99.8 % because the last stage (blue-grey interior, 270 kyr) ran on until the lens was shut, with thin bands from short evenly spaced pulses. Now: the interior stage is 140 kyr, so the supply ends before closure and a drusy quartz crown surrounds an open cavity (ray median 22 to 25 % of the wall distance, 4 to 5 % of the volume at seeds 1 to 4; an agate fills only as long as silica arrives, and Moxon and Palyanova 2020 and Heaney's work on agate (his Heaney1993 key is not in the research files, not re-checked) are said to describe filling as episodic and often incomplete (from memory, only the Moxon abstract was read for this repo; treat as unverified); the durations are sim choices, presets.md section 2). The band pulses are longer and more irregular (stage 2: 24 kyr, jitter 0.7, low 0.5; stage 3: 45 kyr, jitter 0.7) and the cavity wall is lumpier (noise 0.09 at frequency 4, was 0.04 at 3), so the bands follow a lumpy wall as ribbons of varied thickness (ref-31, ref-12). The run is still deterministic. The result is sensitive: the interior stage at 125 kyr runs away into a solid quartz fill, 140 kyr is stable at seeds 1 to 4. The science targets `voidShare` (from 0 to 0.1 to 0.1 to 0.4) and `interiorAgateShare` (lower bound 0.2 to 0.15) of the Moroccan preset were moved to match the photos (marked as photo estimates); the old ones came from presets.md (small druse or solid centre), which the two photos contradict.

## Crystal size spread (growth rate dispersion and late nucleation)

Problem: at Parana seed 1 the prism width of the surviving crystals had p10 / p50 / p90 of 0.57 / 0.64 / 0.74 cm (p90 / p10 1.3). Nearly all survivors nucleated in the first sugary zone and then grew at one rate; the photos (ref-01, ref-11, ref-23, ref-19) show small points among larger ones. Parameter changes alone (`secondarySqz`) did not widen it.

What spreads sizes, and what the model takes (sources were checked as existing publications through Crossref bibliographic records only, the papers themselves were not read; every number below that comes from them is from memory and flagged):

1. **Growth rate dispersion (GRD)**: crystals of the same size in the same fluid grow at different rates. Randolph and White 1977 introduced size dispersion in the crystal size distribution model; Garside and Jancic 1976 measured it for potash alum; Zumstein and Rousseau 1987 separate a spread of initial growth rates (fixed per crystal) from rate fluctuations in time; Ulrich 1989 reviews it; Ristic, Sherwood and Shripathi 1990 relate growth rate spread of potash alum to strain (dislocation) variation between crystals. Taken: a fixed per-crystal rate factor ("initial growth rate distribution" type), log-normal with mean 1, `growthDispersion` (sigma, default 0.35, range 0 to 0.8). The magnitude is not from a quartz source: GRD spreads in the solution crystallisation papers are of order tens of percent (from memory, flagged), and no hydrothermal quartz value was found, so it is `uncertain` and climbed. Implementation: `growthFactor(id)` in `common.wgsl`, a hash of (crystal id, seed) turned into a normal (Box-Muller, truncated at 2.5 sigma) and exp(sigma z - sigma^2 / 2); `crystal.wgsl` multiplies the prism half width growth of quartz crystals by it (calcite keeps its own habit). Nothing is stored, so crystal words and `layout.ts` are unchanged. With sigma 0 the run is bit identical to the model before this change (checked: Parana seed 1 hash 91e73534).
2. **Nucleation that never stops**: Garside and Davey 1980 (secondary nucleation kinetics) give a rate that is a power law of the supersaturation and nonzero above 1 (from memory: the exponent is of order 1 to 2); the model had a threshold only (`secondarySqz`), so nucleation stopped when the sugary zone ended. `lateNucleation` (default 0.01, range 0 to 0.2) adds a secondary nucleation channel on quartz surfaces proportional to the growth rate at any S_qz above 1, linear in the excess (an exponent of 1, a simplification). New points keep appearing in the gaps and most are overgrown, a few survive as the small points. Numerical, per surface cell, so grid dependent like the other densities.
3. **Orientation-dependent growth and geometric selection** are already in (Wulff shape, `cAxisConeDeg`, Kolmogorov1949); they narrow the spread among survivors, which is why the fixes above are needed on top.
4. **Size-proportional growth** (Eberl, Kile and Drits 2002, constant versus proportionate growth, log-normal size distributions) is not modelled separately: the growth law has a rate independent of size, and GRD plus the competition for space produce a skewed, wide distribution.

Result (surviving quartz crystals, prism width p90 / p10, seeds 1 to 4): Parana 1.3 to 2.5-2.75, quartz geode 1.5 to 3.1-3.3, Moroccan and enhydro 1.4 to 1.9-2.0 (no target). The spread metric `sizeSpread` is in `Simulation.metrics()` (`crystalWidthCm` p10, p50, p90 of surviving quartz crystals, exposed and at least 8 cells, and `crystalSizeSpread`), is derived in `hillclimb/science.mjs` and has photo targets (Parana 2.5 to 6, quartz geode 2 to 5, weight 0.5, estimated by eye, rough: no scale in the photos).

Side effects: a spread of rates adds quartz volume (large crystals gain more than small ones lose), so the quartz geode quartz stage was shortened from 620 to 367 kyr (a sim-choice duration, found by the science climb) to keep its hollow, and the Parana hollow fraction sits at 0.19 to 0.20 (target 0.2 to 0.5). The quartz geode lining is rougher and its hollow more ragged than before.

## Crack cavity (`crack` shape in `cavity.ts`, issue 35)

Cavity shape for the thunderegg star and the septarian crack network (design: `docs/geology-roadmap.md`). The spherulite growth and the opening of the cracks are pre-history: the generator writes the result at t = 0. The construction is our reading of Staples 1965 (pyritohedral void with 12 inward pyramids, a 4 or 5 pointed star in section, ribs on the exterior) and Pratt 2001 (septarian cracks widest at the centre), not a published model.

Construction, all in cavity-centred coordinates, a pure function of position and seed (no state, order independent):

1. Partition. `'dodecahedron'`: the 12 face normals of a dodecahedron (the vertices of an icosahedron). `{ random: count }`: jittered Fibonacci directions (septarian: 8 to 16). Both are rotated by a uniform random rotation and each direction is jittered, both drawn from the seed (`crackDirections`). `jitter` is a fraction of the direction spacing (default 0.2 dodecahedron, 0.35 random).
2. Sector `i` is the direction with the largest `dot(n_i, p)` (spherical Voronoi). The gap to the neighbouring sector is `min over j of dot(p, normalize(n_i - n_j))`, the distance to the nearest sector boundary plane in cm.
3. A point is cavity when `r < coreRadiusCm` (the central void), or when `r < Rc` and `gap < w(r)`, with `Rc = reachFrac * cavity.radiiCm[0]` and `w(r) = (widthCm / 2) (1 - r / Rc)^taperExp`. The gap is the distance to the bisector plane, so a crack is `2 w(r)` wide: widest at the centre, closing to a sharp point at `Rc`. `taperExp` 1 gives straight wedges.
4. Optional `shells`: partial concentric cracks (septarian). Shell `k` is `|r - r_k| < w_k` with `r_k = radiusFrac * radiiCm[0]` and `w_k = (widthCm / 2)(1 - r_k / (0.8 R))`, so it thins to zero at 0.8 R (R = `radiiCm[0]`) and shells beyond 0.8 R do not exist. A shell crosses only some sectors: per sector a hash of (sector, shell, seed) against `shellCoverage` (default 0.6).
5. Exterior ribs: the nodule radius grows by `ribAmp exp(-(gap / ribW)^2)` (cm), where the sector boundary sheets reach the surface. Ribs only add host, never cavity, so they cannot break the enclosure.
6. `noiseAmp` and `noiseFreq` perturb the widths and the core radius by a relative value-noise factor `(1 + noise)`.

Only `radiiCm[0]` is used for the crack shape (the star is isotropic); `centreCm` and `floorLevel` work as before. A crack cavity is enclosed when the nodule leaves a wall: keep `reachFrac * radiiCm[0] + one cell` below the smallest nodule radius, less the bump amplitude. `tests/cavityCrack.test.ts` checks it for both variants on seeds 1 to 4 at n = 96.

Existing shapes are untouched: the crack code is a separate branch and `tests/cavityCrack.test.ts` hashes the grids of all four presets (seeds 1, 2, n = 64) against values recorded before the shape existed.

Lobe metric (`crackRadiusProfile`, `countLobes`, `crackLobes`, exported from `cavity.ts` for `check.ts`, the S5 metric of issue 37): in a cut plane through the centre (default the xy-plane, normal and offset are options) the cavity radius per angle is the largest `r` along the ray that lies in the cavity; it is smoothed with a moving average (default 18 degrees) and a lobe is a circular run above `core + frac (max - core)` (default frac 0.3). The test fixtures in `tests/cavityFixtures.ts` (`thundereggCavity`, `septarianCavity`) give 4 to 5 lobes on seeds 1 to 4 in the central cut. Over seeds 1 to 16 the count is 4 to 6 for most seeds; a plane that happens to lie close to a crack sheet gives fewer (1 to 3). A random plane crosses about 7 sheet lines in expectation; the smoothing and the core merge the ones that sit close together. The fixture numbers (width 2.8, taper 1.2, reach 0.95, core 2.4 cm, jitter 0.3, in a 7.5 cm nodule with radiiCm 6) were chosen against the photos (ref-26, ref-30: large angular core, wedges of matrix reaching in) and against this metric, so they are sim choices.

Grid metrics for star and crack cavities (`src/sim/starMetrics.ts`, issue 37). They read the cell grid, so they work on the final grown geode as well as on the initial cavity, and `check.ts` reports them as `star` (printed by `sim-check.mjs`, derived in `hillclimb/science.mjs` as `coreLobes` and `crackFraction`; no target uses them yet, so no existing score moves).

- Cavity after infill: a cell is cavity when it is neither Host nor Outside. The original cavity outline defines the star in a cut and the infill (celadonite, agate, quartz, calcite, water, gas) is what fills it. Host cells never change material, so this set is the original cavity at every time step.
- `coreLobes`: in each of the three orthogonal cuts through the cavity centre (grid planes x, y, z) the cavity radius per angle (360 angles, quarter-cell steps) is the largest distance along the ray whose cell is cavity, stopping at the first Outside cell. The profile goes through `countLobes` (18 degree smoothing, level `core + 0.3 (max - core)`) with `core` the smallest radius of the profile, since no spec exists on the final grid. A profile whose spread is under 20 % of its maximum is round and counts 0 lobes (sphere, lens, mild ellipsoid). `coreLobes` is the mean of the three counts, so it is fractional; the per-cut counts are kept in `lobesPerCut`. On the thunderegg fixture (n = 96, seeds 1 to 16) it is 3.7 to 5.7, mostly 4.3 to 5; the septarian fixture, which has no star, gives 1.3 to 4.3. 4 to 5 is typical, not a bound per seed.
- `crackFraction`: cavity cells over nodule cells (every cell that is not Outside), so cavity volume over nodule volume. A sphere of radius 5 in a nodule of radius 7.5 gives (5 / 7.5)^3 within 3 % (`tests/starMetrics.test.ts`); the fixtures give about 0.11 to 0.12.

## Amorphous silica solubility above 75 °C (issue 34, `chemistry.ts`)

`amorphousSilicaSolubilityPpm` is the van't Hoff law (log K = -2.70 at 25 °C, 15.95 kJ/mol) up to and including 75 °C, bit-identical to before. Above 75 °C it is Fournier and Rowe 1977 (`log C = -731/T + 4.52`) times a factor that starts at `vH(75)/FR(75)` = 1.147 (continuous at 75 °C) and eases to 1 by 150 °C with a smoothstep. From 150 °C it is the absolute Fournier and Rowe curve, which the Gunnarsson and Arnorsson polynomial confirms within 6 % to 250 °C. A plain rescale was rejected: it stays 15 to 20 % above both sources at 200 to 250 °C. The slope has a kink at 75 °C (the law changes); the join and blend end are the constants `AMORPHOUS_JOIN_C` and `AMORPHOUS_BLEND_END_C`. Valid to about 250 °C (Fournier and Rowe: 0 to 250 °C). The Gunnarsson and Arnorsson numbers used as a check rest on an inferred reading of a secondary source (research page, unresolved item 2).

ppm SiO2 (mg/kg):

| T (°C) | van't Hoff | Fournier and Rowe | Gunnarsson and Arnorsson | rescaled FR (rejected) | chosen |
|---|---|---|---|---|---|
| 75 | 302.0 | 263.2 | 270.5 | 302.0 | 302.0 |
| 100 | 436.9 | 363.9 | 377.6 | 417.6 | 403.6 |
| 150 | 802.0 | 620.1 | 642.7 | 711.5 | 620.1 |
| 200 | 1294.9 | 944.1 | 947.0 | 1083.3 | 944.1 |
| 250 | 1907.8 | 1326.5 | 1245.1 | 1522.0 | 1326.5 |

Effect on the presets (seed 1, n = 128): quartz-geode (at most 70 °C), enhydro-agate (50 °C) and Parana (aac311b0; its 86 °C pulse is a quartz-only stage, so the amorphous solubility does not enter) keep their hashes. Moroccan agate runs at 90 and 80 °C in its first two stages, so its hash changes (0a29b473 to a9fcea23); see `hillclimb/log.md`.

## Depth, pressure and quartz solubility (issue 42, `water.ts`, `chemistry.ts`, `timeline.ts`)

Depth is a fluid input only (it sets temperature and pressure; it does not drive cracking). Everything is computed on the CPU once per step, so no kernel, header or uniform field changes: `packUniform` just writes a different `ceqQ`.

**Water (`water.ts`).** IAPWS-IF97 region 4 (saturation pressure, eqs. 29b and 30) and region 1 (liquid specific volume, eq. 7), coefficients copied from `docs/research/pressure-temperature.md` section 3. `tests/pressure.test.ts` checks the release's own test values (Tables 35 and 5) to the printed digits and five NIST points within 0.1 %.

**Quartz.** `quartzSolubilityAtPressurePpm(T, P) = Rimstidt(T) * FP(T, V(T, P)) / FP(T, V(T, Psat(T)))`, with FP the Fournier and Potter 1982 equation `log m = A + B log V + C (log V)^2`. The pressure is raised to at least Psat(T); at or below Psat the function returns Rimstidt's value exactly, so every preset without depth is bit-identical. FP is only used as a ratio, because its absolute level sits 36 % below Rimstidt at 25 °C. The constant term of A is taken as negative (-4.66206): the only copy opened prints a plus sign, which gives log m = +5.4 at 25 °C; the minus sign agrees with Manning 1994 and Rimstidt 1997 (research page, unresolved item 1; the primary paper is still unchecked). The result reproduces the research table (+1.3 % at 100 bar to +9 % at 500 bar, 200 °C) within 0.2 percentage points. T is clamped to 0..350 °C and P to 1000 bar for the ratio (region 1 range).

**Amorphous silica has no pressure term.** The research gives two points only (Fournier and Rowe along saturation and at 1034 bar), not a form that can be applied between them, so `ceqA` stays pressure-free.

**Stage tracks.** `Stage.depthM` (metres, optional) and `Stage.temperatureC` (now optional); a stage needs at least one (`validatePreset`). Without `temperatureC`: `T = surfaceTempC + geothermalGradientCPerKm * depth / 1000` (plus `temperatureOffsetC`). A `temperatureC` track wins; depth then sets only the pressure. Pressure is `(1 bar + rho_w g z) * fluidPressureRatio` with rho_w = 1000 kg/m^3 (0.0980665 bar/m), at least Psat(T). A stage without depth has `pressureBar = Psat(T)` and `depthM = 0` in the `Composition`.

| Parameter | Range | Default | Source |
|---|---|---|---|
| `geothermalGradientCPerKm` | 15 to 50 | 30 | Tester2006 (15 to more than 50, mean 25 to 30). The roadmap's 60 has no source and is not used. |
| `surfaceTempC` | 0 to 30 | 10 | no source, a typical land surface value |
| `fluidPressureRatio` | 1 to 2.7 | 1 | YB2014 (hydrostatic to lithostatic); 2.7 is 2700 / 1000, rock density from memory |
| `depthScale` | 0.25 to 4 | 1 | numerical dial on every stage depth |

Not done here: boiling and steam fraction (issue 43), depth and gradient dials and the P-T readout (issue 44), amorphous pressure term, calcite pressure or CO2 effects.

## Thunderegg preset (issue 38, `presets/thunderegg.ts`)

Rhyolite nodule (radius 7.5 cm, box 20 cm) with the crack cavity of `tests/cavityFixtures.ts` (`thundereggCavity`) on a dodecahedral partition, slightly changed: cavity radius 6.3 cm (was 6), width 2.9 cm (was 2.8), the other numbers as in the fixture. Coarser than the photos: ref-26 has wide angular wedges, the sim star has narrow points (a wider crack merged the points and gave 3 lobes in the metric, so the fixture width was kept).

| stage | T (°C) | silica (ppm) | years | sources of the tracks |
|---|---|---|---|---|
| opal rim | 118 | 1000 | 300 | T: sim choice (see below); silica: sim choice (cap); Fe 20 ppm, pigment 0.15: Staples1965 |
| banded chalcedony | 152 | 1000 with pulses (2000 yr, low 0.1) and an oscillator (2 per kyr) | 23 000 | T: Gotze2023, Gotze2016; Fe 40 ppm, pigment 0.35: Staples1965; pulse and oscillator: Staples1965 (Liesegang bands), Wang1990, Heaney1995, rates sim choice |
| quartz centre | 145 to 130 | 380 | 1 500 | T: Gotze2023 (150 °C or lower), silica sim choice |

Preset overrides: `yearsPerStep` 20 (range minimum, the hot rate), `rechargePerKyr` 5 (range maximum), `gravityLayering` 0.9, `gravityThreshold` 1.5, `gravityRamp` 0.1, `opalThreshold` 2, `sealThicknessCm` 8, end mode `drain`. A full run is 1240 steps, about 2 s at n = 128.

Deviations from the roadmap, forced by parameter ranges (params.ts was not changed):
- The opal rim is at 118 °C, not 170 °C. Silica is capped at 1000 ppm, amorphous solubility at 150 to 170 °C is 620 to 740 ppm, so S_am is at most 1.35 to 1.6, while `opalThreshold` has a minimum of 2. Opal-CT needs S_am above 2, which means T below about 128 °C at 1000 ppm. The temperature track therefore dips for the rim and rises again for the chalcedony. Lowering the minimum of `opalThreshold` to about 1.1 would allow a rim at 170 °C.
- The chalcedony is at 152 °C, not 160 °C, because gravity layering needs S_am above `gravityThreshold` (minimum 1.5): at 160 °C S_am at 1000 ppm is 1.47, at 152 °C it is 1.58.
- The supply, not the kinetics, limits the fill at these temperatures (recharge at the wall, depletion per cell), so the stages are long in simulated years (23 kyr) although the hot rate is 100 to 400 times the 25 °C rate. The durations only set how far each stage fills.

Band period: bands thinner than one cell (1.6 mm at n = 128) vanish, so the pulse period (2000 yr) gives bands about 1 to 2 cells wide. Water-level bands come only from `gravityLayering` (floor cells grow up to 2.8 times faster than ceiling cells while S_am is above the threshold, `growth.wgsl`): the bottom lobes of the star show horizontal contour lines, the effect is weak compared with ref-30.

Science targets (`hillclimb/targets.json`): `coreLobes` [3.5, 6], `voidShare` [0, 0.15], `agateShare` [0.5, 1], `opalCm` [0.05, 0.5] and the share of each stage (`stageShare.0`, `.1`, `.2`, a proxy for the order opal, chalcedony, quartz). Seeds 1 to 4 meet all of them (lobes 4 to 5, void 0 to 0.08, agate share 0.56 to 0.57, quartz share 0.35 to 0.43 in [0.1, 0.45]; the quartz centre is a third of the radius as in ref-26).
