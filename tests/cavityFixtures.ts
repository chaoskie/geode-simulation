// Tuned crack cavities shared by the tests and the section-image script. The thunderegg and septarian presets
// (later issues) will carry the same numbers. Sizes in cm, box 20.

import type { CavitySpec } from '../src/sim/cavity';

export const thundereggCavity: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [7.5, 7.5, 7.5], bumpAmp: 0.03, bumpFreq: 2 },
  cavity: {
    shape: 'crack',
    radiiCm: [6, 6, 6],
    noiseAmp: 0.04,
    noiseFreq: 4,
    crack: {
      partition: 'dodecahedron',
      widthCm: 2.8,
      taperExp: 1.2,
      reachFrac: 0.95,
      coreRadiusCm: 2.4,
      jitter: 0.3,
      ribAmp: 0.5,
      ribW: 0.7,
    },
  },
};

// Second-round thunderegg (issue 38): a broad polygonal core bounded by the partition planes and fewer, wider wedge arms
// (ref-26). src/sim/presets/thunderegg.ts carries the same numbers.
export const thundereggWedgeCavity: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [7.5, 7.5, 7.5], bumpAmp: 0.03, bumpFreq: 2 },
  cavity: {
    shape: 'crack',
    radiiCm: [6.7, 6.7, 6.7],
    noiseAmp: 0.04,
    noiseFreq: 4,
    crack: {
      partition: 'dodecahedron',
      widthCm: 5,
      taperExp: 1.2,
      reachFrac: 0.95,
      coreRadiusCm: 1.2,
      coreFaceCm: 3.4,
      openFrac: 0.8,
      jitter: 0.3,
      ribAmp: 0.5,
      ribW: 0.7,
    },
  },
};

export const septarianCavity: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [8, 8, 8], bumpAmp: 0.03, bumpFreq: 2 },
  cavity: {
    shape: 'crack',
    radiiCm: [6.8, 6.8, 6.8],
    noiseAmp: 0.04,
    noiseFreq: 4,
    crack: {
      partition: { random: 12 },
      widthCm: 2.4,
      taperExp: 1.2,
      reachFrac: 0.92,
      coreRadiusCm: 2.2,
      shells: [
        { radiusFrac: 0.4, widthCm: 1.0 },
        { radiusFrac: 0.62, widthCm: 0.8 },
      ],
      ribAmp: 0.3,
      ribW: 0.8,
    },
  },
};

/** The septarian preset cavity (src/sim/presets/septarian.ts): thin radial septa, a fine Voronoi block network that reaches the rim (geometry round), a wide lobed polygonal centre, partial shells. */
export const septarianBlocksCavity: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [8, 8, 8], bumpAmp: 0.03, bumpFreq: 2 },
  cavity: {
    shape: 'crack',
    radiiCm: [7.1, 7.1, 7.1],
    noiseAmp: 0.04,
    noiseFreq: 4,
    crack: {
      partition: { random: 16 },
      widthCm: 0.2,
      taperExp: 1,
      reachFrac: 0.99,
      coreRadiusCm: 2.4,
      coreFaceCm: 3.2,
      coreWobble: 0.3,
      openFrac: 0.3,
      jitter: 0.35,
      blocks: { count: 130, widthCm: 0.3, taperExp: 0.35, minWidthCm: 0.15 },
      shells: [
        { radiusFrac: 0.5, widthCm: 0.3 },
        { radiusFrac: 0.68, widthCm: 0.25 },
      ],
      ribAmp: 0.3,
      ribW: 0.8,
    },
  },
};
