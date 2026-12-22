# Design

A browser simulation that grows a geode from published geochemistry, then lets you crack or saw it open and look inside. Research behind every number lives in `docs/research/`: `formation.md` (geology and chemistry), `rendering.md` (optics and real-time techniques), `presets.md` (locality presets).

## Principles

1. **Physics from papers, looks tuned against photos.** Every simulation parameter carries a source and a published range. Hill climbing may only move a parameter inside that range, or tune parameters the research marks as unknown (colour absorption, scattering, nucleation density, band palette).
2. **Emergent, not painted.** The layer order, the inward-pointing crystals, the banding and a trapped water pocket must come out of the simulation, never from a texture that draws them.
3. **Deterministic.** A preset plus a seed gives the same geode on every run. That is what makes hill climbing and regression checks possible.
4. **Open to a wider geology sim later.** Materials, kernels and presets are data-driven so thundereggs, septarians, veins and pressure or depth can be added without a rewrite.

## Stack

- Vite, TypeScript (strict), raw WebGPU with WGSL compute and render shaders. No three.js: one custom ray marcher renders rock, agate, crystals, water and the cut, and it keeps us free of renderer API churn.
- Vitest for CPU-side tests (chemistry functions, preset validation, CPU reference versions of kernels on tiny grids).
- Playwright with system Chrome for headless GPU runs. On this kind of machine it needs `--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=vulkan --ignore-gpu-blocklist`, see `scripts/gpu-probe.mjs`. WebGPU is required; there is no WebGL fallback.

## Layout

```
src/
  main.ts            app shell: boot, loop, wiring
  sim/               the simulation (no rendering code)
    params.ts        parameter schema: name, unit, range, default, source key
    chemistry.ts     solubility, rate law, regimes (pure functions, unit tested)
    presets/         one file per preset: a staged fluid timeline + cavity spec
    cavity.ts        host rock and cavity generator (CPU, writes initial grid)
    layout.ts        GPU buffer layout and material ids (the data contract)
    gpu/*.wgsl       compute kernels
    simulation.ts    owns buffers, steps kernels, exposes state
  render/            the renderer (reads sim buffers, never writes them)
  ui/                start screen, dials, workshop panel, crack interaction (docs/ui.md)
scripts/             headless render harness, gpu probe
hillclimb/           metrics, targets, loop, run logs (runs/ is gitignored)
reference/           photo catalogue (photos themselves stay local, gitignored)
```

## Simulation model

### Domain

A cubic grid of `N³` cells (default 128, options 96 to 192) covering a box of side `L` cm, cell size `h = L/N`. The rock nodule and the cavity are generated on the CPU from the preset's cavity spec (shape, size, aspect, flattened floor, surface noise) and uploaded once.

### State (GPU storage buffers, one entry per cell)

| buffer | type | meaning |
|---|---|---|
| `cell` | u32 | bits 0-7 material id, bits 8-31 crystal id (0 = none) |
| `born` | f32 | simulated time the cell turned solid (drives banding), -1 if never |
| `fill` | f32 | deposition progress 0..1 of an interface fluid cell |
| `conc` | f32 x2 | dissolved SiO2 in ppm, ping-pong |

Plus a `crystals` array (seed position, orientation quaternion, size along each face family, kind, birth time, chemistry, alive flag; capacity 65536, allocated with an atomic counter) and a `timeline` texture: the fluid composition (T, silica, Fe, Mn, Al, redox, pigment) recorded every step. Band colour is looked up as `timeline(born)`, which gives bands finer than a cell because `born` is interpolated.

Material ids: 0 fluid, 1 host rock, 2 celadonite, 3 chalcedony, 4 opal-CT, 5 quartz, 6 calcite, 7 gas (vapour or air), 8 outside (air around the nodule), 15 opal-A (ages to 4). Ids 0 to 8 never change. What a material is, is decided by class flags, not by id ranges: the `MATERIALS` table in `layout.ts` (at most 32 rows, one per id) gives each material `SOLID`, `WALL` (porous substrate), `CRYSTAL`, `LAYER`, `VOID`, `WATER`, `OUTSIDE` and `BANDED` bits. `src/sim/materials.ts` generates the WGSL (`M_<NAME>` ids, `MAT_FLAGS`, and `isSolid`, `isWall`, `isCrystalMat`, `isLayer`, `isVoid`, `isWater`, `isOutside`, `isBanded`) into the sim header, the distance field and the scene shader. A new material is one row in the table; see `docs/sim-model.md`, "Material classes".

### Fluid history

A preset is a list of stages. Each stage sets, as functions of time: temperature, inflowing silica concentration, impurities (Fe, Mn, Al), redox, salinity, pulse pattern, and which phases may nucleate (each phase switches on a mineral of the mineral table, `src/sim/minerals.ts`; a stage may also list minerals directly). Stages follow the locality literature (for example Paraná: celadonite rim, chalcedony, quartz and amethyst at 40 to 90 °C, late calcite below 45 °C).

### One step

0. **Cavity event** (only on the step of a stage `rupture`, issue 55). The cells of the event open to fluid at once: a crack in the cemented body, or the whole deferred cavity (docs/sim-model.md, "Cavity events").
1. **Recharge.** Fluid next to the cavity wall relaxes towards the inflowing composition. The rate scales with the wall's permeability, which falls as the chalcedony lining thickens. Fluid touching a crystal druse is fed through the lining under it, scaled down. This is what eventually seals the geode, and if it seals while fluid is inside, the result is an enhydro.
2. **Diffusion.** Jacobi diffusion of silica through fluid cells, no flux into solids.
3. **Regime.** At each interface cell compute `S_qz = c / c_eq,qz(T)` and `S_am = c / c_eq,am(T)` (Rimstidt 1997; Gunnarsson and Arnórsson 2000). Following Sunagawa: `S_am > 1` grows fibrous chalcedony (opal-A in an opal stage whose supply is above the sol threshold) and nucleates freely; `1 < S_qz` with `S_am < 1` grows faceted quartz on existing crystals and nucleates rarely. The two regimes are blended over a narrow window instead of switching at one value.
4. **Layer growth (chalcedony, opal, celadonite).** `fill += k(T) · (S - 1) · dt`, with `k(T)` the Rimstidt and Barnes (1980) Arrhenius factor (Ea 49.8 kJ/mol). When `fill ≥ 1` the cell turns solid and records `born`. Silica is taken from the fluid so mass is conserved. Optional gravity layering raises the rate on floors when supply is high (Uruguay-type horizontal bands).
5. **Crystal growth (quartz, calcite).** Each crystal grows as a kinetic Wulff shape: a convex polyhedron (quartz: hexagonal prism m plus rhombohedra r and z, rate ratios from Laudise via Byrappa 2001) whose face distances grow with the supersaturation sampled at the crystal's free surface. A fluid cell joins crystal `c` when it touches `c` and lies inside `c`'s polyhedron. Crystals compete for cells, so the ones pointing into the cavity win: geometric selection (Kolmogorov 1949) emerges without being coded.
6. **Nucleation.** New crystals start on interface cells with a probability set by the seed density, with the c-axis drawn from a cone around the inward wall normal. Where the fluid is strongly supersaturated, new randomly oriented crystals also start on the surface of existing quartz (sugary quartz). Late calcite starts sparsely on quartz and grows as a rhombohedron or scalenohedron.
7. **End of growth.** When the supply stops, the remaining fluid either drains (air) or, if the wall sealed first, stays in as water with a vapour bubble whose volume follows from water's density at the trapping temperature versus room temperature.

Colour is chemistry: amethyst needs Fe in quartz plus irradiation dose; heating afterwards turns it to prasiolite or citrine at the published thresholds; agate bands take Fe and Mn oxide pigment from the timeline.

### Time

Geological time is compressed with a slider (default 10⁴ years per second). The research says real durations are uncertain by orders of magnitude, so the slider is honest about that.

## Rendering

A fullscreen ray marcher over the grid, following `docs/research/rendering.md`:

- **Exterior.** The nodule surface is an analytic signed distance (ellipsoid plus noise) so the outside stays sharp at any zoom.
- **Cracking.** The nodule splits along a plane into two halves, each with its own transform, opened like a book. A cracked face is rough (displaced, matte); a sawn and polished face is flat and glossy.
- **Cut face.** Sample the grid at the plane: host rock texture, celadonite, agate bands from `timeline(born)`, quartz. Agate gets a short march into the volume with absorption so it reads as translucent.
- **Cavity.** March a distance field (jump flooding over the solid surface) through the void. On a crystal cell, intersect that crystal's analytic polyhedron for an exact facet and normal, then shade with Fresnel, refraction, total internal reflection, Beer-Lambert absorption and a sparkle term.
- **Water.** Enhydro water renders with IOR 1.333, which makes quartz under water nearly invisible (Fresnel F0 drops from 0.046 to 0.005).
- **Light.** Image-based lighting with a studio environment, then tone mapping (AgX).

Blender Cycles renders of the same geometry are the ground truth for tuning shaders: `blender-reference.md`.

How the renderer is built, its API and how to run and check it: `docs/renderer.md`.

## App hooks for automation

The app exposes `window.__geode` when loaded with `?auto=1`:

- `load(preset, seed, overrides)`: reset to a preset with parameter overrides.
- `runToEnd()`: step the simulation deterministically to the end of the timeline, resolves when done.
- `crack(plane, style, opts)`: open the geode along a plane, style `"crack"` or `"saw"`; `opts` has `open` (0 to 1), `keep` (`"A"` or `"B"` for a cut-away) and `water`. `crack(null)` closes it again.
- `setCamera(view)`: one of the named views (`cut-face`, `exterior`, `halves`, `closeup`) or orbit parameters.
- `metrics()`: numbers for hill climbing (fill fraction, rim thickness, crystal counts and sizes, band count, enhydro volume, timings).
- `ready`: a promise that resolves after the first frame.

`scripts/render-preset.mjs` uses these to render each preset to a PNG in `hillclimb/runs/`.

## Hill climbing

Two loops, both logged in `hillclimb/log.md`:

1. **Science loop.** Compare `metrics()` against literature targets per preset (for example the share of the radius that is agate rim, the number of surviving crystals versus nucleated, the crystal size). Moves only parameters the research marks as uncertain, within their ranges.
2. **Look loop.** Render each preset headless at fixed views, compare with the matching reference photos: colour statistics in CIELAB per zone, radial band frequency, sparkle density, plus a vision-model judge with a fixed rubric. Moves render-side parameters (absorption, scattering, roughness, band palette) inside their documented bounds.

A change is kept only if the score improves and no other preset gets worse beyond a tolerance.
