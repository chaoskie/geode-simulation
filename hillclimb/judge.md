# Vision judge rubric

The judge is a vision-capable model shown one render and two to four reference photos of the same preset (see `reference/README.md`, "Best targets per preset"). It never sees the parameters. It answers with JSON only.

Score each aspect from 1 (clearly fake) to 10 (could pass as a photo of a real specimen), comparing with the references, not with other renders:

| aspect | look at |
|---|---|
| zoning | order and relative thickness of the zones from the outside in: crust, rim, agate bands, crystal lining, hollow |
| banding | band spacing, sharpness, waviness, how bands follow the cavity wall, translucency of agate |
| crystals | size distribution, points facing inward, facet sharpness, crowding, a few big ones among many small ones |
| colour | hue and saturation of each zone, colour zoning inside crystals, no CG-looking flat colour |
| light | specular highlights and sparkle on facets, light passing through agate and crystal tips, no plastic look |
| exterior | rind texture, bumps, colour, transition to the broken or sawn face |
| artefacts | aliasing, voxel steps, banding from quantisation, noise, holes (10 means none) |

Output:

```json
{ "scores": { "zoning": 0, "banding": 0, "crystals": 0, "colour": 0, "light": 0, "exterior": 0, "artefacts": 0 },
  "worst": "the single most unrealistic thing, one sentence",
  "fix": "the one change most likely to help, one sentence" }
```

The look loop combines the judge's mean score with the image distance from `compare.mjs`; a step is kept only if both do not get worse and at least one improves.
