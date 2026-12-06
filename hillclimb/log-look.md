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
