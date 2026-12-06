# Renderer

How the geode is drawn. The design intent is in `design.md` ("Rendering", "App hooks") and the optics numbers in `research/rendering.md`; this file is how it is built and run. Code is in `src/render/`, the app shell is `src/main.ts`.

## API

```ts
const r = new Renderer(gpu, canvas, { offscreen? });
r.setState(state);                          // any SimGpuState; the distance field is rebuilt only when state.version (or the cell buffer) changes
r.setCut({ normal, offset }, 'crack' | 'saw', open /* 0..1 */, { keep?: 'A' | 'B', water?: boolean });  // r.setCut(null) closes it
r.setCamera({ yaw, pitch, distance, target, fovDeg })   // any subset, or a look-at { eye, target, up?, fovDeg? }
r.setLook(look | 'parana' | 'morocco' | 'quartz');    // colours and absorption, render-side only (quartz: colourless quartz on a warm tan host; `main.ts` maps quartz-geode to it; the parana look has the grey basalt host)
r.render();  r.start();                    // one frame, or a dirty-flag rAF loop
r.benchmark(frames)                        // wall-clock ms per frame, waiting for the GPU after each, plus GPU ms from timestamp queries when the device has them
r.capture()                                // offscreen mode: RGBA pixels of one frame
```

Orbit with the mouse or one finger, pan with shift-drag, right-drag or two fingers, zoom with the wheel or a pinch. Lengths in the API are cm from the centre of the grid box. The plane is `dot(normal, p) = offset`; half A is the side with `dot > offset`.

The renderer only reads `SimGpuState`. It allocates its own distance field texture and never writes simulation buffers.

## Pipeline

1. **Distance field** (`distanceField.ts`, compute). Jump flooding over solid cells (materials 1 to 6) and over void cells (fluid, gas, outside), then a two-round binomial blur of the signed distance, because binary occupancy alone renders as stair steps. Output is a 3D `rgba16float` texture: `r` signed distance in cells (positive in void), `g` 1 when the nearest surface faces the outside air, `b` 1 for water. Built once per `state.version`.
2. **Scene pass** (`sceneShader.ts`, one fullscreen fragment shader) into an `rgba16float` target at `renderer.scale` of the canvas size.
   - Sphere tracing of `F = max(distance, -clip)`: the clip is the cut half space, so the exterior, the cavity wall, the cut face and the cavity seen through the opening are all one march.
   - Two halves after a cut: each has its own rigid transform (`cut.ts`), opening like a book about a spine at the edge of the plane. `crack` displaces the plane with noise (rough, matte), `saw` keeps it flat (glossy).
   - Crystals in the march: every `0.7` cells near a surface the polyhedra of the crystals owning cells next to the ray are tested exactly. A ray that reaches the distance field surface (blurred, so it can sit a little outside the exact crystals) without hitting a polyhedron gets a second test against the polyhedra grown by 0.9 cell (a crystal owns every cell whose centre is inside its polyhedron, so its cells stay within that grown shape); a contact on calcite, agate or rock next to quartz is a wall hit. The march never steps on into the solid: stepping through ended deep inside it as a wall hit with no light, the black holes of the druse.
   - Cut plane through crystals (saw): a crystal claims a point on the plane from its exact polyhedron (the deepest gauge wins, as in the simulation), but only when the cells around the point are quartz or void (`windowOk`); next to chalcedony, rock or calcite the cell majority decides, so the polyhedron bases do not cover the agate skin. The march also looks ahead to the plane crossing, so a crystal tip that sticks out of the voxel surface still gets its window with an exact outline. A crack plane keeps the cell decision.
   - Exterior: the distance field surface plus procedural knobs, pits and staining, lit by a camera-relative studio (procedural softboxes), with distance field ambient occlusion and soft shadow.
   - Cut face: material from a cubic B-spline gather of the cells at the plane (smooth boundaries between host rock, celadonite, agate and quartz), agate colour from `timeline(born)` with `born` interpolated across cells so bands finer than a cell show, translucency by a 7 step absorption and scattering march into the agate.
   - Cavity: on crystal cells the renderer intersects the owning crystal's polyhedron (the shared `qz*` WGSL from `crystalShape.ts`, with an entry and exit face variant) for exact facets. Fresnel, per-channel refraction (n_o 1.5525, 1.5460, 1.5421), total internal reflection, up to two internal bounces and Beer-Lambert absorption. Each facet is outlined by a thin bright rim (light leaves through the bevel between two facets; width from the pixel footprint) and the rhombohedral terminations mirror the softboxes in a wider lobe. Inside the cavity the diffuse key and its shadow swing 40 % toward the viewing axis (`keyD`): a hard key at 50 degrees off the axis leaves the floor of a deep half-cavity in shadow, so the whole druse was lit by ambient light only. The key shadow cone is 2.4 wide (about the 24 degree radius of the key softbox in `envW`). A saw or fracture plane through a crystal is a flat window into it.
   - Water: Fluid cells render as water, index 1.333. The Fluid and Gas interface is found from the `b` channel, then refracted and reflected; quartz under water is nearly invisible (F0 0.005). Only void samples count as water: the `b` channel of a solid cell is that of its nearest void cell, and reading it at a wall drew a fake water surface with the terraced normal of a 0/1 field (the moire rings and speckle of the growing x-ray view, issue 23).
3. **Present** (`PRESENT_WGSL`): saturation, AgX tone mapping (as in three.js), sRGB, dither. Background pixels carry their display colour directly (alpha 0) so the black studio background is not lifted by AgX.

## Conventions the renderer relies on

These follow `layout.ts` (see its additive notes): +Y is up, cell `(x, y, z)` covers `[x, x+1)` so its centre is at +0.5, crystal seeds are in the same continuous cell coordinates, crystal local frame is `quatRotateInv(q, gridPos - seed)`, sizes are support distances in cells. `crystalCount` word 0 is not read: crystal ids come from the cells.

Colour of a crystal comes from two places. The crystals buffer holds the chemistry at nucleation (Fe, Al, dose bytes). The iron of each growth zone comes from the timeline at that zone's `born`, so a crystal can be colourless at the base and violet at the tip. Absorption is `sigma_amethyst * Fe' * dose * gain` per cm (the table in `research/rendering.md` 1.2; `gain` is the render-side tuning knob in `look.ts`), where `Fe'` ramps the iron in from about 9 to 21 ppm: quartz with less iron stays colourless (RPC2013, as in the Parana preset). Colourless quartz scatters a milky body (`crystalMilk`), amethyst zones keep a third of it. Facets carry point glints (one random-tilt spot per 2x2x2 cells, scaled by `sparkle`). Silica in the timeline sets how milky a band is, normalised to the 10th to 90th percentile of the silica the chalcedony and opal cells recorded (a histogram of timeline silica at their `born`, built with the distance field; `idle()` waits for it). Fe-oxide pigment and redox set the band hue (olive, yellow-brown, red), Mn darkens. Calcite is still a cell surface; it is drawn transparent, showing the first other material along the refracted ray with a pale honey tint.

## Test volumes

`testVolume.ts` generates deterministic synthetic geodes as real `SimGpuState` buffers: `parana` (thick pale agate rim, amethyst druse, big hollow) and `morocco` (mostly filled bands, small hollow), optional water pool. They follow the conventions above, use the same crystal ownership rule (`quartzSignedGauge`, deepest gauge wins), and mimic the simulation's chemistry words (little iron at nucleation, dose 0.5, late iron in the timeline). They are for development and tests only.

## Running it

- App: `npx vite`, then `http://localhost:5199/` for the interface (`docs/ui.md`), or for the bare canvas without any chrome `http://localhost:5199/?test=parana` or `?test=morocco` (add `&water=1`, `&cut=saw|crack`, `&view=exterior|cut-face|halves|closeup`, `&scale=0.75` or `&scale=auto`), or `?preset=parana-amethyst` to run the real simulation to the end of its timeline (add `&live=1` to watch it grow).
- Automation hooks (`window.__geode`, with `?auto=1`, `?test=` or `?preset=`): `ready`, `load(preset | 'test:parana', seed, overrides)`, `runToEnd()`, `crack(plane | null, style, { open, keep, water })`, `setCamera('exterior' | 'cut-face' | 'halves' | 'closeup' | orbit)`, `metrics()` (frame times, distance field builds, simulation metrics), `crystalStats()`, `screenshot()` (offscreen only), `advance(fraction)` (with `run=0`: steps the simulation to a fraction of its timeline for mid-growth captures). `metrics()` reports `gpuMs` and `gpuMedianMs` from timestamp queries when the browser grants `timestamp-query` (requested in `src/gpu.ts`; null otherwise), next to the wall-clock frame times.
- Look loop: `node hillclimb/look.mjs --photos <dir> [--preset ...] [--tag name]` renders the presets at views framed like the reference photos and scores them (`hillclimb/log-look.md`).
- `node scripts/render-check.mjs [--only parana] [--preset parana-amethyst,moroccan-agate] [--views exterior,cut-face,halves,closeup] [--scale 0.5] [--size 1920x1080] [--water] [--tag name]` captures PNGs to `hillclimb/runs/render/` and prints frame times. It starts `npx vite` on port 5199 when none is running.

## Headless Chrome caveat

On the NVIDIA Vulkan stack used for development, headless Chrome loses the WebGPU device on the first `canvas.getContext('webgpu').getCurrentTexture()` ("Requested allocation size is smaller than the image requires", a swap chain memory import failure), even for a plain clear pass. The renderer therefore has an offscreen mode (`?offscreen=1`, `new Renderer(gpu, canvas, { offscreen: true })`) that renders to its own texture and reads it back. Headed Chrome presents to the canvas normally. A GPU shared with other jobs inflates the measured frame times; measure on an idle GPU.

## Known limits

- Calcite crystals (kind 1) are drawn as cell surfaces, not as rhombohedra or scalenohedra; birefringence is skipped (research 1.1).
- Crystal facets are exact, but a crystal whose polyhedron reaches more than about 1.5 cells beyond its cells (early growth, crowded corners) is only found through the grown-polyhedron second test, and one smaller than a cell can be missed by the distance field (the field is blurred over about 2 cells). Gaps between points show the nearest solid (neighbouring crystals, calcite, agate) shaded with distance field occlusion, not a modelled bounce.
- Shader compile is the slow part of a first frame: about two to four minutes on the development stack for the scene shader after any change (the driver caches it afterwards). Everything in `traceHalf` and the shading functions is inlined, so each added call site matters.
- A cut geode has no water unless `water: true` is passed; with a rotated half the water surface follows the half's own frame, so use it with `open = 0` and `keep` (a cut-away).
- Shadows and occlusion see the distance field only: the other half does not shadow, and crystals do not cast analytic shadows.
