// Enhydro agate: a small chalcedony nodule whose lining seals while water still fills the void, leaving water with a
// vapour bubble (formation.md section 1 and 7). Provisional demo preset for the seal test: see parana-amethyst.ts.

import { ramp, stage, type Preset } from './types';

export const enhydroAgate: Preset = {
  id: 'enhydro-agate',
  label: 'Enhydro agate',
  description: 'Chalcedony lining that seals before the void is filled, trapping water and a bubble.',
  provisional: true,
  end: 'auto',
  params: { sealThicknessCm: 0.9, sealThreshold: 0.25 },
  cavity: {
    boxCm: 12,
    nodule: { radiiCm: [5.0, 4.8, 5.0], bumpAmp: 0.06, bumpFreq: 2 },
    cavity: { shape: 'ellipsoid', radiiCm: [3.6, 3.4, 3.6], floorLevel: -1, noiseAmp: 0.03, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'chalcedony',
      durationYears: 1_200_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['chalcedony'],
      temperatureC: ramp(60, 55, 'Moxon2020'),
      silicaPpm: ramp(520, 480, 'TODO(presets.md)'),
      pigment: ramp(0.2, 0.2, 'TODO(presets.md)'),
      redox: ramp(0.6, 0.6, 'TODO(presets.md)'),
    }),
  ],
};
