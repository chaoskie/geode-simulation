// Check preset for the carbonate layer (issue 39): a septarian-like crack cavity, a brown fibrous calcite fringe on the crack walls and
// then sparry calcite crystals seeded on the fringe. It is NOT listed in the UI (presetIds); sim-check and the tests reach it with
// getPreset('septarian-check'). The septarian preset itself is a later issue; the cavity numbers are the septarianCavity fixture of
// tests/cavityFixtures.ts. Values follow docs/research/presets.md section 8 (Hendry2006, Pratt2001, Paxton2021); "sim choice" = no
// source gives a number. Fringe thickness and the spar stage length are tuned to show the closing order, not to a measured section.

import { flat, stage, type Preset } from './types';

const DUR = 'presets.md section 8 (relative duration, sim choice)';
const COOL = 'Paxton2021 (9 to 19 °C for the body and early cements)';

export const septarianCheck: Preset = {
  id: 'septarian-check',
  label: 'Septarian (check)',
  description: 'Crack cavity with a brown fibrous calcite fringe and calcite spar on it. Check preset for the carbonate layer, not listed.',
  provisional: true,
  end: 'drain',
  params: {
    yearsPerStep: 1000,
    calciteNucleation: 0.02, // sparse spar points on the fringe (sim choice)
    calciteSpacingCm: 0.5,
  },
  cavity: {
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
  },
  stages: [
    stage({
      name: 'fibrous fringe',
      durationYears: 60_000,
      durationSrc: DUR,
      phases: ['calciteFringe'],
      temperatureC: flat(15, COOL),
      silicaPpm: flat(0, 'none (carbonate stage)'),
      calcite: flat(0.5, 'Hendry2006 (brown fibrous calcite fringe), sim choice drive'),
      fePpm: flat(20, 'Hendry2006 (ferroan, brown), sim choice'),
    }),
    stage({
      name: 'calcite spar',
      durationYears: 120_000,
      durationSrc: DUR,
      phases: ['calcite'],
      calciteSubstrate: 'wall',
      calciteHabit: 'scalenohedron',
      temperatureC: flat(15, COOL),
      silicaPpm: flat(0, 'none (carbonate stage)'),
      calcite: flat(0.5, 'Hendry2006 (yellow ferroan sparry calcite), sim choice drive'),
    }),
  ],
};
