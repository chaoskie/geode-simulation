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

Runs (`runs/`) are local and gitignored; `log.md` keeps the history of every accepted and rejected step.
