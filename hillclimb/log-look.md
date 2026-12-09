# Look loop log

The look loop of `docs/design.md` ("Hill climbing"): render-side parameters, shading and cavity geometry, tuned against the reference photos. Harness: `node hillclimb/look.mjs --photos <dir> --tag <name>` (real simulation, seed 1, views framed like the photos, renders in `hillclimb/runs/look/<tag>/`, gitignored).

## Method

- **Image distance** per preset: the weighted mean of the `imageFeatures.js` distance (the `compare.mjs` features) over these pairs (render view, render crop, photo, photo crop, weight):
  - `parana-amethyst`: both halves of the `halves` view against the matching half of ref-01 (1 each), the `face` view (one broken half face on) against the left half of ref-01 (1), the `druse` close-up against the amethyst and calcite part of ref-23 (0.5) and against the central cavity of ref-11 (0.5).
  - `moroccan-agate`: the `face` view against ref-31 (1), the `saw` view against ref-12 (0.5, banding geometry only).
  - `quartz-geode`: the `face` view against the open half of ref-02 (1) and against ref-16 (1). The catalogue ties both to `keokuk` (ref-02 only loosely); `quartz-geode` is modelled on the keokuk type, so they are the nearest targets.
- **Judge**: a fresh vision subagent per cycle sees only the renders (`parana-amethyst`: halves and druse; `moroccan-agate`: face and saw; `quartz-geode`: face), the target photos and `hillclimb/judge.md`, and returns the rubric JSON. It is never told what changed. The judge mean below is the mean of the seven aspects; "all" is the mean over the three presets. Cycles 0 and 1 used one unpaired judgement per cycle. From cycle 2 on the judge scored the previous and the new render set of each changed preset in one session, as anonymous sets X and Y in varying order, each against the photos (the rubric is unchanged); presets whose renders did not change were not re-judged.
- **Rule**: keep a change only if no preset's image distance gets worse by more than 2 % and the overall judge mean does not drop.
- **Judge noise**: in cycles 1 and 2 the moroccan-agate and quartz-geode renders were pixel identical to cycle 0, yet their unpaired judge means moved by up to 0.28 (overall 2.95 -> 2.67 with only the Parana render changed). That is why the judging became paired. The same render still scores differently across paired sessions (Parana after cycle 3: 2.71, then 2.57), so only within-session differences are used.
- `quartz-geode` has no look of its own: `src/main.ts` maps it to the `parana` look, so every `parana` look change also moves it.

## Cycles

Image distance: parana / morocco / quartz. Judge mean: parana / morocco / quartz (all).

| cycle | change | image distance before -> after | judge before -> after | result |
|---|---|---|---|---|
| 0 | baseline (`origin/feat/geode-growth-simulation` at 4687098) | 0.409 / 0.366 / 0.382 | 3.14 / 3.14 / 2.57 (2.95), unpaired | baseline |
| 1a | march stops at a calcite or agate surface next to quartz cells (no stepping through) | 0.409 -> 0.423 (+3.4 %) / 0.366 / 0.382 | not judged | rejected (distance) |
| 1b | clamped crystal entry (a ray never sees through solid quartz) and cavity-wall albedo from the nearest solid, not from the void (brown host colour) | 0.409 -> 0.415 / 0.366 / 0.382 -> 0.381 | 2.95 -> 2.71 / 3.00 / 2.71 (2.81), unpaired | rejected (judge) |
| 2 | Parana rind: nodule 7.4 x 7.0 x 7.0 -> 6.4 x 6.0 x 6.0 cm, cavity 4.8 x 4.4 x 4.4 -> 5.4 x 5.0 x 5.0 cm (centre y 0.3 -> 0.2, floor -0.55 -> -0.7), box 16 -> 14 cm: a rind of about 0.8 to 1 cm at the top and sides | 0.409 -> 0.327 / 0.366 / 0.382 | parana 2.86 -> 2.86, paired | kept |
| 3 | amethyst colour only above the iron threshold (ramp 9 to 21 ppm Fe, RPC2013) and amethyst gain 6.5 -> 12 | 0.327 -> 0.309 / 0.366 / 0.382 -> 0.345 | parana 2.57 -> 2.71, quartz 2.43 -> 2.57, paired | kept |
| 4 | agate band opacity normalised to the silica recorded by the agate cells (born-time histogram, 10th to 90th percentile) instead of the whole timeline | 0.309 -> 0.310 / 0.366 -> 0.373 (+1.7 %) / 0.345 -> 0.343 | parana 2.57 -> 2.57, morocco 3.00 -> 3.14, paired | kept |
| 5 | quartz-geode rind: nodule 8.2 x 7.8 x 8.2 -> 6.4 x 6.0 x 6.4 cm, cavity 5.4 x 4.9 x 5.4 -> 5.6 x 5.1 x 5.6 cm, box 19 -> 15 cm | 0.310 / 0.373 / 0.343 -> 0.312 | quartz 2.86 -> 3.14, paired | kept |
| 6a | crystal milky-body scatter 0.3 -> 0.12 everywhere | 0.310 -> 0.302 / 0.373 / 0.312 -> 0.322 (+3.3 %) | not judged | rejected (distance, quartz) |
| 6b | milky body as a look knob (`crystalMilk` 0.3); coloured amethyst zones keep a third of it (colourless sugary quartz milky, amethyst tips clear) | 0.310 -> 0.299 / 0.373 / 0.312 | parana 2.57 -> 2.71, paired | kept |
| 7 | point glints on crystal facets (one random-tilt spot per 2x2x2 cells, lobe 24 toward key and rim light, strength 500 x sparkle) | 0.299 -> 0.297 / 0.373 / 0.312 -> 0.315 (+1 %) | parana 2.71 -> 2.71, quartz 3.00 -> 3.14, paired | kept |
| 8 | crystal growth-zone colour from a cubic B-spline average of quartz born times (smooth zoning across a facet) | 0.297 -> 0.312 (+5 %) / 0.373 / 0.315 | not judged | rejected (distance: band and texture terms) |
| 9 | calcite cell surfaces see through (refracted) to the first other material with a pale honey tint, instead of a flat 0.88 white | 0.297 -> 0.295 / 0.373 / 0.315 | parana 2.00 -> 2.00, paired | kept (distance better, judge equal) |
| 10 | moroccan band palette: clear band colour 0.6, 0.66, 0.78 -> 0.22, 0.25, 0.30 (try a), then 0.36, 0.40, 0.48 (try b) | 0.373 -> 0.381 (+2.2 %, a), 0.379 (+1.8 %, b) | morocco 3.29 -> 3.29 (b), paired | rejected (a: distance; b: distance worse, judge equal) |
| 11 | cut plane through crystals: exact polyhedron windows first, and intergrown quartz deep in the solid (more than 1.5 cells from the void) drawn as a milky cut face instead of stepping through | 0.295 -> 0.295 / 0.373 -> 0.369 / 0.315 -> 0.313 | parana 2.43 -> 2.29, morocco 3.00 -> 3.00, quartz 3.43 -> 3.14, paired | rejected (judge: polyhedra cover the quartz-geode chalcedony skin, stair steps in the parana rim) |
| 12 | march through unclaimed quartz cells gives up after 8 steps and returns a wall hit (against black holes in the druse) | 0.295 -> 0.295 / 0.373 / 0.315 -> 0.317 | not judged | rejected (more near-black pixels in the druse, 8484 -> 10413: the holes are not step exhaustion) |
| 13a | Parana host rock 0.2, 0.135, 0.09 -> 0.12, 0.105, 0.09 (grey basalt, rendering.md 1.5) and celadonite 0.07, 0.2, 0.11 -> 0.09, 0.13, 0.10 | 0.295 -> 0.284 / 0.373 / 0.315 -> 0.327 (+4 %) | not judged | rejected (distance, quartz-geode shares the parana look and its photos have tan and olive rinds) |
| 13b | celadonite only: 0.07, 0.2, 0.11 -> 0.09, 0.13, 0.10 (muted grey-green) | 0.295 -> 0.288 / 0.373 / 0.315 | parana 2.29 -> 2.57, paired | kept |
| 14 | moroccan host rock 0.55, 0.34, 0.25 -> 0.50, 0.30, 0.16 (orange-brown) | 0.288 / 0.373 -> 0.346 (-7 %) / 0.315 | morocco 3.00 -> 3.29, paired | kept |
| 15 | milky body also in the cut windows through colourless quartz (white sugary quartz on a break), strength 1.5 (a) and 0.5 (b) x crystalMilk | 0.288 -> 0.295 (a) / 0.291 (b); 0.346 -> 0.368 (a) / 0.361 (b, +4.3 %); 0.315 -> 0.294 (a) / 0.300 (b) | not judged | rejected (distance: parana and morocco worse beyond 2 %, quartz better) |
| 16 | parana sparkle knob 1.0 -> 1.8 (glint strength) | 0.288 -> 0.286 / 0.346 / 0.315 -> 0.315 (+0.2 %) | parana 3.00 -> 3.00, quartz 3.57 -> 3.57, paired | kept (distance better, judge equal) |
| 17 | Parana rind thinner: cavity 5.4 x 5.0 x 5.0 -> 5.6 x 5.2 x 5.2 cm, centre y 0.2 -> 0.1, floor -0.7 -> -0.8 (rind about 0.7 to 0.8 cm, 2.2 cm under the floor; enclosed for seeds 1 to 5) | 0.286 -> 0.265 (-7.6 %) / 0.346 / 0.315 | parana 2.71 -> 2.71, paired | kept (distance better, judge equal) |

Rejected changes are reverted; only kept changes are committed, one commit per cycle.

## Knobs moved and their bounds

Only render-side estimates (`docs/research/rendering.md` marks them "estimate") and cavity geometry moved. IORs, Fresnel and the simulation stayed fixed.

| knob | before | after | plausible bound used | basis |
|---|---|---|---|---|
| `amethystGain` (parana) | 6.5 | 12 | 4 to 20: a 1 cm late amethyst zone transmits 20 to 50 % green | rendering.md 1.2 table is an estimate "to tune against photos" |
| amethyst iron ramp | none | 9 to 21 ppm Fe | colour onset 10 to 20 ppm | RPC2013 via `presets/parana-amethyst.ts` |
| `crystalMilk` (new) | 0.3 fixed | 0.3, amethyst zones x 0.33 | 0.05 to 0.4 | estimate; colourless sugary quartz zone (presets.md section 1, step 3) |
| `sparkle` (parana) | 1.0 | 1.8 | 0.5 to 3 | glint density, rendering.md 3 (estimate) |
| point glints (new) | none | 1 spot per 2x2x2 cells, tilt 0.35, lobe 24 | spot about 1 to 3 px at hand-specimen views | estimate |
| agate band range | 20th to 92nd percentile of all timeline silica | 10th to 90th percentile of the silica the agate cells recorded | n/a (a mapping, not a value) | band palette mapping, rendering.md 1.3 |
| calcite surface | flat 0.88 white | transparent to the material below, honey tint 0.05, 0.12, 0.30 per cm | calcite clear to light yellow | presets.md section 1, step 5 |
| `celadonite` (parana) | 0.07, 0.2, 0.11 | 0.09, 0.13, 0.10 | green-grey skin | presets.md section 1 ("green-grey celadonite") |
| `host` (morocco) | 0.55, 0.34, 0.25 | 0.50, 0.30, 0.16 | orange-brown crust | ref-31 |
| Parana rind | about 2.6 cm | about 0.7 to 0.8 cm at the top and sides (2.2 cm under the flat floor) | 0.5 to 1.5 cm | real Parana geodes are sold with a thin basalt rind |
| quartz-geode rind | about 2.9 cm | about 0.8 to 0.9 cm | thin rind, geode weathers out of its host | presets.md section 5 |

## Final

Paired judgement of the renders after cycle 16 against the baseline renders (one judge session, sets anonymised as X and Y). Cycle 17 then lowered the Parana distance further at an equal judge score.

| preset | image distance baseline -> after 16 -> after 17 | judge baseline -> after 16 |
|---|---|---|
| parana-amethyst | 0.409 -> 0.286 -> 0.265 (-35 %) | 2.43 -> 2.57 |
| moroccan-agate | 0.366 -> 0.346 (-5 %) | 2.86 -> 2.86 |
| quartz-geode | 0.382 -> 0.315 (-17 %) | 2.86 -> 3.29 |
| all | | 2.71 -> 2.90 |

Best renders (local, gitignored): `hillclimb/runs/look/final/` (`parana-amethyst-halves.png`, `parana-amethyst-druse.png`, `parana-amethyst-face.png`, `moroccan-agate-face.png`, `moroccan-agate-saw.png`, `quartz-geode-face.png`) with `scores.json`; the baseline is `hillclimb/runs/look/c0b/`.

## What still separates the renders from the photos

The judge's "worst" line barely moved over 17 cycles: the druse reads as a mosaic of flat grey, white and violet polygons with grey blobs, stair steps and a few black holes. Most of that is not shading.

Render-side, still open:
- Cut-plane decisions are cell based (`gatherMat(...).mat == 5` at the plane), so crystal windows and the rim show stair steps. Cycle 11 (exact polyhedron windows) removed some but let polyhedra cover the chalcedony skin of the quartz geode.
- Black holes in the druse are not march exhaustion (cycle 12). Likely candidates: crystals smaller than the blurred distance field, or the -2.5 cell entry clamp in `crystalTest`; needs a debug pass.
- Broken faces are matte (roughness 0.35); the broken agate of ref-31 is glassy and conchoidal.
- The rind cut face is uniform brown noise; ref-01 shows a granular grey-brown rind with white spots.
- `quartz-geode` has no look of its own (`src/main.ts` maps it to `parana`): a grey basalt host improved the Parana distance by about 4 % but cost the quartz geode 4 % (cycle 13a). A `quartz` look entry plus one line in `lookFor` would separate them.

Needs simulation changes, not shading:
- **Calcite habit and amount.** Calcite fills the gaps between the amethyst points as cell surfaces and covers a large share of the visible Parana druse (the grey or dark blobs). Real Parana calcite is a few discrete rhombohedra or scalenohedra on top of the amethyst (ref-23, ref-01 right half).
- **Crystal size distribution.** About 800 Parana crystals of 2 to 5 cells, all similar, mostly seen as flat sections on the break; the photos show a dense carpet of small points with sharp terminations, larger toward the void, and a few big crystals among them.
- **Colour zoning in time.** The Parana iron track stays at 4 ppm until 45 % of the quartz stage, so much of the exposed quartz is colourless; ref-01 and ref-11 are violet nearly to the base.
- **Agate thickness and band geometry.** The Parana chalcedony rim is about 5 mm with eight even pulses; ref-01 shows 10 to 15 mm of broad blue-grey and white bands. Moroccan bands are thin, evenly spaced contours ("a topographic map"); they need irregular pulse periods and amplitudes and wall-following waviness from an irregular cavity (ref-12).
- **Open cavity.** The Moroccan cavity is nearly filled by a quartz mass and the quartz geode by crystals; ref-31 and ref-02 show an open hollow with a druse lining.
- **Chalcedony skin of the quartz geode** is about one cell and does not read as a band (ref-02, ref-16 show a few mm of banded chalcedony).

## Cycle 18: render fixes (black holes, polygon soup, cut windows, growing-view moire, quartz look)

Harness unchanged (`look.mjs`, seed 1), run on the same photos. Baseline = cycle 17 (reproduced: 0.2645 / 0.3464 / 0.3153). No vision judge ran this cycle; the renders were compared by eye, before and after, with the rule on image distance only (no preset worse than 2 %).

Causes found (debug passes that colour the pixel by how the ray ended, by key shadow and by occlusion):
- **Black holes.** Not march exhaustion (cycle 12 was right) and not crystals smaller than the blur. The march reached the blurred distance field surface next to quartz cells, found no polyhedron on the ray and stepped on 0.45 cell at a time into the solid until no quartz cell was within one cell, then returned a wall hit deep inside the solid (occlusion at its floor, no key light: black). That happened for any surface touching quartz cells, calcite and agate walls included. Now: a contact gets a second test against the polyhedra grown by 0.9 cell (a crystal owns the cells whose centres are inside its polyhedron, so they stay inside the grown shape), and a contact on any other solid is a wall hit at the contact point. The cavity wall material is also taken from the nearest solid (not the majority of a window that included void, which fell through to the brown host colour in every gap).
- **Why the druse read as flat and murky.** The key light is 66 degrees off the viewing axis, so the opening's rim put the whole floor of a half-cavity in shadow (key shadow was 0 on nearly every crystal; they were lit by ambient and fill only). Inside the cavity the diffuse key and its shadow now swing 40 % toward the camera. Moving the key globally cost moroccan-agate 11 % (a1 below), so it is cavity only. The key shadow cone went from 7 to 2.4 (the softbox radius in `envW` is 24 degrees).
- **Stair steps on the cut plane.** A crystal now claims a point from its exact polyhedron (deepest gauge, as in the simulation), only when the 8 cells around it are quartz or void, so the chalcedony skin of the quartz geode stays a cut face. A saw plane also looks ahead to the plane crossing, so tips outside the voxel surface get an exact window.
- **Issue 23 (moire and speckle, x-ray, growing).** The water surface test read the water flag of solid cells (the flag of the nearest void cell) and a long step through the removed half of the cut landed inside the wall: a fake water surface at the wall, shaded with the terraced normal of the 0/1 flag. Only void samples count as water now (`?preset=quartz-geode&run=0`, `advance(0.08)`, x-ray plane: terraced rings before, smooth bowl after).
- **Facets.** A thin bright rim outlines each facet (gap between the two highest face gauges, width from the pixel footprint) and the rhombohedral terminations get a wider softbox lobe. Edge colour (0.8, 0.7, 1.0), strength 0.55.

Steps (image distance parana / morocco / quartz):

| step | change | distance | note |
|---|---|---|---|
| base | cycle 17 | 0.2645 / 0.3464 / 0.3153 | |
| a1 | contact fix, shadow cone 2.4, key 0.45 right, 0.7 up, 1.2 toward camera everywhere | 0.2805 / 0.3837 / 0.2984 | morocco +11 %: key change only in the cavity |
| m1 | key back, cone 2.4 | morocco 0.3475, quartz 0.3246 | |
| a2 | cavity key 0.6 toward the camera | 0.2781 / 0.3470 / 0.3093 | |
| a3 | cavity wall material from solids only | 0.2751 / 0.3470 / 0.3020 | black holes gone |
| a4 | facet rims, termination glints, exact windows, water fix | 0.2765 / 0.3486 / 0.3054 | |
| a5 | cavity key 0.4, rim 0.55 lavender | 0.2711 / 0.3488 / 0.3126 | parana +2.5 %: the grey host (cycle 13a) is next |
| a6 | parana host 0.2, 0.135, 0.09 -> 0.12, 0.105, 0.09 (grey basalt), quartz look with the same grey host | 0.2675 / 0.3486 / 0.3245 | quartz +2.9 % |
| final | quartz look keeps the warm host (0.2, 0.135, 0.09), amethyst gain 6 | **0.2675 / 0.3486 / 0.3130** | parana +1.1 %, morocco +0.6 %, quartz -0.7 % against the base |

The parana gain from the grey basalt host that cycle 13a found (-4 %) is back; the quartz geode has its own look now, so it no longer pays for it. Renders (local, gitignored): `hillclimb/runs/look/base/` (before), `hillclimb/runs/look/a6/` (parana and morocco after), `hillclimb/runs/look/q1/` (quartz after).

Still open: the druse is a dense carpet of similar points seen on the cut plane (simulation: crystal size distribution, colour zoning, calcite habit, see above); the grey and dark gaps between points show the nearest solid, not light bounced or transmitted by the neighbouring points; deep colour cores need per-sector (r and z) zoning from the simulation; crack planes still decide crystal windows per cell; the scene shader takes minutes to compile after every edit (every call site is inlined), which made each iteration here slow.

## Cycle 19: exact calcite crystals

The simulation grows calcite as separate crystals (kind 1 rhombohedron e{10-14}, kind 2 scalenohedron v{21-34}, material 6). The renderer now treats material 6 like quartz: `crystalTest`, the 0.9 cell contact test, saw plane windows, `crystalTransmit` and the facet rims switch the polyhedron by the crystal's kind (`crystalRayN`, `crystalFaceNormal` and the other kind-switched WGSL of `crystalShape.ts`), so no call site of a heavy function was added. Calcite optics are in `look.ts` (`calciteIor` 1.60, `calciteSigma`, `calciteMilk`, documented bounds, estimates); see `docs/renderer.md`.

Harness unchanged (`look.mjs`, seed 1, the same photos). The baseline is the branch head before this cycle, measured again because the simulation changed since cycle 18 (0.2675 / 0.3486 / 0.3130 then).

| step | change | distance parana / morocco / quartz | note |
|---|---|---|---|
| base | head before cycle 19 | 0.2995 / 0.3731 / 0.3071 | calcite as grey cell blobs |
| c19a | exact calcite, milk 0.18 | 0.2966 / 0.3731 / 0.3071 | crystals sharp but read grey |
| c19b | honey scatter tint, milk 0.4 | **0.2965 / 0.3731 / 0.3071** | parana -1.0 %, morocco and quartz unchanged |

No preset got worse. Moroccan and quartz presets grow no calcite, so their scores are identical. The parana druse view improved from 0.436 to 0.418 on ref-23. Renders (local, gitignored): `hillclimb/runs/look/c19base/` (before), `hillclimb/runs/look/c19b/` (after); the druse view is `parana-amethyst-druse.png`.

Still open: some calcite cells at the druse floor are still grey cell surfaces (polyhedron smaller than the blur); calcite is still more grey-beige than the honey of ref-23 where it sits next to amethyst (the transmitted view shows the dark neighbours); no birefringent ghost.

## Cycle 20 onward: re-tune after the model upgrade

Harness unchanged (`look.mjs`, seed 1). Render-side knobs in `src/render/look.ts` only, inside their documented bounds; `src/sim` untouched. Baseline measured before the first edit: 0.2965 / 0.3731 / 0.3071 (same as cycle 19b). Rule: the target preset improves and no other preset gets worse by more than 2 %. Each step was also looked at by eye against the photos. The judge for this cycle was one reviewer looking at the renders and photos side by side (paired, before vs after, order not known from the file names); it scored by comparison, not with the numeric rubric.

| step | change | distance parana / morocco / quartz | result |
|---|---|---|---|
| base | head | 0.2965 / 0.3731 / 0.3071 | |
| a1 | parana calcite whiter: sigma 0.01, 0.03, 0.1, milk 0.6 | 0.2984 (+0.6 %) | rejected (distance; it did look closer to the white calcite of ref-23, so worth revisiting if the metric changes) |
| a2 | parana saturation 1.25 / 1.0 | 0.3005 / 0.2969 | rejected (distance) |
| a3 | parana amethyst gain 16 / 9 | 0.2989 / 0.2916 | 9 better |
| a4 | parana crystal milk 0.15 | 0.2887 | better |
| a5 | gain 9 + milk 0.15 / gain 7 + milk 0.08 / gain 7 + milk 0.15 | 0.2847 / 0.2787 / 0.2789 | milk 0.08 made near-black cores (less like ref-01), so gain 7 + milk 0.15 |
| **20a** | parana gain 12 -> 7, crystal milk 0.3 -> 0.15 | **0.2789 (-5.9 %)** / 0.3731 / 0.3071 | kept |
| m1 | morocco agate depth 1.0 | 0.3741 | rejected |
| m2 | morocco silica clear / milky thresholds | no change | the thresholds are replaced by the born-time histogram since cycle 4, so the knobs do nothing |
| m3 | morocco sparkle 3.0 | no change | cut face has no facets |
| m4 | morocco saturation 1.35 / 0.95 / 1.18 | 0.4024 / 0.3983 / 0.3839 | rejected, 1.12 is a sharp optimum |
| m5 | morocco band clear 0.5, 0.55, 0.68; band milky 0.8, 0.78, 0.74 | 0.3740 / 0.3726 | no gain |
| m6 | morocco exposure 0.8 / 1.2 / 1.3 / 1.5 / 2.0 | 0.3757 / 0.3718 / 0.3713 / 0.3685 / 0.3596 | rejected: the score follows the brightness of the large rind; at 2.0 the bands wash out to pastel and the picture is further from ref-31 and ref-12 |
| m7 | morocco exterior and host brighter | 0.3838 | rejected |
| q1 | quartz crystal milk 0.4 / exposure 1.3 / sparkle 3.0 | 0.3038 / 0.3083 / 0.3078 | milk kept |
| q2 | quartz milk 0.4 + saturation 0.95 | 0.2967 | superseded |
| **20b** | quartz milk 0.3 -> 0.4, host 0.2, 0.135, 0.09 -> 0.18, 0.15, 0.09 (olive-tan) | 0.2789 / 0.3731 / **0.2496 (-18.7 %)** | kept: the rind now has the olive-tan of ref-16 instead of brown; crystals whiter |
| q3 | quartz host 0.16, 0.15, 0.08; saturation 0.95 | 0.2491 / 0.2511 | no real change |
| **20c** | parana sparkle 1.8 -> 3.0, morocco agate depth 0.5 -> 0.25 cm | 0.2757 (-1.1 %) / 0.3711 (-0.5 %) / 0.2496 | kept (small; renders look the same for parana, morocco bands a little darker and crisper) |

Final: 0.2757 / 0.3711 / 0.2496 against the baseline 0.2965 (-7.0 %) / 0.3731 (-0.5 %) / 0.3071 (-18.7 %). Renders (local, gitignored): before `hillclimb/runs/look/c20base/`, after `hillclimb/runs/look/c20final/`.

Paired judge verdicts (before vs after, per preset): parana-amethyst after slightly better (crystals a little more translucent, but darker cores; close to a tie); moroccan-agate after slightly better (agate bands a little darker, more contrast); quartz-geode after clearly better (olive-tan rind like ref-16, whiter crystals).

Knobs moved: parana `amethystGain` 12 -> 7 (bound 4 to 20), `crystalMilk` 0.3 -> 0.15 (0.05 to 0.4), `sparkle` 1.8 -> 3.0 (0.5 to 3); quartz `crystalMilk` 0.3 -> 0.4, `host` olive-tan; morocco `agateDepthCm` 0.5 -> 0.25.

Findings:
- The blotchy lavender patches on the druse floor are not a shading term. They are unclaimed or small quartz cells drawn as flat cell surfaces, coloured by the timeline iron ramp (9 to 21 ppm) at their `born` time, so a cell at the edge of the ramp is half violet. Fixing it needs per-crystal zoning or larger floor crystals from the simulation.
- The dark violet of ref-01 and ref-11 is not reachable by gain: a higher gain gave blacker cores and a worse score. The reference crystals are bright violet with sparkle; ours are dark with large flat facets.
- Moroccan: the cavity is nearly filled and the bands are even, thin contours, so no look knob helps; the look knobs left (saturation, exposure) trade the rind against the bands.
- Parana calcite still reads tan against the white calcite of ref-23; the white variant (a1) looks closer but scores 0.6 % worse.
- Needs sim work: the Moroccan open cavity, irregular band geometry and band thickness (ref-12, ref-31), crystal size distribution with a dense carpet of small points (ref-23), violet zoning to the base.

## Issue 28: per-crystal colour and the Moroccan cavity

Harness unchanged (`look.mjs`, seed 1). Baseline `hillclimb/runs/look/szbase/` (the head). After: `hillclimb/runs/look/szfinal/` (local, gitignored).

| preset | before | after | change |
|---|---|---|---|
| parana-amethyst | 0.2757 | 0.2799 | +1.5 % |
| moroccan-agate | 0.3711 | 0.3500 | -5.7 % |
| quartz-geode | 0.2496 | 0.2493 | -0.1 % |

Steps for Parana: iron record with tip and sector factors, front only at the tip grading by along-c position 0.3192; by depth below the surface and a sector factor 0.2817; plus a stronger cell-surface tint 0.2799. Per-crystal colour removed the Fe-ramp gradient on the cell surfaces, but the render still shows grey-lilac flat patches at the floor: the cell-surface shading mixes 60 % white into the crystal colour, and the sim has no unclaimed cells, so the cause is the shading, not the colour source. The Moroccan section is open with irregular wall-following ribbons (ref-31, ref-12) and the saw view improved (0.475 to 0.444). `silicaClear` and `silicaMilky` were removed (cycle 20 m2: no effect, the born-time histogram sets the range).

## Cycles match (issue 29)

Goal: the web frame of the exported geode closer to the Cycles ground truth (`docs/blender-reference.md`), without losing the match to the reference photos. Harness: `node scripts/cycles-check.mjs --tag <t>` renders the web frame from the exported state (`?import=`, the look stored in the export; see `docs/renderer.md`) and scores it with `compare.mjs` against the Cycles frame presented the web way (`hillclimb/runs/blender/<preset>-webtm.png`); `node hillclimb/look.mjs --tag <t>` scores the photos (seed 1, as above). Renders are local (`hillclimb/runs/cycles/<tag>/`, `hillclimb/runs/look/<tag>/`, gitignored).

Baseline: the exports were made before issue 28, so their crystals word 14 held the old driving force and the first import rendered grey crystals (Cycles distance 0.154 / 0.131). The importer now rebuilds the iron record from the timeline; the baseline is then web vs Cycles 0.1251 parana / 0.1307 morocco (the reference document had 0.114 / 0.120 with the shader of that day), and web vs the stored export frame 0.013 / 0.029 (the rest is the shader and look changes since the export, for example `crystalMilk` did not exist). Photos: 0.2799 / 0.3500 / 0.2493 (parana / morocco / quartz), as after issue 28. Frame time (gpu median, 1280 x 720 halves): 10.7 ms parana, 7.5 ms morocco.

Distances, lower is closer. "Cycles" is web vs Cycles for parana / morocco, "photos" is parana / morocco / quartz, both measured with that step added to the kept steps before it.

| step | change | Cycles | photos | verdict |
|---|---|---|---|---|
| base | head after issue 28, state imported | 0.1251 / 0.1307 | 0.2799 / 0.3500 / 0.2493 | |
| 1 | haze of cut windows from the knob, floors on shadow and occlusion dropped, `openToCut` and `visFar`, wall radiance behind a crystal 0.15 (0.3 base face) | 0.1220 / 0.1229 | 0.2806 / 0.3534 / 0.2529 | kept (photos +0.3, +1.0, +1.4 %) |
| 1 var | as 1 with `crystalMilk` 0.05 (parana and morocco) | 0.1254 / 0.1256 | 0.2803 / 0.3374 / 0.2529 | rejected: Cycles worse for parana (the colour term wants the violet, not darkness) |
| 1 var | as 1 with wall radiance 0.04 / 0.08 | 0.1279 / 0.1231 | 0.3114 / 0.3346 / 0.2556 | rejected (parana photos +11 %) |
| 5 | cavity wall chooses among minerals 2 to 6, host only when absent | 0.1222 / 0.1229 | 0.2811 / 0.3533 / 0.2530 | rejected: no effect; the brown patches are not host rock (see below) |
| 2 | key 4.4, fill 1.6, rim 1.0 | **0.0996 / 0.1003** | **0.2747** / 0.3568 / 0.2528 | kept (photos -1.9, +1.9, +1.4 % against the base) |
| 2 var | fill 2.2 as in the issue | 0.0960 / 0.1073 | 0.2733 / 0.3623 / 0.2577 | rejected: morocco photos +3.5 %, quartz +3.4 % |
| 2 var | fill 1.1 (key and rim only) | 0.1116 / 0.1068 | 0.2759 / 0.3491 / 0.2508 | rejected: less Cycles gain than 1.6 |
| 2 var | morocco and quartz rind albedo x 0.85 / 0.88, or exposure 0.88 / 0.92 | | morocco 0.3640, 0.3651 | rejected: the photo score does not follow the rind |
| 3 | `sparkle` 3.0 / 1.4 / 1.8 to 1.5 / 0.7 / 1.0 | (0.0995 / 0.1002 with 0.7) | 0.2795 / 0.3569 / 0.2519 | rejected: photos +1.7 % parana |
| 3 var | facet edge rim 0.55 to 0.25 | 0.0991 / 0.1001 | 0.2800 / 0.3560 / 0.2501 | rejected: parana photos +1.9 % |
| 4 | two-flux layering in `shadeCutFace` | 0.0974 / 0.0939 | 0.2812 / 0.3601 / 0.2525 | kept (parana photos +2.4 % against step 2, +0.5 % against the base; morocco +0.9 %) |
| 4 var | with the diffusion length floor in `gBornBlur` (cap 2 mm) | 0.0992 / 0.0870 | 0.2808 / 0.3770 / 0.2526 | rejected: morocco photos +4.7 % |
| 4 var | blur cap 4 mm, full length | 0.0995 / 0.0946 | 0.2803 / 0.3722 / 0.2524 | rejected |
| 4 var | `agateDepthCm` 1.0 (also 0.6 for photos) | 0.0995 / 0.0896 | morocco 0.3705, 0.3730 | rejected: no gain |
| 6 | one trace at the mean index in `crystalTransmit` | 0.0974 / 0.0937 | 0.2820 / 0.3600 / 0.2518 | kept (images unchanged; see frame time) |

Final: Cycles 0.0974 / 0.0937 against 0.1251 / 0.1307 (-22 % / -28 %); photos 0.2820 / 0.3600 / 0.2518 against 0.2799 / 0.3500 / 0.2493 (+0.8 % / +2.9 % / +1.0 %). Morocco's photo distance is 0.9 point over the 2 % tolerance (steps 1 and 2 cost 1.0 and 1.9 %); the cause is the stronger diffuse light on the rind and bands, and the rind and exposure knobs did not buy it back. Region statistics (parana, `L*`): host rock 33.9 -> 38.1 (Cycles 41.9), cavity 47.0 -> 41.9 (Cycles 20.2); cavity pixels darker than 30/255 2.0 -> 3.0 % (Cycles 23 %); brighter than 200/255 3.4 -> 2.3 % (Cycles 0.4 %).

Frame time (gpu median over 20 frames, 1280 x 720, shared GPU, noise about 1.5 ms): parana 10.7 -> 9.6 to 10.4 ms, morocco 7.5 -> 5.8 to 7.8 ms after step 6. The single trace is not a measurable gain in this view because the crystals of a halves frame are mostly cut windows and the transmit is a small part of it; it matters more in views full of 3D crystals. Cold shader compile after the changes was 35 s here (the driver cache was warm for the unchanged parts), the two-flux march added no call site of a heavy function.

Findings:
- The issue's description of step 1 was out of date in one place: the milky term already is a look knob (`crystalMilk`), the large 0.3 and floors were in the cut windows (`shadeCutFace`, 0.12 constant) and in `crystalTransmit`. Almost all of the bright cavity of the halves view is cut windows through crystals and the wall light behind them, not the facets of free standing crystals.
- Cavity brightness is not what the distance rewards: with a cavity at `L*` 32 (as dark as the Cycles one gets) the Cycles distance went up, because the Cycles druse is violet (C* 17, hue 320) where the web crystals are grey-tan (C* 12, hue 354). The remaining gap is colour, not light: the web crystal cut windows and facets are colourless where Cycles integrates the iron zoning along the path (the record gives one front and one mean value per crystal).
- The brown patches of the cavity are not host rock. Excluding the host from the wall choice changed nothing. They look like smoky-quartz colour (aluminium times dose in `quartzSigmaFe`, honey-brown) and calcite seen through; Cycles has the same absorption formula but white calcite. Not resolved here.
- `openToCut` is about 1 almost everywhere in this view: the half cavity faces the opening, so every point sees it. It matters for views from the side or a deep, narrow cavity.
- The bright pixel share in the cavity (2.3 % against 0.4 %) is not the glint term: halving `sparkle` moved it from 2.7 to 2.6 %. It is the facet reflections of the key box and the window body.
- The Cycles red zone of the morocco geode is a solid, saturated orange; the web shows thin red lines with pale bands between them, with or without two-flux layering. Making the light mix across bands (the diffusion length floor) closes part of the Cycles gap (morocco 0.1003 -> 0.0870) but the photos (thin crisp bands) say no.

### Cavity colour (issue 29, second part)

Question: with the same geometry the parana cavity is violet in Cycles (C* 17, hue 320, L* 20) and grey-tan in the web (C* 12, hue 354, L* 42). Region statistics below use one mask for both frames (the halves cavity, both halves, 65,000 pixels; `L*C*h` of the mean Lab), the Cycles frame in its web presentation.

Debug renders of single terms (a bit mask on every term of `shadeCrystal`, `shadeCutFace` and `shadeCavityWall`, and a class colour per shading function; local only, not committed) gave the cavity composition of the web frame: cut windows through crystals 39.6 % of the pixels, free quartz facets 21.9 %, calcite crystals 27.8 %, brown patches 6.6 %, quartz and calcite cell walls 4 %. Per class, base web against Cycles:

| class | share | web L* C* h | Cycles L* C* h |
|---|---|---|---|
| cut windows (quartz) | 39.6 % | 45.1 12.7 336 | 19.1 22.4 317 |
| quartz facets | 21.9 % | 27.2 14.6 325 | 9.3 15.7 315 |
| calcite crystals | 27.8 % | 46.3 8.6 39 | 21.9 11.6 324 |
| brown patches | 6.6 % | 41.6 17.3 50 | 21.1 20.8 319 |

Ranked causes (effect on the Cycles distance, parana, and on the cavity mean; each measured by switching the cause on its own or by removing it from the state before it):

1. **The iron threshold exists only in the web.** `amethystFe` ramps the iron in between about 9 and 21 ppm (issue 28); `build_geode.py` uses `fe * dose * gain` with no ramp, so the reference documents "the same formula" but is not. The mean parana crystal holds 5 ppm Fe (`crystalStats`), so most crystals are colourless in the web and violet in Cycles. Removing the ramp alone: distance 0.0891 to 0.0800, cavity C* 12.3 to 15.5, hue 337 to 331. The photos do not mind for parana (0.2608 to 0.2599 or 0.2612) but the colourless quartz geode does (0.2518 to 0.3029 without the ramp), so the ramp became a look knob (`amethystFeLo`, `amethystFeHi`).
2. **The milky body is tinted by 0.45 cm of crystal, Cycles integrates the absorption along paths of several cm through many crystals.** The scatter out of crystal windows and facets (`crystalMilk`) was tinted with `exp(-sigma * 0.45)`; it scatters out of the whole crystal mass (the crystals are 0.5 to 1 cm). With 2.45 cm: windows C* 12.7 to 22, hue 336 to 322, distance 0.0973 to 0.0891, parana photos 0.2796 to 0.2608 (-6.7 %). 1.45 and 4.45 cm gave 0.0904 and 0.0888 (plateau).
3. **Honey scatter of the calcite crystals.** `calciteMilk` 0.4 with the honey tint made the 28 % of calcite pixels tan (hue 40 to 60); alone it moves the mean hue as far as anything else. 0.2 and 0.1: distance 0.0817 to 0.0801 and 0.0782, photos +0.8 % and +1.3 %. Whitening the calcite (calciteSigma 0.01/0.03/0.09 or zero) turns its hue to Cycles' but the distance rises to 0.0794 and 0.0815 (kept the honey; the calcite crystals are still olive-tan in the web and pale grey in Cycles).
4. **Brown patches: cut plane gaps shaded as host rock.** The class colour render showed them as `shadeCutFace` pixels whose smoothed material is void (fluid or gas), reached because the march stops at the blurred distance field between crystal windows, and the `else` branch of `shadeCutFace` ("host rock or anything else") painted them with the host colour. Not `shadeCavityWall` (the earlier guess, step 5 above, so changing its choice did nothing). Fix: such a pixel is a window of the neighbouring crystal (the crystal id the gather found), a dark void without one. Distance 0.0974 to 0.0973 only, but hue 350 to 344 and the photos -0.9 %; Cycles has quartz overlapping there.
5. **Not causes** (measured, base state): path through the crystal (an extra tint on the light that leaves towards a blocked ray, 1.5 cm: 0.0974 to 0.0959; on the unblocked light: no change), the white additive terms (removing one at a time: facet reflection 0.0965, rim 0.0952, glints and specular of the window 0.0974, wall diffuse 0.0996, window body 0.0924, milk of the facets 0.0958; each lowers L* and none raises C* by more than 0.1, so they do not wash the chroma out of the violet; the transmitted light is what is too pale), tone mapping (both frames go through the same presentation, `-webtm`).

Steps, each added to the kept ones before it:

| step | change | Cycles parana / morocco | photos parana / morocco / quartz | verdict |
|---|---|---|---|---|
| base | head | 0.0974 / 0.0937 | 0.2820 / 0.3600 / 0.2518 | |
| 7 | cut plane gaps show the neighbouring crystal | 0.0973 / 0.0944 | 0.2796 / 0.3610 / 0.2515 | kept (hue towards Cycles, photos -0.9 %; morocco Cycles +0.7 %, noise level) |
| 8 | milky body tinted by 2.45 cm | 0.0891 / 0.0940 | 0.2608 / 0.3609 / 0.2499 | kept (photos -6.7 %) |
| 9 | parana ramp 0 to 10 ppm | 0.0817 / 0.0940 | 0.2599 / 0.3609 / 0.2499 | kept |
| 10 | parana `calciteMilk` 0.1 | **0.0782** / 0.0940 | 0.2634 / 0.3609 / 0.2499 | kept (parana photos +1.3 % against step 9, -6.6 % against the base) |
| 9 var | ramp 0.03 to 0.1 / 0 to 0.0001 | 0.0840 / 0.0800 | 0.2598 / 0.2612 | rejected / taken 0 to 0.08 as the middle |
| 10 var | `crystalMilk` 0.08 / 0.25 | 0.0800 / 0.0797 | | rejected (chroma falls or L* rises) |

Result (parana halves, cavity mean L* / C* / hue / pixels darker than 30/255):

| | base | now | Cycles |
|---|---|---|---|
| web | 40.7 / 10.4 / 350 / 7.5 % | 30.4 / 15.7 / 328 / 23.3 % | 17.5 / 17.4 / 318 / 52 % |

Cycles distance 0.0974 to 0.0782 (-20 %) for parana, 0.0937 to 0.0940 for morocco (unchanged: the steps act on the parana look and on violet quartz windows, the Moroccan cavity is nearly colourless); photos 0.2820 to 0.2634 (-6.6 %), 0.3600 to 0.3609 (+0.3 %), 0.2518 to 0.2499 (-0.8 %). Frame time unchanged (gpu median 10.6 ms parana, 5.8 to 7.7 ms morocco; no call site added, cold compile 37 s). Still open: the cavity is too light (L* 30 against 17 to 20; windows 32 against 19, facets 23 against 9, the light in the web cavity is a diffuse key and fill, Cycles gets only what reaches it through the crystal mass), the calcite crystals are olive-tan against pale grey, and the Moroccan red zone (not touched here). The reference builder should get the same iron ramp as the web (or the web the builder's formula) before the next Cycles comparison; until then the colour term of the parana comparison measures that difference as well.

## Cycles baseline v2 (2026-12-06, current model)

Fresh export of today's simulation (secondary nucleation, calcite crystals, iron record, open Moroccan cavity) and a fresh Cycles render with the builder's amethyst iron ramp, 1280x720, 128 samples, `--dispersion none`, CPU. The first exports and frames are kept locally in `hillclimb/runs/export-v1` and `blender-v1`.

| preset | web vs Cycles (cycles-check.mjs) |
|---|---|
| parana-amethyst | 0.162 (lum 0.17, color 0.12, radial 0.19, band 0.20, sparkle 0.31, texture 0.16) |
| moroccan-agate | 0.078 |

Parana is further from Cycles than on the v1 export (0.078 there). Seen on the frames: the Cycles cavity is dark violet with pale grey calcite, the web cavity is lighter and its calcite is olive-tan; the web chalcedony rim is a bright smooth white band, the Cycles rim is grey and grainy. Part of the sparkle and texture terms is Cycles noise (no denoiser in this Blender package). These numbers are the baseline for the next Cycles match round, not comparable with the v1 table above.

## Cycles match 3 (2026-12-06)

Start: baseline v2 above (web vs Cycles 0.1622 parana, 0.0778 morocco; photos 0.2649 / 0.3609 / 0.2499 measured again before editing, 1280x720 frames, same export and Cycles frames). Region numbers use one mask for both frames (circles around the cavity centre of the left half, `L*`, `C*`, hue of the mean Lab).

### Causes

1. **The Cycles cavity is dark because of its rim, not its centre.** Cavity core (radius 0 to 100 px) L* 12 against 28 in the web; the ring of cut windows along the cavity wall (radius 112 to 140 px) L* 12, C* 27, hue 311 in Cycles against L* 39, C* 18, hue 324 in the web (the pale grey-pink blocks of the ring are cut windows, `shadeCutFace`; `shadeCavityWall` is only the small green gaps between crystals, checked with a class colour). In the ring the web adds a diffuse milky body (about 10 L*) and the transmitted wall light (about 10 L*). The diffuse key and fill do not matter: halving `lit.E` in the whole cavity moved the cavity L* from 30.5 to 30.0 (so the earlier guess in the task, the diffuse key and fill, is not the cause). Terms that do light the core (removed one at a time, cavity L*): facet reflection of the studio 30.5 to 23.6 (and Cycles distance 0.162 to 0.129, but the photos pay 9 %: they want the reflections), facet edge rim to 25.1, milky body of facets to 27.7, transmit through the facets to 25.4.
2. **Calcite hue: the honey `calciteSigma`.** On the calcite pixels (mask from a class colour render, 16,000 px) the mean hue is 17 with the honey absorption (0.03 / 0.09 / 0.28 per cm, a camera ray inside a rhombohedron makes up to three segments), 354 with a third of it and 343 with none, which is the hue of the pale Cycles calcite blobs (343). The Cycles builder (`build_geode.py`, `cal_alb`) makes calcite a white scattering volume with albedo 0.94 and no honey absorption, and the look stored in the export is not read for it; so the olive tan is a difference between the models, and with the look of the export fixed the Cycles distance does not see it (a copy of the export with a third and with zero absorption: 0.1545 to 0.1549). The photos prefer the honey (parana +0.6 % when a third). Left as it is; the fix is in the builder (use `calciteSigma`) and needs a re-render. The luminance gap stays too (calcite pixels L* 40 against 53 for the pale blobs): Cycles calcite is a diffuse white blob, the web calcite a transparent crystal.
3. **Chalcedony rim.** The inner white band of the cut face has L* 64 (peak of the radial profile) against 55 in Cycles, which is 1.6 times the luminance; the outer bands and the host rock agree (36 against 38 at radius 184, host darker in the web). The two-flux layering reaches the band colour, Cycles loses part of it to the layers below and beside it. A gain on the agate radiance (look knob `agateGain`) closes it; the photos of the Moroccan geode like it, the parana photos pay a little. The grain of the Cycles rim (black specks of light that went into the celadonite) is not reproduced.
4. **Sparkle is not Cycles grain.** Bright pixels well above their 5x5 neighbourhood (the term of `imageFeatures.js`): Cycles 482 in the whole frame and 8 in the cavity, web 1888 and 971. The cavity of Cycles has almost no bright points; the web has them from the studio reflections and the glints (sparkle 0 still leaves 292 in the cavity). Removing the Cycles noise does not change the sparkle term of parana (0.31 raw and 0.31 despeckled).

### Cycles side denoise

`scripts/cycles-check.mjs --denoise R [--denoise-threshold T]` scores a filtered copy of the Cycles frame as well (Cycles side only, the raw score stays the headline). Both were tried on the baseline frames:

| filter on the Cycles frame | parana | morocco |
|---|---|---|
| none | 0.1622 | 0.0778 |
| median 3x3 | 0.1838 | 0.0846 |
| median 5x5 | 0.2062 | 0.1029 |
| despeckle 3x3, threshold 24/255 | 0.1603 | 0.0751 |
| despeckle 3x3, threshold 60/255 | 0.1633 | 0.0776 |

A median removes the grain but also the thin bands (band term 0.20 to 0.29 for parana, 0.01 to 0.10 for morocco), so it makes the distance worse; despeckling only the pixels that are brighter than their median (fireflies) changes the score by 1 to 3 %. The Cycles noise is therefore not what inflates the score; no denoiser is applied by default.

### Steps

Each is added to the kept steps before it; Cycles is parana / morocco from `cycles-check`, photos parana / morocco / quartz from `look.mjs`.

| step | change | Cycles | photos | verdict |
|---|---|---|---|---|
| base | head | 0.1622 / 0.0778 | 0.2649 / 0.3609 / 0.2499 | |
| a | cavity diffuse light x 0.5 (key, fill, rim in the cavity) | 0.1600 / 0.0769 | 0.2671 / 0.3614 / 0.2495 | rejected: no effect on the cavity, as in cause 1 |
| b | floor of the facet reflection visibility 0.35 to 0.15 / 0 | 0.1515 / 0.0776, 0.1397 / 0.0763 | 0.2740, 0.2900 (+3.4 %, +9.5 %) | rejected: the photos want the reflections |
| b2 | floor 0 for the studio reflection only, glints keep 0.35 | 0.1545 / 0.0757 | 0.2684 / 0.3601 / 0.2505 | rejected: -4.7 % Cycles for +1.3 % photos, then +3.7 % in the sum with the kept steps |
| c | cut window: extra tint `WINDOW_BACK_CM` 0 to 3 (and neighbour wall light 0.15 to 0.04, base face wall light 0.3 to 0.1, window body tinted by 4.5 cm: no better) | 0.1398 / 0.0757 (with b2) | 0.2718 / 0.3600 / 0.2498 | kept at 2 cm |
| c var | windows scaled by 0.5 / 0.3 (darker, not more violet) | 0.1572, 0.1565 | | rejected: lum and colour terms get worse, only radial and band improve |
| c var | `crystalMilk` 0.08 / 0.04 | 0.1648 / 0.0788, 0.1684 / 0.0858 | | rejected |
| d | `agateGain` 0.75 / 0.6 (parana and morocco) | 0.1286 / 0.0726, 0.1236 / 0.0751 | 0.2744 / 0.3549 / 0.2497, 0.2771 / 0.3482 / 0.2502 | kept as a knob: parana 0.8, morocco 0.7, quartz 1 |
| e | `sparkle` 3.0 to 2.0 (1.5 and 0 for Cycles only) | 0.1505, 0.1478, 0.1310 | 0.2725 (parana) | rejected: photos +1.5 %; the knob is the trade between the two references |
| f | calcite absorption a third / zero (copy of the export) | 0.1549 / 0.1545 | parana +0.6 % | rejected (see cause 2) |
| final | c (2 cm) and d (0.8 / 0.7 / 1) without b | **0.1391 / 0.0742** | 0.2707 / 0.3538 / 0.2494 | |

Final: Cycles 0.1391 / 0.0742 against 0.1622 / 0.0778 (-14 % / -5 %); photos +2.2 % parana, -2.0 % morocco, -0.2 % quartz. The parana photo cost is above the 2 % line and inside the 3 % one: Cycles gets 14 % closer (despeckled 0.1374 / 0.0713 against 0.1603 / 0.0751 on the base), and the photo terms that move are the cavity and rim luminance of the halves views. With the studio reflection floor (b2) the Cycles distance would be 0.1315 / 0.0725 but the parana photos 3.7 % worse, which I did not accept. Frame time (gpu median, shared GPU, noise about 1.5 ms): parana 14.2 ms, morocco 8.8 to 10 ms, the same as the base (14.2 / 10.0 ms); no call site added.

Open: the pale grey-pink cut windows along the cavity wall remain (ring L* 34 against 12 in Cycles; about 12 L* of the 27 are the diffuse milky body and the wall light behind the crystal); the Cycles ring is smooth dark violet fuzz, probably the long absorption path through the united glass and the base. Calcite colour and luminance need the builder to use `calciteSigma` (cause 2). The sparkle term (0.31 parana) is the trade with the photos.

## Thunderegg look (issue 38)

New look `thunderegg` (red-brown host, blue-grey and white bands) and the views `face` (against ref-26) and `saw` (against ref-30, left half) in `hillclimb/look.mjs`. Seed 1, `node hillclimb/look.mjs --preset thunderegg --tag th4`, image distance (lower is better):

| step | face / ref-26 | saw / ref-30 | note |
|---|---|---|---|
| first look, 6 cm cavity, bands 260 yr | 0.273 | 0.445 | star reads, agate flat grey, host too orange |
| bands 2000 yr, pulse low 0.1, darker host `[0.3, 0.1, 0.06]`, `bandClear` `[0.26, 0.33, 0.5]` | 0.275 | 0.453 | bands follow the star walls; the score does not move (the black background and the photo's hand dominate the features) |

What reads as a thunderegg: the star outline in a red-brown host, banded blue-grey and white agate following the star walls, a drusy centre. What does not: the star points are narrow where ref-26 has wide angular wedges; the horizontal bands of ref-30 show only as faint contour lines in the bottom lobes; no matrix islands inside the core; the saw cut keeps a pale rind of the wall. Images: `hillclimb/runs/look/th4/thunderegg-face.png` and `thunderegg-saw.png` (gitignored).

### Round 2 (issue 38)

Wedge cavity (polygonal core, fewer wider arms), Mn dark wall band, pigment 0.1, pulse period 4000 yr, oscillator 0.8 per kyr, `bandClear` `[0.14, 0.19, 0.28]`. Seed 1, `--tag th5`:

| step | face / ref-26 | saw / ref-30 | note |
|---|---|---|---|
| round 1 (`before`) | 0.276 | 0.454 | thin star, pale flat tan agate |
| wedge cavity, longer pulses, Mn wall band, pigment 0.1 (`th5`) | 0.264 | 0.434 | broad angular core, blue-grey and white bands, dark band along the wall |

The image distance barely moves (the black background and the photo's hand dominate it); the images are the evidence. Still missing: the white band before the drusy centre, flat water-level bands (ref-30, model change in docs/sim-model.md), the pale rind on the saw cut. Images: `hillclimb/runs/look/before` and `hillclimb/runs/look/th5` (gitignored).

## Cycles match 4: calcite as exact crystals in the Cycles builder

`tools/blender/build_geode.py` now builds calcite crystals (kind 1 rhombohedron, kind 2 scalenohedron with the truncating cap) as their exact polyhedra from the faces of `crystalShape.ts`, clipped by the cut and the wall like quartz, with a Glass BSDF at `calciteIor`, absorption `calciteSigma` and a grey volume scatter of `calciteMilk * 0.5` per cm, all read from the export's look. Their cells leave the body volume (the white scattering model, albedo 0.94, only remains for calcite cells that no crystal claims). Same exports, CPU, 1280x720, 128 spp, `--dispersion none`.

| | Cycles distance parana / morocco | Cycles time parana / morocco |
|---|---|---|
| before (calcite as white body volume) | 0.1391 / 0.0742 | |
| after (exact calcite crystals) | 0.1312 / 0.0764 | 1837 s / 894 s |

Parana (36 and 37 calcite crystals per half) improves by 5.7 percent: the pale blobs are gone, calcite reads as separate clear crystals with facets. Moroccan grows 3 and 6 calcite crystals only (42 cells); its change (+3 percent) is render noise and the region around those few crystals. Open: the milk scale (0.5 per cm) is an estimate, the per-crystal 0.7 to 1.3 absorption scatter of the web is not reproduced, and calcite against quartz overlaps it as two glass objects.

## Look round 4 (issues 41, 49, 52 and the lilac quartz)

Seed 1, `node hillclimb/look.mjs --photos <dir>` (septarian targets added: ref-38 weight 1, ref-32 weight 0.5, face view). Distance, lower is better; baseline measured before editing, on the same machine.

| preset | before | after | change |
|---|---|---|---|
| parana-amethyst | 0.2868 | 0.2872 | +0.1 % |
| moroccan-agate | 0.3525 | 0.3426 | -2.8 % |
| quartz-geode | 0.2244 | 0.1754 | -21.8 % |
| thunderegg | 0.3436 | 0.2798 | -18.6 % |
| keokuk | 0.3161 | 0.2651 | -16.1 % |
| septarian | 0.3240 | 0.3193 | -1.5 % |

Cycles (`scripts/cycles-check.mjs`, frames re-presented with the corrected inset, see below): parana 0.1312 -> 0.1239, moroccan 0.0764 -> 0.0655.

### Cause of the lilac quartz: the AgX inset matrix

Colourless quartz had no amethyst at all (amethyst gain 0 gave identical pixels; Fe 2 to 3 ppm is under the ramp) and no coloured light term: the facet rim (0.8, 0.7, 1.0) moved the cavity a* by 0.4 only, the milky body not at all. The cause is the tone mapper. `agx()` in `PRESENT_WGSL` had the AgX inset matrix transposed (the published values are row major with rows summing to 1, WGSL `mat3x3f` takes columns), so a neutral grey came out R > B > G: input 0.2 gave sRGB (0.57, 0.50, 0.51), a pink cast of a* +6 on every white. Measured on the keokuk cut face (mean Lab): cavity a* +6.8, b* -1.8, white quartz window a* +6.0, b* +0.6; ref-16 centre a* 0.0, b* +9.4. With the inset transposed back a grey stays grey (0.2 gives 0.520 on all three), the same regions read a* -0.4, b* -2.4 and a* -0.7, b* -0.1. This is also the "15 degrees warmer and more saturated" of docs/blender-reference.md item 7: the web AgX was the bug, not a variant. Parana kept its violet only because the pink cast pushed it magenta.

### Steps

1. Inset fixed (`sceneShader.ts`, present shader). Photo distance alone: parana +7.8 %, quartz +7.8 %, thunderegg -18 %, morocco -2.8 %, keokuk +0.3 %, septarian +0.4 %. The two regressions are the chroma terms: the photos are warm lit, the render now neutral to cool, and the parana amethyst turned blue-violet (hue about 300 against the photo's magenta-violet). Cycles frames in `hillclimb/runs/blender/*-webtm.png` were made with the old inset; re-presented with the corrected one (`tools/blender/web_tonemap.py` with the same transposition) the Cycles distance is 0.1239 / 0.0655 (against 0.1932 / 0.2449 for the old frames with the new shader, which only measures the mismatch).
2. Look knob `warmth` (white balance in the present shader, uses the free fourth word of the present uniform, default 0): parana and moroccan 0, quartz 0.12, keokuk 0.2, thunderegg 0.05, septarian 0.1. Warmth sweep (all presets): 0.12: quartz 0.1754, keokuk 0.2701; 0.25: quartz 0.1900, keokuk 0.2574, thunderegg 0.3089 (worse), morocco 0.3523. Colourless quartz now reads a* -0.2, b* +2.8 and the keokuk white band a* -0.3, b* +7.2 (ref-16: a* 0.0, b* +9.4), so white to cream.
3. Parana amethyst re-tuned for the fixed mapper: `amethystSigma` red 1.4 -> 0.7 and saturation 1.12 -> 1.2. Red 0.9: 0.2940; 0.5: 0.2867 (too magenta by eye); 0.3 with saturation 1.3: 0.2871; 0.5 with 1.3: 0.2834 (magenta); 0.7 with 1.2: 0.2872, violet like ref-01 (kept). Saturation alone (1.3, 1.5 on all looks) did not help parana (0.3057, 0.3076) and made thunderegg worse (0.3103, 0.3303): rejected.
4. Septarian (issue 41): fringe `fePpm` ramp 15 to 90 ppm (Hendry 2006, presets.md section 8: Fe rises through the fringe) so the septa go from honey at the wall to brown inside; look: host `[0.055, 0.05, 0.046]` (dark grey), `calciteSigma` `[0.04, 0.11, 0.4]` (yellow spar, white where the milk dominates), `fibrous` colours `pale [0.62, 0.36, 0.06]`, `brown [0.17, 0.065, 0.012]`. Variants: Fe ramp alone 0.3076; ramp 40 to 110 with host, strong yellow `calciteSigma` `[0.05, 0.14, 0.6]` and milk 0.6, darker brown `[0.1, 0.04, 0.008]`: 0.3513 (looks closest to ref-38 with golden edges but +8 % in distance: rejected for the accept rule); only the dark brown: 0.3224; host, dark brown and calcite together 0.3275 (+1 %, rejected); kept 0.3193.
5. Thunderegg (issue 52, ref-26): `bandClear` `[0.14, 0.19, 0.28]` -> `[0.07, 0.10, 0.17]` (blue-grey bands darker against the white ones), Mn wall band `[0, 50], [0.07, 50], [0.12, 0]` (was to 0.08, dark `alb * 0.15`): a black band along the wall that follows the star, wider than before. 0.2703 (colours of the fixed mapper only) -> 0.2798; against the baseline -18.6 %. A wider band ([0.2, 0]) with the same colours reads grey flat in the points (0.2802): rejected.
6. Keokuk (ref-16, ref-13): host (rind on the cut face) `[0.2, 0.17, 0.11]` -> `[0.13, 0.115, 0.075]` olive-grey, `exteriorA/B` `[0.5, 0.3, 0.15]` and `[0.62, 0.45, 0.28]` orange-tan; 0.2668 -> 0.2651 (a small step; rind thickness unchanged, it comes from the 7 cm nodule and 5.9 cm hollow of the preset).

### Not reached

Septa darker brown with light edges as in ref-38 (the first-born edge is pale, the inner part brown, but the septa are thin and mostly pale; the darker brown costs 4 to 8 % in distance), a white and yellow mix in the spar (a single yellow tint on all crystals; the white of ref-38 is the outer fibrous layer), ref-26's flat white band before the druse and the pale rind on the saw cut, the keokuk rind speckle and the thin pale outer rind of ref-16. Images (local, gitignored): `hillclimb/runs/look/base` (before) and `hillclimb/runs/look/final` (after).

## Cycles baseline after masked scoring (2026-12-07)

Since the specimen-mask scoring (issue 19), `scripts/cycles-check.mjs` scores the stone only. The same frames give parana 0.1507 and moroccan 0.0625 (masked) against 0.124 and 0.065 with `node hillclimb/compare.mjs <cycles> <web> --legacy`. The render did not change (checked after the single call-site shader, issue 25). Compare later Cycles rounds against the masked numbers.

## Local colour terms (issue 19 follow-up, 2026-12-07)

The septarian strong-yellow variant scored worse because lum and texture punish darker septa and the global histograms do not reward local colour. Two terms added to `imageFeatures.js` (details in `hillclimb/README.md`): `palette` (k = 8 Lab colours, EMD) and `local` (mean and accent Lab on a 4 ring by 8 sector polar grid, matched within one neighbouring sector). Weights: lum 1 -> 0.5, color 2 -> 1, texture 0.5 -> 0.25, palette 3, local 3, the rest unchanged. `--old-metric` gives the old numbers (checked: it reproduces the table of Look round 4 and the masked baseline exactly), `--weights` overrides.

### Validation on known pairs (seed 1, masked scoring, lower is better)

| pair | what the eye says | old metric | new metric |
|---|---|---|---|
| (a) septarian: current vs strong-yellow variant (`--look-set '{"septarian":{"calciteSigma":[0.05,0.14,0.6],"calciteMilk":0.6,"fibrous":{"brown":[0.1,0.04,0.008]}}}' --stage-set '{"septarian":{"0":{"fePpm":[40,110]}}}'`) | mixed: the core is yellower and brighter, but lemon where ref-38 is honey-orange (a* 0 against +13), and the septa are dark rust where ref-38 has golden edges | 0.3428 -> 0.3787 (+10.5 %) | 0.3796 -> 0.4034 (+6.3 %) |
| (b) keokuk, lilac bug before (e8860be) vs after (83606f0) | after is clearly better (lilac cast gone) | 0.2616 -> 0.1982 (-24 %) | 0.2908 -> 0.2084 (-28 %) |
| (b) quartz-geode, same commits | after better | 0.2133 -> 0.1656 (-22 %) | 0.2557 -> 0.2056 (-20 %) |
| (c) thunderegg round 1 (24ab9b3) vs round 2 (dae8a4e) | round 2 clearly better (blue-grey banded agate, wedge cavity) | 0.3751 -> 0.3621 (-3.5 %) | 0.3931 -> 0.3865 (-1.7 %) |
| (d) ref-01 left vs right half | same stone | 0.061 | 0.109 |
| (d) ref-01 left vs ref-11 / 31 / 16 / 26 / 02 / 38 | unrelated | 0.27 to 0.45 | 0.33, 0.43, 0.46, 0.51, 0.53, 0.56 |

Verdicts. (b) and (c) agree with the eye in both metrics; (b) gets a larger margin, (c) a smaller one (the geometry change moves the global terms more than the colour). (d) still separates: the closest unrelated photo is 3.1 times the self distance (old metric 4.4); the self distance rises because left and right halves are mirror images and the polar cells are not mirror-invariant (palette 0.14, local 0.15). (a) does not flip, and by the numbers it should not: in the term table (ref-38) palette is 0.44 for both and local 0.40 -> 0.42. Measured Lab explains it. ref-38's host is warm and dark (cluster colours a* +7 to +19, b* +6 to +48), the render host is neutral (70 % of the pixels at L 24, a* 1, b* 5), and that mismatch, constant between the two renders, sets the palette and cell costs. The variant adds 8 % of pixels in a dark brown that matches a ref-38 cluster (26, 15, 29 against 22, 19, 23), which is worth about 0.02 in palette, but its core accent is darker and less orange than the base (38, 11, 33 against 46, 10, 39 and ref-38's 56 to 68, 13 to 16, 46 to 56). The metric is sensitive to local colour when the colour is right: the base look with a warmer host (`"host":[0.085,0.05,0.05]`, `--tag sept-warmhost`, not adopted) scores 0.3796 -> 0.3389 (-10.7 %, palette 0.44 -> 0.35) in the new metric against 0.3428 -> 0.3220 (-6.1 %) in the old. Two weight sets tried for the variant (lum 0.25, texture 0.1, band 0.5, palette 5, local 5) gave +4.5 %, still worse, and were not adopted; weights were not tuned to flip (a).

Open for the septarian look (not done here): the host colour (neutral grey against warm dark brown-purple, white balance of the photo aside), a honey rather than lemon yellow in the spar, golden rather than rust septa.

### New baseline (all presets, seed 1, `--tag baseline-local`)

| preset | old metric (masked) | new metric |
|---|---|---|
| parana-amethyst | 0.2711 | 0.3021 |
| moroccan-agate | 0.3538 | 0.3226 |
| quartz-geode | 0.1656 | 0.2056 |
| thunderegg | 0.2987 | 0.3145 |
| keokuk | 0.2002 | 0.2155 |
| septarian | 0.3428 | 0.3796 |

Compare later look rounds against the new column; `node hillclimb/look.mjs --old-metric` keeps the old one. Images: `hillclimb/runs/look/baseline-local`, `lilac-before`, `lilac-after`, `th-r1`, `th-r2`, `sept-yellow`, `sept-warmhost` (local, gitignored).

## Cycles baseline with the local colour terms (2026-12-07)

`scripts/cycles-check.mjs` calls `compare.mjs`, which now includes the palette and local terms (issue 19). The same frames (byte-identical to the previous baseline, checked after the optics table, issue 47) score parana 0.1834 and moroccan 0.0769 (masked, local terms) against 0.1507 and 0.0625 (masked, old weights; `compare.mjs --old-metric`) and 0.124 and 0.065 (`--legacy`). Compare later Cycles rounds against 0.1834 / 0.0769.

## Geometry round (masked rule, new metric, seed 1)

Images: `hillclimb/runs/look/base` (before) and `hillclimb/runs/look/after` (local, gitignored).

| preset / view | before | after |
|---|---|---|
| thunderegg face / ref-26 | 0.237 | 0.218 |
| thunderegg saw / ref-30 | 0.392 | 0.348 |
| thunderegg (mean) | 0.3145 | 0.2829 |
| septarian face / ref-38 | 0.373 | 0.381 |
| septarian face / ref-32 | 0.392 | 0.380 |
| septarian (mean) | 0.3796 | 0.3806 |
| keokuk face / ref-16 | 0.141 | 0.136 |
| keokuk face / ref-19 | 0.212 | 0.209 |
| keokuk exterior / ref-13 | 0.367 | 0.373 |
| keokuk (mean) | 0.2155 | 0.2135 |

By eye: thunderegg is clearly closer (a broad star with banded agate that fills most of the nodule, agate bands out to the wall). Septarian now shows a fine network of thin septa that reaches the rim and a larger, lobed centre, but the metric does not move: the photo's septa are thick, dark and branching, and the science cap on the crack fraction (0.2) forbids thicker ones. A fatter variant (crack fraction 0.26) scored 0.342 and looked closer to ref-38 but fails the science target. Keokuk exterior is visibly knobbly (the metric does not see it: texture 0.30 -> 0.22, lum and radial dominated by the lighting of a single stone against a pile of stones in ref-13); the rind is thinner and varies in thickness.

## Moroccan look round (2026-12-07)

Seed 1, current metric (masks, palette and local terms). Details of the source changes and the science check are in `hillclimb/log.md`, "Moroccan look round".

| render | before | after |
|---|---|---|
| moroccan-agate face / ref-31 | 0.258 | 0.221 |
| moroccan-agate saw / ref-12 | 0.452 | 0.393 |
| moroccan-agate (weighted) | 0.3226 | 0.2783 |
| enhydro-agate face / ref-31 (not in the harness, local copy) | 0.2787 | 0.2555 |

Steps (weighted moroccan distance): larger lens and wall noise 0.3021; broad pulse packets and a dark smoky druse 0.2969; fewer oscillator lines, interior pink and dark bands 0.2922; shorter stages 0.2905; warmer orange-brown host and exterior (look knob) 0.2785; final durations (science back in range) 0.2783. Most of the gain is in `lum`, `color` and `band` (ref-31 lum 0.33 -> 0.26, color 0.37 -> 0.26). Enhydro does not get worse: only its host is warmer, its render is otherwise identical (preset and hash unchanged).

By eye the face is closer to ref-31 in the lining thickness, the red packets and the dark band under the green skin, and still far in the photo's translucent black, white and red bands, the dark cavity and the pitted crust. Renders: `hillclimb/runs/look/base/` (before) and `hillclimb/runs/look/e9/` (after).

## Look round 5 (2026-12-07)

Seed 1, current metric (masks, palette and local terms). Look knobs only (`src/render/look.ts`), no preset, shader or optics-table change. Baseline `hillclimb/runs/look/base5`, after `hillclimb/runs/look/after5` (local, gitignored). Enhydro is scored with a throwaway copy of `look.mjs` that adds an `enhydro-agate` face target against ref-31, as the Moroccan round did (no suitable enhydro photo exists in `reference/README.md`).

| preset | before | after |
|---|---|---|
| septarian (mean) | 0.3508 | 0.2847 |
| septarian face / ref-38 | 0.348 | 0.255 |
| septarian face / ref-32 | 0.356 | 0.345 |
| moroccan-agate (weighted) | 0.2783 | 0.2555 |
| moroccan face / ref-31, saw / ref-12 | 0.221, 0.393 | 0.202, 0.362 |
| enhydro-agate face / ref-31 (local target) | 0.2555 | 0.2264 |
| keokuk (weighted) | 0.2111 | 0.1988 |
| keokuk face ref-16, ref-19, exterior ref-13 | 0.134, 0.203, 0.373 | 0.115, 0.166, 0.398 |
| parana-amethyst (weighted) | 0.3021 | 0.2998 |
| parana druse ref-23, ref-11 | 0.475, 0.188 | 0.448, 0.196 |
| thunderegg, quartz-geode, celestine | 0.2829, 0.2056, 0.1684 | unchanged |

Cycles check (`scripts/cycles-check.mjs --preset parana-amethyst,moroccan-agate`): 0.1834 and 0.0769, identical to the baseline (the Cycles frame does not depend on these knobs). The Moroccan export predates its geometry change, so that number compares an older geode.

### Septarian (worst first)

White balance of ref-38 first. The backdrop is faintly magenta (mean R 236, G 227, B 236 at the left edge; the top right corner is neutral, 250, 248, 251), a bias of about 4 % in G. The grey blocks of the host measure R/G 1.29, B/G 0.96 (1.24 and 0.95 after dividing out the backdrop bias): a pinkish purple-grey, much warmer than the render (1.10, 0.88) and about 60 % brighter (median 106, 82, 79 against 65, 59, 52). So the warmer host is real, not a backdrop artefact.

| step | septarian mean | note |
|---|---|---|
| baseline | 0.3508 | host dark olive-grey |
| host `[0.1, 0.075, 0.07]` | 0.3178 | kept (lighter, pinker) |
| same with warmth 0 | 0.3480 | rejected, warmth helps |
| host `[0.12, 0.08, 0.075]`, warmth 0.15 | 0.2896 | kept |
| calcite sigma `[0.06, 0.2, 0.8]` | 0.2943 | spar honey-orange; by eye right, but the mean rose and the blue bound of 0.5 in `tests/look.test.ts` forbids it |
| sigma `[0.05, 0.14, 0.6]`, milk 0.4 | 0.2920 | |
| fibre pale `[0.5, 0.26, 0.04]` | 0.2873 | kept, septa golden-brown |
| fibre pale `[0.42, 0.2, 0.03]`, brown darker | 0.2906 | rejected, septa too dark |
| sigma `[0.03, 0.2, 0.75]` | 0.2871 | looks best, but over the bound |
| sigma `[0.03, 0.17, 0.5]` (final, inside the bound) | 0.2847 | kept |

By eye the host is the purple-brown of ref-38, the spar honey with pale edges instead of the olive-khaki of before, the septa golden-brown. Still far: the photo's septa are darker brown with orange edges and its centre has white spar and a void; ref-32 is a different stone (black druse, orange host), so its score barely moves. Images: `hillclimb/runs/look/after5/septarian-face.png`, photos `reference/photos/ref-38.png` and `ref-32.png`.

### Moroccan and enhydro (shared `morocco` look)

| step | moroccan | enhydro | note |
|---|---|---|---|
| baseline | 0.2783 | 0.2555 | |
| deeper orange host and exterior | 0.2966 | 0.2752 | rejected, the previous round already tuned the host |
| lighter pink host and exterior (ref-12 crust) | 0.2931 | 0.2885 | rejected |
| milky band `[0.9, 0.84, 0.8]`, agateGain 0.55 | 0.2779 | 0.2546 | rejected, noise level |
| warmth 0.06, exposure 0.9 | 0.2916 | 0.2539 | rejected |
| sparkle 2.2, crystalMilk 0.15, smoky gain 1.5 | 0.2736 | 0.2412 | partial |
| sparkle 2.2, crystalMilk 0.08 | 0.2708 | 0.2326 | smoky gain not needed |
| sparkle 2.8, crystalMilk 0.03 | 0.2584 | 0.2250 | |
| sparkle 3.2, crystalMilk 0 | 0.2507 | 0.2295 | enhydro worse than the step before, flawless glass |
| sparkle 3.0, crystalMilk 0.02 (final) | 0.2555 | 0.2264 | kept |

The gain is the druse: the milky haze of the colourless quartz made the lining grey-white, while both photos show a dark, glittering druse. By eye the cavity is now dark with bright facets, closer to ref-12 and ref-31. The septarian test volume look (`SEPTARIAN_LOOK`) spreads the morocco look and so inherits these two knobs; it is only used by tests and a fixture.

### Rejected elsewhere

- Thunderegg (baseline 0.2829): darker blue bandClear with agateGain 0.8 gave 0.2895, a lighter blue with higher saturation 0.3126, a deeper red host 0.2959 (face worse 0.253, saw better 0.339), a paler milky band 0.2871, a combined host/band variant 0.3021. Face and saw pull the host in opposite directions (ref-26 is a deep red, ref-30 a purple-brown), so no look-only step improves both. The dark wall band is a grey layer from the preset, not a look colour; making it broad and black needs a preset or layer change (not touched this round).
- Keokuk: warmth 0.1 with saturation 1.2 gave 0.2336, crystalMilk 0.3 with more sparkle 0.2194; warmth 0.28 with milk 0.55 gave 0.1988 and was kept. The exterior view of ref-13 is worse (0.373 to 0.398, weight 0.5) because warmth also tints the rind; accepted since the preset as a whole improves 5.8 % and both cut faces improve by 14 and 18 %.
- Celestine: saturation 1.3 with crystalMilk 0.2 gave 0.1726 against 0.1684, rejected.
- Parana: calcite white (sigma `[0.01, 0.02, 0.06]`, milk 0.4) takes the olive tint off the calcite of ref-23 (druse 0.475 to 0.448). amethystGain 5 gave 0.2961 overall but breaks `tests/look.test.ts` (quartz gain 6 must stay below parana), so it stays at 7.

Not done: a broad dark wall band for thunderegg (preset), a finer septum network and a white spar centre for septarian (geometry), the Moroccan photo's translucent bands and pitted crust.

## Cycles reference for the thunderegg (2026-12-07)

Export of thunderegg seed 1 (hash b35c6946, with the level bands of issue 52), Cycles 1280x720, 128 spp, CPU 701 s, `--dispersion none`. Web against Cycles (`scripts/cycles-check.mjs --preset thunderegg`, masked metric with local terms): 0.0789. The flat bands and the star match. The main difference by eye is the same as for Parana: Cycles draws the drusy quartz centre dark (light leaving through the open cavity), the web draws it bright grey. Cycles bands are also softer and more translucent at their edges. Frames: `hillclimb/runs/blender/thunderegg-webtm.png` (local).

## Preset details round (septarian, thunderegg)

Preset stages only, seed 1, current metric. Before `hillclimb/runs/look/pd-base`, after `pd-after` (local, gitignored). The look knobs are unchanged.

| view | before | after |
|---|---|---|
| septarian face / ref-38 | 0.255 | 0.251 |
| septarian face / ref-32 | 0.345 | 0.340 |
| septarian (mean) | 0.2847 | 0.2807 |
| thunderegg face / ref-26 | 0.206 | 0.207 |
| thunderegg saw / ref-30 | 0.343 | 0.354 |
| thunderegg (mean) | 0.2744 | 0.2806 |

Septarian: a shorter, two-generation spar (white calcite then yellow spar) leaves a small open void with crystal points in the centre, as ref-38 has. The white zone of ref-38 is not visible: calcite crystal colour comes from the optics table per crystal and ignores the fluid Fe, so the low-Fe white generation looks like the yellow one. To show it, calcite crystals need an Fe driven absorption like the fibrous fringe has (look or shader change, not made; Look round 5 named the missing white spar).

Thunderegg: the wall band in the render is the opal stage's grey layer (Mn 50 ppm is the maximum that darkens, the opal scatters light so it reads grey) plus a thin dark chalcedony layer. The Mn track now covers 14 % of the banded stage instead of 7 %, so the dark layer is wider, and a white chalcedony stage rings the drusy centre. The metric got slightly worse (smaller, cloudier quartz centre, more sparkle error), by eye the section is closer to ref-26 in having a pale band before the druse; the near black translucent wall of ref-26 is still darker than the render.

## Cavity light against Cycles (2026-12-07, issue 29)

Start: Cycles 0.1834 / 0.0769 / 0.0789 (parana / moroccan / thunderegg), photos 0.2998 / 0.2555 / 0.2056 / 0.2806 / 0.1988 / 0.2807 / 0.1684 (parana, moroccan, quartz, thunderegg, keokuk, septarian, celestine; `look.mjs`, all presets). Debug builds (a per-term switch in the shader, not committed) rendered one term at a time; the cavity region is an ellipse on the left half (parana r 100 px, moroccan 85 x 25, thunderegg 60 x 35), pixel classes from a class-colour render.

### Causes (mean linear Y of the tone-mapped term render in the class, web final against Cycles)

| class (share of region) | web L* / Cycles L* | terms (Y, tone-mapped, so not additive) |
|---|---|---|
| parana facets (89 %) | 39 / 14 | studio reflection 0.046, facet edge rim 0.028, transmit 0.019, milk 0.013; Cycles total 0.017 |
| parana cut windows (6 %) | 39 / 23 | milk body 0.053, transmit 0.048 |
| moroccan facets (30 %) / windows (56 %) | 58 / 45 and 61 / 47 | milk 0.16 / 0.25 (Cycles total 0.15 / 0.16), transmit 0.04 / 0.07 |
| thunderegg facets (44 %) / windows (46 %) | 57 / 26 and 63 / 30 | milk 0.16 / 0.25 (Cycles total 0.05 / 0.06), transmit 0.06 / 0.11 |

1. **Diffuse key and fill are not the main cause** (as in Cycles match 3): the facet terms above are each as bright as the whole Cycles cavity, and the diffuse light only enters through the milk.
2. **Parana: the studio reflection and the facet edge rim**, each alone brighter than the whole Cycles cavity. Their visibility has floors: reflection `mix(visDir, 1, 0.35)` (visDir stops after about 26 cells, the cavity is 40 to 60 deep) and rim `(0.3 + 0.7 ao)`. In Cycles a mirror direction that does not leave through the opening hits other crystals or the dark wall.
3. **Moroccan and thunderegg: the milky body** (`crystalMilk` 0.3 to 0.55 times the irradiance), a web-only term: the Cycles builder has no scatter in quartz, only glass and absorption. On cut windows (the cut plane is the opening) the irradiance is the full studio, so no occlusion can lower it; on facets it already carries `ao` and `keyVis`.
4. **The Cycles cavity is a smooth dark field with a few lit facets; the web is a dense mosaic of lit windows and facets.** Even with every term lowered the structure differs, which the masked metric sees in the texture and band terms (0.26 and 0.16 for thunderegg, both unmoved by anything below).
5. **Moroccan and thunderegg scores do not respond to cavity brightness**: `--set crystalMilk:0.15 / 0.05` moved them 0.0769 to 0.0794 / 0.0822 and 0.0789 to 0.0801 / 0.0804 (worse), because the luminance term is 0.07 to 0.09 and the texture and band terms move the wrong way when the milk goes.

### Steps (Cycles parana / moroccan / thunderegg; photos parana / moroccan / quartz / thunderegg / keokuk / septarian / celestine)

| step | change | Cycles | photos | verdict |
|---|---|---|---|---|
| base | head | 0.1834 / 0.0769 / 0.0789 | 0.2998 / 0.2555 / 0.2056 / 0.2806 / 0.1988 / 0.2807 / 0.1684 | |
| 1 | reflection visibility by `visFar` (long range, to the opening), floor 0 | 0.1576 / 0.0763 / 0.0792 | not measured with this alone | |
| 1b | the same with floor 0.35 kept | 0.1807 / 0.0766 / 0.0788 | 0.2997 / 0.2583 / 0.2057 / 0.2806 / 0.1989 / 0.2807 / 0.1690 | rejected: -1.5 % parana only, morocco +1.1 % |
| 2 | facet edge rim without the 0.3 floor on `ao` | 0.1768 / 0.0766 / 0.0786 | 0.3016 / 0.2582 / 0.2047 / 0.2806 / 0.1989 / 0.2808 / 0.1678 | not kept: parana -3.6 %, the others -0.4 %, photos within +1.1 % (morocco); a candidate, but only one preset clearly improves |
| 3 | 1 and 2 together | 0.1524 / 0.0764 / 0.0794 | 0.3192 / 0.2601 / 0.2030 / 0.2806 / 0.2028 / 0.2806 / 0.1728 | rejected: parana photos +6.5 %, keokuk +2.0 %, celestine +2.6 % |
| 4 | no key swing toward the camera in the cavity | 0.1778 / 0.0767 / 0.0786 (with 2: 0.1759 / 0.0770 / 0.0784) | 0.3050 / 0.2557 / 0.2016 / 0.2812 / 0.2036 / 0.2804 / 0.1764 | rejected: keokuk +2.4 %, celestine +4.7 % |
| 5 | fill and rim light occluded by a `softShadow` march in their own direction | 0.1884 / 0.0782 / 0.0798 | | rejected: worse everywhere |

No step is kept, so the shader is unchanged. The rule (Cycles clearly better on two presets, photos within 2 to 3 %) is not met by any step: the only large Cycles gain (parana, steps 1 and 3) costs the parana photos 6.5 %. Argument from the images: the parana photos (ref-01, ref-11) are lit from inside the bowl by their own lights, with bright violet crystals and glitter everywhere, so they do not show how a studio-lit cavity looks; but the photos are the reference the sparkle and cavity terms were tuned against, and reflections that leave the cavity with no occlusion are what they show. Cycles darkness of the thunderegg and moroccan cavities cannot be reached through occlusion: it is the missing milk, which the photos want (thunderegg ref-26: pale grey druse).

Next: a lit-to-photo decision (does the web draw the studio or the photo lights), and an exact reflection test per facet (the mirror ray against the crystal polyhedra, not the field) would give the binary dark/bright facets Cycles shows; step 2 is a cheap candidate if the maintainer accepts one clearly improving preset.

## Cycles quartz milk (2026-12-07)

The builder had no scatter in quartz, so Cycles was blind to `crystalMilk`, the term that dominates the moroccan and thunderegg cavities (section "Cavity light against Cycles", cause 3). The quartz volume now carries an isotropic grey scatter that corresponds to the web term. Mapping, assumptions and the calcite change are in `docs/blender-reference.md` (Quartz milk): the web body is a Lambertian albedo `milk` seen through 2.45 cm of crystal absorption, the two-stream reflectance of a conservative slab gives `sigma_s = (4/3) milk / (1 - milk) / path` per cm, amethyst zones keep a third. Calcite uses the same function (path 2.5 cm), which moves it from `0.5 milk` to `0.54 milk` per cm for small milk and to more at 0.4 (0.36 against 0.2 per cm).

Re-render of the existing exports (seed 1, 1280x720, 128 spp, CPU, `--dispersion none`), web frames unchanged (`src/` identical):

| preset | Cycles before | Cycles after | render time |
|---|---|---|---|
| parana-amethyst | 0.1834 | 0.1784 | 1923 s (1600 s before) |
| moroccan-agate | 0.0769 | 0.0774 | 794 s |
| thunderegg | 0.0789 | 0.0808 | 542 s |

Verdict: small. Parana (milk 0.15 in quartz, 0.4 in calcite) improves 2.7 %, the other two move by less than 3 % the wrong way, as with the earlier `crystalMilk` sweeps (cause 5): their luminance term is already small and the texture and band terms dominate. The Cycles cavity gets a little brighter (mean of the cavity crop 1 to 3 %), but stays a smooth field against the web mosaic. The light transport check now holds under the same material assumption; it does not explain the remaining gap.

### Current Cycles baseline (v4, quartz milk in the builder, 2026-12-07)

The default Cycles frames in `hillclimb/runs/blender/` (local) are now the v4 renders with quartz milk scatter; the earlier frames are kept in `blender-v3b/`. Web against Cycles with the masked metric and local colour terms: parana 0.1784, moroccan 0.0774 (export from before the Moroccan geometry round), thunderegg 0.0808. Compare later rounds against these.

## Cycles match 5 (2026-12-09, issues 29 and 14)

Start: today's model (after the cavity events of issue 55). New exports of parana, moroccan and thunderegg (seed 1, `scripts/export-geode.mjs`), Cycles 1280x720, 128 spp, CPU, `--dispersion none` (moroccan 934 s, thunderegg 669 s, parana 1766 s; parana again with 14 threads after the builder change, 2480 s). Scores are `scripts/cycles-check.mjs` (masked, local colour terms); for a look knob that the export stores, the check takes `--set`.

Photo distances: the reference photos were not on the machine of this round. The photo side was rebuilt from the overlay PNGs an earlier `look.mjs` run wrote (the cropped, downscaled photo, everything outside the mask tinted magenta; the mask is recovered from the tint). Check of the surrogate on the renders of an earlier run: 12 of 16 pairs reproduce the stored scores to 0.0001 and one (moroccan saw) to 0.0003; the three ref-01 pairs come out 0.004 to 0.005 lower (about 1.5 %, the mask edge of that photo), an offset that is the same for every render, so differences between renders hold. Celestine (ref-14) had no overlay and is not scored. Baseline: parana 0.2990, moroccan 0.2552, quartz 0.2056, thunderegg 0.2782, keokuk 0.1988, septarian 0.2819.

### Reference side

| change | parana | moroccan | thunderegg |
|---|---|---|---|
| v4 builder, today's exports (baseline) | 0.1742 | 0.0849 | 0.0840 |
| `-webtm` presented with the look's `warmth` (the web applies it, `web_tonemap.py` did not; parana and moroccan have 0) | 0.1742 | 0.0849 | 0.0803 |
| builder quartz absorption from the web's crystal iron model (`quartz_cell_fe`), parana re-rendered (v5) | 0.1258 | 0.0849 (no quartz colour) | 0.0803 (no quartz colour) |

Cause of the builder change. With the web's colour model in the shader (`crystalSigma`: front Fe at the surface, nucleation Fe deep inside, sectors) the cut windows of the cavity rim were grey and violet at the edges; Cycles drew them solid violet. A web variant that coloured every crystal by its front Fe everywhere (no depth grading) scored 0.1331 against the v4 frame (-24 %) but the parana photos +14 % (they show colourless bases under violet tips). So the gap was the builder's iron model (timeline Fe at the cell's born time, at least the nucleation Fe, no sectors), not light transport; the builder now evaluates the web model per cell. Mean quartz absorption of parana in the builder 0.36 / 1.31 / 0.25 per cm before, 0.12 / 0.42 / 0.09 after.

### Renderer side, against v5

| step | change | Cycles parana / moroccan / thunderegg | photos parana / moroccan / quartz / thunderegg / keokuk / septarian | verdict |
|---|---|---|---|---|
| base | head | 0.1258 / 0.0849 / 0.0803 | 0.2990 / 0.2552 / 0.2056 / 0.2782 / 0.1988 / 0.2819 | |
| 1 | facet reflection and glints by `visFar`, floor 0 | 0.1092 / 0.0858 / 0.0804 | 0.3143 / 0.2603 / 0.2038 / 0.2782 / 0.2051 / 0.2817 | rejected: parana photos +5.1 %, keokuk +3.2 % |
| 1e | only the studio reflection by `visFar` | 0.1220 / - / - | | the glints are the large part |
| 1g | only the glints by `visFar`, floor 0 | 0.1125 / - / - | 0.3096 / 0.2621 / 0.2053 / 0.2782 / 0.2030 / 0.2819 | rejected: parana photos +3.5 % |
| 1g 0.25 / 0.15 | glint floor 0.25 / 0.15 | 0.1224 / 0.1201 | parana 0.3005 / 0.3020 | |
| **1g 0.1** | **glint floor 0.1** | **0.1188 / 0.0854 / 0.0803** | **0.3037 / 0.2576 / 0.2059 / 0.2782 / 0.2000 / 0.2819** | **kept** |
| 2 | facet edge rim without the 0.3 floor on `ao` | 0.1250 | | not kept: no gain against v5 |
| 3 | rim off entirely | 0.1649 against v4 (-5 %) | parana 0.3083 (+3.1 %) | rejected |
| 4 | moroccan `agateDepthCm` 0.25 to 1.0 (gain 0.7) | moroccan 0.0584 | moroccan 0.2620 (+2.7 %) | |
| 4b | the same with `agateGain` 0.6 | moroccan 0.0652 | moroccan 0.2608 | |
| **4c** | **4b with 1g 0.1** | **moroccan 0.0662** | **moroccan 0.2619 (+2.6 %)** | **kept** |
| 5 | milky body scaled by the chord of the crystal (two-stream slab, the builder's mapping), or by the solid depth behind the surface | 0.1259 / 0.0855 / 0.0868 | | rejected: no gain, thunderegg worse |
| 6 | quartz cells of the cut-face layer march with the builder's milk scatter instead of `ss` 4 | - / 0.0845 / 0.0841 | | no effect |
| 7 | parana `sparkle` 3 to 2 (with 1g 0.1) | 0.1173 | parana 0.3045 | not kept: 1 % for one more knob |
| 8 | thunderegg `crystalMilk` 0.3 to 0.2 / 0.15 / 0.1 | thunderegg 0.0794 / 0.0817 / 0.0832 | | not kept: the thunderegg score follows the Cycles grain (texture 0.30) |

Moroccan `agateDepthCm`: the march of a cut face composed two-flux layers only 2.5 mm deep, so a pale band saw nothing of the red bands under it; Cycles shows the pale bands pink (a* 20 against 4 in the web) and the red bands lighter (L* 49 against 43). At 1 cm the pale bands take the colour of the red ones below them, as `blender-reference.md` item 5 predicted. `agateGain` 0.6 keeps the darker agate of ref-31.

Result: Cycles parana 0.1742 to 0.1188 (-32 %; -28 % from the reference, -5.6 % from the shader), moroccan 0.0849 to 0.0662 (-22 %), thunderegg 0.0840 to 0.0803 (-4 %, presentation only). Photos: parana +1.6 %, moroccan +2.6 %, quartz +0.1 %, keokuk +0.6 %, thunderegg and septarian unchanged. Simulation hashes of all eight presets identical to main.

Still open, by eye: the web druse is a mosaic of lit grey facets and windows where Cycles shows a hazy dark violet with a few lit facets; the parana photos want the bright facets (they are lit into the bowl), so the studio reflection keeps its floor. The Cycles frames are grainy CPU renders without a denoiser, which holds the texture and sparkle terms up (thunderegg texture 0.30); an official Blender build with OptiX and its denoiser would make cleaner references and turn 30 minute renders into minutes.

### Current Cycles baseline (v5, 2026-12-09)

`hillclimb/runs/blender/` (local): moroccan and thunderegg from today's exports with the v4 builder (no quartz colour in either, so v5 builds them the same), parana with the v5 builder; all `-webtm` frames with `warmth`. The v4-builder parana frame is kept in `blender-v5a/`. Compare later rounds against parana 0.1188, moroccan 0.0662 (pass `--set agateDepthCm:1,agateGain:0.6` with the current exports, which store the old look), thunderegg 0.0803.
