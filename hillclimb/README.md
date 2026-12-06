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

The background is the median colour of the image border, so photos and renders should show one object on a plain background. Sanity check: the two halves of the same geode (ref-01 left vs right) score 0.05, unrelated specimens 0.3 to 0.55.

## Science loop

`node hillclimb/science.mjs` runs the presets headless on the GPU (through `sim-check.html`), scores the metrics against `targets.json` and does a coordinate search over the parameters `src/sim/params.ts` marks `uncertain` (inside their ranges), the uncertain parameters a preset overrides, and each preset's stage durations (0.5 to 2 times the preset value). Score: per preset, the weighted mean of the normalised distance outside each target range, 0 when every target is inside. A global step is kept when the summed score of the presets it affects falls and none of them gets more than 5 % worse; a per-preset step only needs that preset to improve. The climb scores the mean of seeds 1 and 2 and confirms on seeds 3 and 4.

- `--cycles 6 --budget 55` (minutes), `--resume` to continue from `runs/science-state.json`.
- `--eval [--state baseline|current] [--seeds 1,2,3,4] [--set dim=value,...]` prints every target per preset; `--images` also writes section PNGs to `runs/science/`.
- `--ablate [--seeds 1,2,3,4]` reverts each accepted change alone, to see what each one is worth on seeds the climb did not see.
- `--relog` rewrites `log.md` from the state file.

Targets in `targets.json` estimated from reference photos are marked `"photo": true`; they are rough (one specimen, perspective) and carry lower weights.

Runs (`runs/`) are local and gitignored; `log.md` keeps the history of every accepted and rejected step.

`derive()` also returns `coreLobes` (mean star lobe count over three orthogonal central cuts of the final grid) and `crackFraction` (cavity volume over nodule volume). They come from `src/sim/starMetrics.ts` through `CheckResult.star` and can be used as target metrics in `targets.json`; no preset targets them yet. Definitions in `docs/sim-model.md`.
