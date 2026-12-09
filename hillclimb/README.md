# Hill climbing

Tools to measure how close a render is to a reference photo, and (later) the loops that tune parameters. Design: `docs/design.md`, "Hill climbing".

## Image distance

`node hillclimb/compare.mjs <target> <candidate>...` prints each candidate's distance to the target, lowest first. A file can carry a crop as `file.png@x0,y0,x1,y1` (fractions of width and height), so a photo with two halves can be compared one half at a time.

The features (`imageFeatures.js`, run in a headless browser page so any image format decodes):

| term | what it measures |
|---|---|
| lum | luminance histogram (CIELAB L*, 16 bins), chi-square |
| color | a*b* chroma histogram (12 x 12), chi-square |
| radial | mean L* by normalised distance from the object's centre (rim to core profile) |
| radialChroma | same for chroma (colour zoning, e.g. purple core inside white agate) |
| band | strength of fine radial variation in L* (agate banding) |
| sparkle | share of small bright highlights (crystal facets) |
| texture | mean gradient magnitude |
| palette | k = 8 dominant CIELAB colours of the specimen with their area shares (k-means, lightness scaled by 0.5), matched by earth mover's distance under the colour difference below |
| local | mean Lab and accent Lab (mean of the most chromatic quarter of the pixels) per cell of a polar grid around the specimen centre: 4 equal-area rings (to 1.25 equivalent radii) by 8 sectors. Each cell is compared with the same ring in its own and the two neighbouring sectors of the other image (small misregistration or rotation does not count), both directions, weighted by area share; a cell with no counterpart costs 1 |

The two local terms exist because the global histograms say how much of a colour there is, not where: a render whose septa, bands or crystals have the right colours in the right places should beat one with the same colours in the wrong places. Colour difference for both: `hypot(0.5 dL, da, db) / 40`, capped at 1 (lightness counts half, so a darker septum of the right hue is not punished as a different colour). The weights (`DEFAULT_WEIGHTS` in `imageFeatures.js`) are lum 0.5, color 1, radial 1, radialChroma 1, band 1, sparkle 0.5, texture 0.25, palette 3, local 3. `--weights '{"palette":5,"lum":0.25}'` overrides single weights (`compare.mjs` and `look.mjs`), and `--old-metric` drops the local terms and restores the old weights (lum 1, color 2, texture 0.5), which reproduces every table made before the local terms (`scores-oldmetric.json`). New and old scores are not comparable: compare numbers only within one metric. Pure functions are tested in `tests/imageColour.test.ts`.

Only the specimen is measured. Every feature is computed on a specimen mask, and the radial terms are relative to the mask's own centroid and equivalent radius (the radius of the disc with the same area), so framing and zoom matter less. Local terms (sparkle, texture) skip pixels within 2 px of the mask edge, so the step between stone and backdrop does not count as texture. Where the mask comes from:

- **Photos**: a polygon mask in `hillclimb/masks/<name>.json` (below). `compare.mjs` uses `masks/<basename>.json` of a file when it exists (or `--masks DIR`).
- **Renders and any image without a mask file**: the flat background is taken as everything connected to the image border through pixels within CIELAB distance 6 of the median border colour. A cavity as dark as the background still counts as specimen because it is not connected to the border. After a crop, pieces under 5 % of the largest piece are dropped (the sliver of the neighbouring half that a crop cuts into).
- `--legacy` (both `compare.mjs` and `look.mjs`) restores the old whole-image rule (pixels unlike the border colour of the cropped image) to compare with the older tables in `log-look.md`; those tables were made with it. Scores from the two rules are not comparable: compare numbers only within one rule.

Sanity check: the two halves of the same geode (ref-01 left vs right) score 0.11 (old metric 0.06), unrelated specimens 0.33 to 0.56 (old metric 0.27 to 0.45).

## Specimen masks

`hillclimb/masks/ref-NN.json` holds the mask of `reference/photos/ref-NN.png` as polygons in fractions of the whole photo (a crop given to `look.mjs` or `compare.mjs` is applied to the mask as well):

```json
{ "ref": "ref-38", "method": "how it was made", "polygons": [[[0.49, 0.04], [0.6, 0.06], ...]], "exclude": [[[...]]] }
```

`polygons` are filled (even-odd), `exclude` polygons are cut out again (hands, stands). The files are polygons only, no image data (the photos are local and gitignored). Every photo that `look.mjs` compares against needs one; `look.mjs` stops and names the missing file, and `tests/imageMask.test.ts` checks that all of them exist and are valid.

Making a mask for a new photo:

1. Propose: on a plain black or white backdrop, `python3 hillclimb/masks/propose.py propose <photos> <N> 12 > hillclimb/masks/ref-NN.json` (flood fill from the border, then the outline traced and simplified; needs numpy and Pillow). With a hand, a shadow, a gradient backdrop or a table, the proposal leaks: draw the polygon by hand instead, reading coordinates off a copy of the photo with a 10 % grid, and set `method` accordingly.
2. Check by eye, always: `python3 hillclimb/masks/propose.py overlay <photos> <N> hillclimb/masks/ref-NN.json out.png` draws the polygons over the photo (and `exclude` in a second colour). The mask has to follow the stone, not the hand or the shadow; a few pixels of slack are fine, a lost lobe or a swallowed finger is not.
3. `node hillclimb/look.mjs --photos <dir>` writes the pairs it actually compared to `runs/look/<tag>/overlays/<preset>-<view>-<ref>-{photo,render}.png`: the crop with everything outside the mask tinted magenta. Look at these for the final check (crop and mask together), for photos and renders alike.

The hand-drawn masks are approximate (a polygon of 20 to 30 points per stone; the rock edge under a hand is a guess), which biases the histograms by a few percent of pixels at most. ref-13 (many stones, one coin) is masked as all stones; `look.mjs` only compares the crop.

## Look loop

`node hillclimb/look.mjs --photos <dir> [--preset a,b] [--tag name] [--photo-set web]` renders the presets (real simulation, seed 1, views framed like the photos) to `runs/look/<tag>/` and prints the score table; `--score-only` re-scores existing renders (also with another rule: `--legacy`). To try a variant without editing `src/`: `--look-set '{"septarian":{"calciteMilk":0.6,"fibrous":{"brown":[0.1,0.04,0.008]}}}'` patches look knobs in the page, and `--stage-set '{"septarian":{"0":{"fePpm":[40,110]}}}'` replaces a stage's track by a linear ramp (stage index, track, from, to) and re-runs the simulation. The variant is recorded in `scores.json`. `--photo-set web` scores the thunderegg and Paraná against openly licensed Wikimedia Commons photos (`TARGETS_WEB` in `look.mjs`, masks `hillclimb/masks/web-*.json`) instead of the ref-NN set. The photos are local only; their authors, licences and URLs are in `SOURCES.md` next to them, and CC BY and BY-SA need that attribution wherever a photo is shown. Scores of the two sets are not comparable.

## Science loop

`node hillclimb/science.mjs` runs the presets headless on the GPU (through `sim-check.html`), scores the metrics against `targets.json` and does a coordinate search over the parameters `src/sim/params.ts` marks `uncertain` (inside their ranges), the uncertain parameters a preset overrides, and each preset's stage durations (0.5 to 2 times the preset value). Score: per preset, the weighted mean of the normalised distance outside each target range, 0 when every target is inside. A global step is kept when the summed score of the presets it affects falls and none of them gets more than 5 % worse; a per-preset step only needs that preset to improve. The climb scores the mean of seeds 1 and 2 and confirms on seeds 3 and 4.

- `--cycles 6 --budget 55` (minutes), `--resume` to continue from `runs/science-state.json`.
- `--eval [--state baseline|current] [--seeds 1,2,3,4] [--set dim=value,...]` prints every target per preset; `--images` also writes section PNGs to `runs/science/`.
- `--ablate [--seeds 1,2,3,4]` reverts each accepted change alone, to see what each one is worth on seeds the climb did not see.
- `--relog` rewrites `log.md` from the state file.

Targets in `targets.json` estimated from reference photos are marked `"photo": true`; they are rough (one specimen, perspective) and carry lower weights.

Runs (`runs/`) are local and gitignored; `log.md` keeps the history of every accepted and rejected step.

`derive()` also returns `coreLobes` (mean star lobe count over three orthogonal central cuts of the final grid) and `crackFraction` (cavity volume over nodule volume). They come from `src/sim/starMetrics.ts` through `CheckResult.star` and can be used as target metrics in `targets.json`; no preset targets them yet. Definitions in `docs/sim-model.md`.

### Which presets a trial re-runs

A global parameter step only re-runs the presets it can change; the others keep their cached score. The set is derived from the data (`affectedPresets` in `science.mjs`): a parameter that a mineral of `src/sim/minerals.ts` reads (any `...Param` field of the table, or `bandAbove`) only matters for presets with that mineral in a stage (phases plus `minerals` entries), a parameter whose label says "in a stage with <option>" only for presets with a stage that sets it, and every other parameter for all presets; a preset that overrides the parameter is left out. `node hillclimb/science.mjs --dump-dims` lists every dimension with its `affects`; `--trial <dimension> [--all]` times one trial on those presets (or on all, to compare) and writes nothing. A new mineral or stage option is picked up without editing the script, as long as its parameters are named in the table the same way.

### shellFalloff

`shellFalloff` is the slope of the crystal density through the druse in e-folds per druse thickness (`crystalDensitySlope`): weighted fit of ln(distinct crystals per non-rock cell) against depth in 0.25 cm shells, from the densest shell inward (among shells with at least 5 crystals; null, not scored, when there is nothing to fit), depth divided by the median crystal length along rays. It replaced a ratio of two 1 cm shells that flipped when the druse base crossed a shell edge; the reasoning, the smoothness check and the target are in `log.md`, science round 5.
