# Blender Cycles reference

A path-traced ground truth for the web renderer (issue #20). The same simulated geode, cut with the same plane, opened
the same way, seen by the same camera under the same studio, is rendered in Cycles, so shader differences can be read
off side by side and turned into look and shader changes. Optics numbers are from `research/rendering.md`, the web
renderer is described in `renderer.md`.

## Pipeline

1. **Export** (`scripts/export-geode.mjs`, headless Chrome on the GPU). Runs a preset to the end of its timeline with
   `?preset=<id>&offscreen=1&cut=saw&view=halves`, captures the web frame at each size, then calls
   `window.__geode.exportState()`, which reads back the `cell`, `born` and `crystals` buffers and the timeline texture
   (a compute pass copies it, the texture has no `COPY_SRC`), together with the grid spec, the cut, the book-opening
   transforms of both halves (`halvesTransform`, the same call the renderer makes), the orbit camera and its basis, and
   the look. Output in `hillclimb/runs/export/<preset>-seed<k>/` (gitignored): `manifest.json`, `cell.u32`,
   `born.f32`, `crystals.bin`, `timeline.f32`, `web-1280x720.png`, `web-1920x1080.png`.
2. **Build and render** (`tools/blender/build_geode.py`, Blender headless). Reads the export and builds the scene in
   the web frame (1 Blender unit = 1 cm, so volume coefficients are per cm) under a root empty that turns +Y up into
   Blender's +Z up. Writes `<out>.png` (AgX), `<out>.exr` (scene linear), `<out>.json` (timings, device, settings)
   and, with `--blend`, a `.blend` with its atlas EXRs to open and look around in.

```sh
node scripts/export-geode.mjs --preset parana-amethyst,moroccan-agate --seed 1      # about 50 s
for p in parana-amethyst moroccan-agate; do
  blender -b --factory-startup -P tools/blender/build_geode.py -- \
    --export hillclimb/runs/export/$p-seed1 --out hillclimb/runs/blender/$p.png \
    --size 1280x720 --samples 128 --hero 1920x1080 --hero-samples 48 --blend hillclimb/runs/blender/$p.blend
done
node hillclimb/compare.mjs hillclimb/runs/blender/parana-amethyst.png hillclimb/runs/export/parana-amethyst-seed1/web-1280x720.png
```

Options: `--device auto|OPTIX|CUDA|CPU` (auto tries OptiX, then CUDA, then falls back to the CPU and says so),
`--dispersion channels|closures|none`, `--border x0,x1,y0,y1` (render a cropped region, for quick looks),
`--no-render` (build and save only).

### Blender build and GPU

The Fedora package of Blender 5.2.2 (`/usr/bin/blender`) is built without CUDA, OptiX and OpenImageDenoise: its Cycles
device list only offers HIP, and the denoiser list is empty. Every render below therefore ran on the CPU (i9-12900H,
20 threads, shared with other jobs) without denoising, which is why they show some grain. The official Linux build
from blender.org has CUDA, OptiX and OIDN; with it `--device auto` picks OptiX on the RTX 3060 and the script turns on
the OptiX denoiser. Running a downloaded build was not available in the session that made these renders, so the GPU
path is untested.

## What is built

**Body: host rock, celadonite, agate, calcite cells without a crystal.** One closed mesh per half: surface nets (numpy, `surface_nets`) on a
Gaussian smoothed (sigma 0.85 cell) occupancy of materials 1, 2, 3, 4 and 6 (calcite only where no calcite crystal owns the cell, see Calcite below), with the halves plane intersected in the
field and the vertices near it snapped onto it, so the cut face is exactly flat with a sharp rim. Quartz cells are not
part of the body: the crystals fill those holes. Material properties are looked up per shading point from five 3D
atlases (one z slice per tile of a float image, trilinear, built in the node tree by `Atlas`): the smoothed body field,
the material weights (agate, opal-CT fraction, celadonite, host, outside), the interpolated `born` normalised by the
timeline length, the quartz absorption per cell, and the scattering and absorption of the non-agate materials.

- Surface: a polished dielectric (IOR 1.53, roughness 0.03 on the saw cut, 0.25 on the cavity wall) where the
  material is agate, celadonite or calcite; opaque rock (diffuse under Fresnel weighted gloss) where it is host rock
  or the exterior rind. The rind and host speckle are procedural noise, simplified from the web shader.
- Volume (Volume Coefficients node): the band grown at time `born` is looked up in a 4096 x 1 table baked from the
  exported timeline with the web's `agateMedium` formulas (silica sets milky versus clear with the same percentile
  normalisation as `Renderer.analyzeTimeline`, Fe-oxide pigment and redox set the hue, Mn darkens; opal-CT scatters
  1.4 times more). Because `born` is interpolated before the lookup, bands finer than a cell survive, as in the web.
- Turning the web's band numbers into a physical medium (`medium()`): the web march uses the band colour `alb` as the
  colour a band shows, `ss` as scattering and `sa` as absorption per cm. In Cycles the extinction is `ss + sa` and the
  single-scattering albedo is chosen so that a thick layer of the band, seen through a polished face of index 1.53,
  reflects exactly `alb` (Jensen dipole with the internal reflection at the face, inverted numerically). So a thick
  milky band renders as bright as its look colour says, and every remaining difference is translucency, thickness,
  lighting or occlusion, not a reinterpretation of the knobs. Without the inversion (albedo = `alb` per scattering
  event) agate renders far too dark. Isotropic phase function, so the inversion holds; research 1.3 suggests forward
  scattering (g 0.3 to 0.6) for agate.

**Calcite.** Every calcite crystal (crystals word 3 kind 1 rhombohedron e{10-14} or kind 2 scalenohedron v{21-34} with its
truncating e{10-14}) that owns calcite cells, as its exact convex polyhedron from the face definitions of `crystalShape.ts`
(`calcite_faces`: Miller-Bravais normals orbited under -3m, support words 8 to 10 like quartz), clipped by the cut plane
and, like quartz, switched to a transparent BSDF where the body field exceeds 0.5. The polyhedra of a half are united
with the boolean (one dielectric). The cells of these crystals are removed from the body volume (`calcite_crystal_ids`,
`Fields`), so the white scattering model of calcite (albedo 0.94, the cut-face model) is gone for them; calcite cells
that no valid polyhedron claims stay in the body as before. Material `calcite` (`calcite_material`), values read from
the export's look with the `look.ts` defaults as fallback:

- Glass BSDF at `calciteIor` (mean index 1.6, roughness 0.015), no birefringence and no dispersion, as in the web.
- Beer-Lambert absorption `calciteSigma` per cm (pale honey 0.03 / 0.09 / 0.28), the same for every crystal (the web
  scales it 0.7 to 1.3 per crystal id; the union cannot carry that).
- A grey isotropic volume scatter from `calciteMilk`, by the same mapping as the quartz milk (`milk_sigma_s`, below) with
  the web's calcite reference path of 2.5 cm: 0.1 gives 0.06 per cm, 0.4 gives 0.36 per cm.
- Calcite crystals that sit against quartz overlap it; the two unions are separate glass objects.

- **Quartz milk (`crystalMilk`).** The quartz volume carries an isotropic, grey, non-absorbing scatter, so Cycles checks
  the light transport under the same material assumption as the web (milky quartz from fine inclusions). The web adds
  `exp(-sigma * MILK_PATH) * milk * E / pi` (`sceneShader.ts`): a Lambertian body of albedo `milk`, tinted by 2.45 cm of the
  crystal's own absorption (2.5 cm for calcite). Mapping (`milk_sigma_s` in `build_geode.py`): a conservative slab of optical
  depth tau reflects `R = 0.75 tau / (1 + 0.75 tau)` (two-stream), so `R = milk` at the reference path gives
  `sigma_s = (4/3) milk / (1 - milk) / path` per cm (small milk: about 0.54 milk per cm; the old calcite estimate was 0.5).
  `milk` is read from the export's look (`crystalMilk`, fallback 0.3, the common `look.ts` value). Amethyst zones keep a
  third (`AMETHYST_MILK_BLEACH`), blended by the absorption's green channel from 0.1 to 1.2 per cm, as `crMilk` does.
  Assumptions: isotropic phase, no inclusion absorption, no wavelength dependence, the reference path standing for the crystal
  thickness. Unlike the web, the scatter also removes light from the transmitted path, so transmission is slightly darker in
  Cycles. Scores with and without it: `hillclimb/log-look.md` "Cycles quartz milk".

**Quartz.** Every quartz crystal that owns cells (alive or overgrown) as its exact convex polyhedron: the 13
half-spaces of `crystalShape.ts` in the crystal's frame, plus the cut plane, vertices by intersecting plane triples
(`convex_polytope`). About 40 percent of a polyhedron's volume overlaps a neighbour (parana: 37,000 of 93,000 quartz
cells inside a polyhedron belong to another crystal), so all polyhedra of a half are united with the Manifold boolean
into one dielectric; separate overlapping glass objects would add refracting faces inside the quartz. The polyhedra also
reach into the wall (the base face sits a prism radius below the seed: 26,000 chalcedony cells lie inside polyhedra in
parana); those facets are switched to a transparent BSDF where the body field exceeds 0.5, which clips each crystal
exactly where the smoothed wall is, and their absorption is switched off there too.

- Glass BSDF, roughness 0.015, n_o per channel 1.5421 / 1.5460 / 1.5525 (650, 550, 450 nm, Ghosh 1999).
- Beer-Lambert absorption from the same model as the web `crystalSigma`, evaluated at each quartz cell centre
  (`quartz_cell_fe`): the crystal's iron record (crystals word 14: the front Fe at the surface grading to the nucleation Fe
  with depth below the crystal surface), the sector strength of the facet family that bounds the point (r 1.5, m 1,
  z 0.45) and 0.8 to 1.25 from the base to the tip, Al and dose from the chemistry word, then the colour-centre ramp
  (`amethystFe`, smoothstep from `amethystFeLo` to `amethystFeHi`). The web evaluates it per hit; Cycles integrates it
  along the actual path. Until 2026-12-09 the builder used the timeline iron at each cell's `born` (at least the
  nucleation Fe) with no sectors and no depth grading: it coloured the bases of the amethyst points violet that the web,
  following the crystal record of issue 28, leaves colourless and milky, and that colour model gap alone was a third of
  the parana distance (0.174 against 0.126 on the same web frame; `hillclimb/log-look.md` "Cycles match 5"). Renders
  made before the ramp was added (issue 29) have no ramp either.
- **Dispersion.** Blender 5.2.2 has no dispersion input on the Glass or Principled BSDF (checked: Glass has Color,
  Roughness, IOR, Normal, Weight, Thin Film; Principled has no Dispersion socket). Two ways are implemented. The
  default `channels` renders three passes with one IOR each and keeps the red channel of the 1.5421 pass, the green
  of the 1.5460 pass and the blue of the 1.5525 pass, merged in scene linear before AgX. That is exact per-channel
  dispersion and costs three renders. `closures` adds three Glass BSDFs tinted red, green and blue in one render; it is
  unbiased, but every interface picks one channel at random, so a path through a few crystals almost always ends on a
  channel it does not carry. With the indirect clamp that also loses energy: the cavity came out dark navy.

**Halves, camera, studio, output.**

- The two halves are the body and quartz meshes of each side, parented to an empty with the web `rotA` / `rotB` about
  the hinge (`cut.ts`), so the book opening is identical. (The spine is on the far side of the plane and each half stays on its own side, issue 26; the manifest
  carries the hinge and rotations, so nothing here depends on that choice.)
- Camera: the exported orbit basis (eye, right, up, forward) and the vertical field of view (35 degrees), sensor fit
  vertical. Rims and outlines line up with the web frame to the pixel.
- World: the web's `envW` at roughness 0 (gradient plus key, fill and rim softboxes, camera relative) baked into a
  2048 x 1024 equirectangular image with importance sampling; camera rays see the web background colour instead. The
  web lights its diffuse surfaces with a separate `irradiance()` approximation of the same studio; Cycles integrates
  the environment itself.
- AgX view transform, look None, exposure 0. The web's extra saturation (1.12) and vignette (0.35) are not applied.
  The `-webtm` frame applies the web presentation: exposure, white balance (`warmth`, since 2026-12-09; before that the
  thunderegg, keokuk and septarian frames were presented without it), saturation, vignette and the web's AgX.
- Cycles settings: adaptive sampling (threshold 0.006), bounces max 2048, volume 1024 (agate needs hundreds of
  scattering events per path), transmission 32, glossy 16, diffuse 4, transparent 64, caustics on, indirect clamp 20.
  Volumes use the Blender 5 default (unbiased).

### Build notes

- Cycles in the Fedora build trips an OpenVDB assertion (`std::vector` index) when it builds the volume bounds of the
  quartz union with n-gon faces; the union is therefore triangulated.
- A Principled BSDF for both the dielectric and the opaque layer, together with a volume in the same material, makes
  Cycles warn "Maximum number of closures exceeded" (88 > 64); plain Glass, Diffuse and Glossy BSDFs plus the Volume
  Coefficients node stay inside the budget.
- Volume Absorption and Volume Scatter are replaced by the Volume Coefficients node, which takes absorption and
  scattering per channel directly.

## Timings

Measured on the development laptop with other jobs running (load average 18 to 27 on 20 threads), Blender 5.2.2 from
Fedora on the CPU, no denoiser. A GPU build would be several times faster.

| step | parana-amethyst | moroccan-agate |
|---|---|---|
| export: simulate to the end, capture, read back | 45 s (43.7 s simulation) | 3 s (1.5 s simulation) |
| web frame, 1280 x 720 halves view | 17.4 ms | 10.1 ms |
| build in Blender (fields, atlases, meshes, booleans) | 7 s | 18 s |
| crystals built per half | 248 / 252 (union: 3,000 faces) | 79 / 84 |
| Cycles 1280 x 720, 128 spp x 3 dispersion passes | 22.7 min | 56.7 min |
| Cycles 1920 x 1080, 48 spp x 3 dispersion passes | 22.5 min | 44.8 min |

## Comparing the two renderers

Files: `hillclimb/runs/export/<preset>-seed1/web-1280x720.png` (web) against `hillclimb/runs/blender/<preset>.png`
(Cycles, Blender AgX) and `<preset>-webtm.png` (the same Cycles radiance presented with the web's own AgX, saturation
1.12 and vignette, `tools/blender/web_tonemap.py`). Outlines, the rim, the celadonite and agate layers and the cavity
line up to the pixel, so region statistics compare like with like.

**Compare with `-webtm`, not with Blender's AgX.** The web's AgX (the three.js port) and Blender's AgX are different
curves: the same Cycles frame scores 0.285 against itself between the two presentations, almost all of it in the colour
term (0.78). Blender's AgX turns the host rock from hue 52 to 67 and the amethyst from 320 to 300 (bluer) and loses
about 5 chroma. It is the curves themselves: without the web's saturation and vignette the two still differ by 0.313.

**Correction (look round 4, 2026-12-07).** Part of this difference was a bug: the web's AgX inset matrix (and the copy in `web_tonemap.py`) was written row by row into a column-major `mat3x3f`, so a neutral grey came out with R > B > G and every white got a pink cast. Both now hold the columns of the published GLSL matrix. The numbers in this paragraph and in item 7 were measured with the transposed matrix; the `-webtm` frames in `hillclimb/runs/blender` were re-presented with the fixed one (web vs Cycles parana 0.1239, moroccan 0.0655).
Image distances against
the web frame, `node hillclimb/compare.mjs <cycles> <web>` (lower is closer; README: same specimen 0.05, unrelated
specimens 0.3 to 0.55):

| | whole frame | half A (left) | half B (right) |
|---|---|---|---|
| parana, Cycles with Blender AgX | 0.325 (color 0.82, lum 0.20) | 0.350 | 0.339 |
| parana, Cycles with the web presentation | **0.114** (lum 0.32, band 0.15, radial 0.11, texture 0.10, color 0.06) | 0.133 | 0.140 |
| parana 1920 x 1080, web presentation | 0.108 | | |
| moroccan-agate, Cycles with Blender AgX | 0.266 (color 0.60, lum 0.33) | | |
| moroccan-agate, Cycles with the web presentation | **0.120** (lum 0.25, sparkle 0.16, color 0.11, radial 0.10, band 0.09) | 0.138 | 0.138 |
| moroccan-agate 1920 x 1080, web presentation | 0.113 | | |

Region statistics (CIELAB of the PNG; `lin` is the display-linear mean) for parana, web against Cycles with the web
presentation:

| region | web | Cycles (web presentation) |
|---|---|---|
| host rock below the cavity | L* 35.9, C* 17.9, hue 51 | L* 42.9, C* 17.5, hue 52 |
| cavity (amethyst druse) | L* 45.1, C* 15.5, hue 338 | L* 20.2, C* 17.6, hue 320 |
| cavity pixels darker than 30/255 | 1.7 % | 33 % |
| cavity pixels brighter than 200/255 | 1.4 % | 0.3 % |
| agate band on the floor | L* 73.0, C* 6.5 | L* 52.1, C* 7.2 |
| celadonite band | L* 45.9, C* 17.1, hue 142 | L* 41.2, C* 15.4, hue 137 |

The same for moroccan-agate (zones read off a column through the left half: celadonite, opal-CT, the red banded
chalcedony, the inner white chalcedony, the cavity):

| region | web | Cycles (web presentation) |
|---|---|---|
| host rock | L* 47.8, C* 16.5, hue 45 | L* 54.0, C* 15.0, hue 45 |
| opal-CT zone | L* 53.6, C* 11.1, hue 56 | L* 50.3, C* 10.5, hue 67 |
| red banded zone | L* 57.7, C* 32.5, hue 36 | L* 42.2, C* 43.8, hue 42 |
| band contrast across the red zone (sd of the band profile) | 3.6 L* | 1.8 L* (grain included) |
| inner white chalcedony | L* 76.0, C* 7.1, hue 11 | L* 53.5, C* 13.7, hue 23 |
| cavity | L* 53.0, C* 9.2 | L* 29.9, C* 15.3 |

## Where the web renderer differs, and what to change

Each item: what Cycles shows, why the web differs, and a concrete change with the `look.ts` knob or `sceneShader.ts`
section it belongs to. Numbers are parana unless marked; compare against `-webtm`.

### 1. The cavity is far too bright in the web (occlusion and crystal fill light)

The parana druse is L* 45 in the web and L* 20 in Cycles (about 4.5 times the linear radiance), and a third of the
cavity is near black in Cycles against 2 percent in the web; the moroccan-agate cavity is L* 53 against 30. Light reaches the inside of a half geode only through the cut, and
every ray towards the back of the cavity crosses several crystals. The web lifts the cavity in three places:

- `shadeCrystal`: the "milky body" term `exp(-sigma * 0.45) * 0.3 * irradiance(n, max(keyVis, 0.3), max(ao, 0.35))`
  adds diffuse light to every facet, with floors on shadow and occlusion, so even a facet in the back of the cavity
  gets 30 percent key light. Clear quartz has no such term in Cycles. Change: make it a look knob (`crystalHaze`,
  default about 0.05) and drop the floors (use `lit.keyVis` and `lit.ao` as they are).
- `crystalTransmit`: the light behind a crystal is `irradiance(cAxis, max(keyVis, 0.4), max(ao, 0.5))`, again with
  floors, so the wall seen through a crystal is lit even deep in the cavity. Change: use the occlusion at the exit
  point (`ambientOcc` at `xw`, which the exit already has the position for) and no floors.
- `ambientOcc` reaches about 35 cells with five taps and only sees the blurred distance field, which the crystals are
  barely part of. Change: add a long-range openness term for points inside the cavity, for example `visDir` from the
  shading point towards the cut opening (`-gSide * U.cut.xyz`) at 30 to 60 cells, multiplied into the ambient and fill
  terms of `irradiance` for cavity hits.

### 2. Diffuse lighting is weaker than the studio it reflects

Host rock on the cut face is L* 36 in the web and L* 43 in Cycles for parana, 48 against 54 for moroccan-agate; the
hue matches (51 against 52, 45 against 45). `irradiance()` is a
hand-made approximation of `envW`: key 3.6, fill 1.1, rim 0.8. Integrating the softboxes of `envW` (radiance times
solid angle) gives key 8 x 0.546 sr = 4.4, fill 2.9 x 0.77 sr = 2.2 and rim 5.2 x 0.196 sr = 1.0. Change: in
`irradiance()` set the key to 4.4, the fill to 2.2 and the rim to 1.0 (or derive them from the softbox constants, so
diffuse and specular stay one studio). The exterior albedos and `host` in `look.ts` were tuned against the darker
diffuse light and may need to come down by the same factor once this lands.

### 3. Sparkle is synthetic

Cycles facets (roughness 0.015, F0 0.046) can only reflect the softboxes: about 0.4 at normal incidence for the key,
more at grazing angles and through total internal reflection. Pixels brighter than 200/255 in the cavity: 1.4 percent
in the web, 0.3 percent in Cycles. Most web highlights come from the glint term in `shadeCrystal`
(`pow(dot(r, glintD), 160) * 70 * sparkle`), which reflects a random direction per facet into a highlight 9 times
brighter than the key softbox. Change: lower `look.sparkle` from 1.0 (parana) and 1.4 (morocco) to about 0.3, or
let the reference photos decide; the polyhedra alone do not produce it. Once the cavity is darker (item 1) the same
highlights will also stand out more, so lower it after that change.

### 4. Amethyst hue and saturation

Update (issue 29, cavity colour): the "same absorption" statement below is not exact. The web ramps the iron in between 9 and 21 ppm (`amethystFe`), `build_geode.py` does not (`fe * dose * gain`), and the mean parana crystal has 5 ppm, so the reference colours crystals the web leaves colourless. The web parana look now ramps from 0 to 10 ppm (`amethystFeLo`, `amethystFeHi`); put the same ramp into the builder before the next comparison. The other causes, ranked, are in `hillclimb/log-look.md` "Cavity colour".

With the same absorption (`amethystSigma` 1.4 / 2.6 / 0.45 per cm, `amethystGain` 6.5, mean per crystal cell 0.34 /
0.62 / 0.13 per cm), Cycles shows hue 320 and C* 17.6 in the druse, the web hue 338 (pinker) and C* 15.5. The longer
paths through several crystals in Cycles take out more red than blue (sigma 1.4 against 0.45), which turns the
violet bluer, and the web mixes in the uncoloured milky term (item 1),
which pulls the colour towards grey-pink. Change: fix item 1 first; then the web will be close in hue. No change to
`amethystSigma` is indicated by Cycles. Zoning is integrated along the path in Cycles but sampled once per hit in the
web (`crystalBornAt`); in these presets the iron is nearly constant per crystal, so that makes no visible difference yet.

### 5. Thin agate bands over a dark backing are too bright

The parana agate is a 2.4 mm band between the celadonite and the cavity. Web L* 73, Cycles L* 52: in Cycles about half
of the light that enters a milky band diffuses through it into the green celadonite and is absorbed there, and what
comes back carries a green tint (hue 187 under Blender's AgX). The web march (`shadeCutFace`, 7 steps over
`agateDepthCm`) adds `alb * E * (1 - exp(-ss dt))` per step and attenuates by `0.5 ss + sa`: a single scattering
estimate that treats a band as a reflector of its own colour, independent of what lies under it. Change: replace the
per-step sum by a two-flux (Kubelka-Munk) composition from the deepest step up: for each step a layer reflectance and
transmittance from its absorption and scattering, then `R = R_layer + T_layer^2 R_below / (1 - R_layer R_below)`.
It costs the same 7 steps and gets thin bands and their backing right. `agateDepthCm` should then be at least the
depth that still contributes, about 1 cm for milky bands. Moroccan-agate shows the same: its inner white chalcedony,
which lies on the red bands, is L* 76 and neutral in the web, L* 54 and pink (C* 14, hue 23) in Cycles, because the red
bands under and beside it colour the light that diffuses back.

How far light spreads in a band is its diffusion length `1 / sqrt(3 sigma_a (sigma_a + sigma_s))`: with the albedos the
inversion gives, under a millimetre in the strongly pigmented red bands (sigma_a of several per cm in green and blue)
and centimetres in the milky bands (sigma_a of a few thousandths per cm), where only the band's thickness and its
backing stop the light.

### 5b. Banded agate: contrast and saturation

In the moroccan-agate red zone the web shows crisp alternating red and pink bands (band profile sd 3.6 L*, L* 58,
C* 33). In Cycles the same bands are half as contrasty (sd 1.8 L*, and that includes grain), darker (L* 42) and more
saturated (C* 44): light diffuses sideways across bands at least as far as a band is wide (the diffusion length, see
item 5, is under a millimetre in the red bands and much longer in the pale ones between them), and on its way it passes
through the red bands several times, which deepens the red. The web looks up the band colour at the exact `born` of
the shading point (`timelineFiltered`, only blurred for pixel footprint) and its march goes straight down into the
same band, so neither effect exists there. Changes, `shadeCutFace` band anti-aliasing section: give `gBornBlur` a floor equal to the
diffusion length converted to born time with the born gradient that is already computed (`b1`, `b2`), so bands mix
over the distance light really travels; and with the two-flux march of item 5 the repeated filtering through red bands
comes out by itself. If the web keeps its crisper look on purpose, then `bandClear` and `bandMilky` are the knobs, but
crispness at this band spacing is not physical.

### 6. Dispersion is invisible in this view

The three passes (n 1.5421, 1.5460, 1.5525) have the same mean cavity luminance to four digits (0.0550 against
0.0551), and their per-pixel differences (mean 8.7 percent) are at the level of the sampling noise of two runs that
start from the same seed. No coloured fringes are visible. The web's per-channel refraction in `crystalTransmit` costs
three traces per crystal pixel for no visible gain here; a single channel at 1.546 (with per-channel Fresnel kept)
would be a safe speed-up, unless closeups of large clear crystals show fire.

### 7. The tone mapper is part of the look

See "Compare with `-webtm`" above. Most of the "15 degrees warmer and more saturated" that was measured here was the
transposed inset matrix (now fixed); remeasure before porting anything. If the reference photos are matched in the web, this does not matter; if renders are meant to look
like Blender's AgX (for example to reuse Cycles look development), port Blender's AgX (its OCIO base with the primaries
rotation) into `PRESENT_WGSL` instead of the Filament variant.

### 8. Brown patches in the web cavity

Update (issue 29): the cause was not `shadeCavityWall`. The patches are pixels of the cut plane between crystal windows whose smoothed material is void, which `shadeCutFace` painted as host rock; they are now a window of the neighbouring crystal (`hillclimb/log-look.md` "Cavity colour"). The text below is the earlier, wrong, diagnosis.

Both web frames show brown, host-coloured patches between the crystals (parana and moroccan-agate); Cycles has white
calcite and chalcedony there and no host rock anywhere in the cavity. The likely cause is `shadeCavityWall`: it picks the
material from `gatherMatSmooth(p - n * 0.6)` and everything that is not agate, quartz, celadonite or calcite falls to
`U.host`. Where a thin calcite or chalcedony crust is only a cell or two thick, the 4 x 4 x 4 B-spline gather is mostly
gas or fluid, so the wall gets the host colour. Change: take the argmax over the solid materials only (ids 1 to 6) in
that gather, or step the sample point in until it is solid.

## Rendering the web frame from an export

The simulation changes after an export is made, so the web frame to compare is rendered from the exported state, not from a fresh run: `node scripts/cycles-check.mjs` (see `renderer.md`, "Running it", Import). Exports from before the per-crystal iron record get their record rebuilt from the timeline. The changes made for the items above and their effect are in `hillclimb/log-look.md`, "Cycles match".

## Limits

- CPU only and no denoiser (see "Blender build and GPU"): the renders keep visible grain, mostly in the celadonite
  and the agate, where every path is a long random walk. Grain adds to the `texture` and `sparkle` terms of
  `compare.mjs` and slightly lowers the measured band contrast.
- The cut is the flat saw cut in both renderers. A `crack` style fracture surface (`fracDisp`) is not rebuilt.
- Host rock speckle and the exterior rind are procedural noise of a similar scale, not a port of the web's
  `exteriorAlbedo`; compare the host by its mean, not its pattern.
- Crystals are clipped against the smoothed wall by the transparency switch, so contacts are right to about a cell;
  calcite stays a cell surface, as in the web; birefringence is ignored; water is not built (these presets drain).
- The albedo inversion is the dipole approximation for a semi-infinite isotropic medium; the volume bounce cap (1024)
  and the indirect clamp (20) lose a little energy in the brightest milky bands. Isotropic scattering is a choice
  (research 1.3 suggests g 0.3 to 0.6), made so the inversion holds.
- One view (halves, plane x = 0, fully open) and one seed per preset. The exterior is not compared.
- The `.blend` files open in Blender to look around; the scene was not built in a live Blender session.

## Files

- `src/main.ts`: `exportState()` hook and `readTimeline()`.
- `scripts/export-geode.mjs`: headless export and web captures.
- `tools/blender/build_geode.py`: scene build and Cycles render.
- `tools/blender/web_tonemap.py`: the web presentation for Cycles EXRs (also called by the builder).
- Outputs (gitignored): `hillclimb/runs/export/<preset>-seed1/`, `hillclimb/runs/blender/<preset>{,-webtm,-1920x1080,-1920x1080-webtm}.png`, `.exr`, `.json`, `.blend` and `<preset>_assets/`.
