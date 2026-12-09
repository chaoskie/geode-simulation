# Geode

A browser simulation that grows a geode from published geochemistry, then lets you crack or saw it open and look inside. Pick a locality, tune the fluid (silica, iron, temperature, pulses, depth), watch agate bands and crystals grow inward over a compressed geological timeline, then open it and read what grew.

Every simulation number carries a source in `docs/research/`. Looks are tuned against reference photos and against Blender Cycles renders of the same geometry.

## Localities

| Preset | What grows |
|---|---|
| Parana amethyst geode | Green celadonite rim, grey agate, violet amethyst points, a few late calcite crystals |
| Moroccan banded agate | Green skin, red and pink bands, blue-grey layers around a quartz-lined lens |
| Quartz geode | Thin skin and a clear quartz druse around an open hollow |
| Enhydro agate | Sealed while wet: trapped water with a bubble that moves when you tilt it, drains when cut |
| Thunderegg | Star-shaped crack cavity in rhyolite, blue-grey and white agate, a quartz centre |
| Septarian | Calcite concretion split into blocks by cracks, brown fibrous calcite, yellow spar |
| Keokuk geode | Knobbly nodule, chalcedony rind, quartz coarsening inward, a few pyrite cubes and dolomite |
| Celestine geode | A few large pale blue celestine spears in a white-lined cavity |

A preset plus a seed always grows the same geode.

## Running it

Needs a browser with WebGPU (recent Chrome or Edge; on Linux Chrome may need `--enable-unsafe-webgpu --enable-features=Vulkan`). There is no WebGL fallback.

```
npm ci
npm run dev        # then open the printed localhost URL
npm test           # unit tests (Vitest)
npm run build      # typecheck and production build
```

Headless checks drive system Chrome through Playwright: `scripts/sim-check.mjs` (simulation, determinism hashes, section images), `scripts/render-check.mjs` (renders), `scripts/ui-check.mjs` (interface flows), `scripts/cycles-check.mjs` (web against the Cycles reference). Each script's header lists its options.

CI (`.github/workflows/ci.yml`) runs the typecheck, `npm test` and the build on every pull request and on main. A GitHub runner has no WebGPU, so the GPU tests skip there and the determinism hashes still come from a local `scripts/sim-check.mjs` run.

## How it works

- **Simulation** (`src/sim`, WGSL compute): a voxel grid with dissolved silica, quartz and amorphous silica solubility (Rimstidt 1997, Gunnarsson and Arnórsson 2000, Fournier and Rowe 1977), the Rimstidt and Barnes rate law, growth regimes after Sunagawa, crystals as kinetic Wulff polyhedra so the ones pointing inward win (geometric selection), wall sealing for enhydros, depth and pressure (IAPWS-IF97), boiling, carbonate layers. Minerals, crystal shapes, materials and optics are data tables, so a new mineral is a row, not new shader code. See `docs/sim-model.md` and `docs/design.md`.
- **Renderer** (`src/render`, WGSL): a sphere tracer over a distance field with exact crystal polyhedra, Fresnel, refraction, Beer-Lambert absorption, agate bands from the fluid history, heat treatment colours, water, AgX tone mapping. See `docs/renderer.md`.
- **Interface** (`src/ui`): locality cards, dials, a workshop with every sourced parameter, growth timeline, crack and saw, a "What you see" panel. See `docs/ui.md`.
- **Hill climbing** (`hillclimb/`): a science loop against literature targets and a look loop against reference photos (masked to the specimen, with local colour terms). Logs in `hillclimb/log.md` and `hillclimb/log-look.md`.
- **Ground truth** (`tools/blender`): export a grown geode and rebuild it in Blender Cycles to check the web renderer. See `docs/blender-reference.md`.

## Research and roadmap

- `docs/research/`: formation, presets, rendering, pressure and temperature, heat treatment, veins and vugs, each source marked with how it was accessed.
- `docs/geology-roadmap.md`: the plan for more formations and for depth, pressure and heat as inputs.

Reference photos are not part of the repository.

## Status

Work in progress. Open work and decisions are tracked in GitHub issues; known gaps per preset are in the issue comments and in the hill-climb logs.
