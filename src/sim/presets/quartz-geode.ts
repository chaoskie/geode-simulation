// Plain quartz geode: thin chalcedony skin, then a colourless quartz lining. Provisional: see parana-amethyst.ts.

import { flat, ramp, stage, type Preset } from './types';

export const quartzGeode: Preset = {
  id: 'quartz-geode',
  label: 'Quartz geode',
  description: 'Thin chalcedony skin and a colourless quartz druse lining a hollow cavity.',
  provisional: true,
  end: 'drain',
  cavity: {
    boxCm: 19,
    nodule: { radiiCm: [8.2, 7.8, 8.2], bumpAmp: 0.06, bumpFreq: 2.5 },
    cavity: { shape: 'ellipsoid', radiiCm: [5.4, 4.9, 5.4], floorLevel: -1, noiseAmp: 0.04, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'chalcedony skin',
      durationYears: 120_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['chalcedony'],
      temperatureC: flat(36, 'Chowns1974, TODO(presets.md)'),
      silicaPpm: flat(260, 'Gunnarsson2000, TODO(presets.md)'),
      redox: flat(0.6, 'TODO(presets.md)'),
    }),
    stage({
      name: 'quartz',
      durationYears: 1_300_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['quartz'],
      temperatureC: ramp(60, 40, 'Gotze2020'),
      silicaPpm: ramp(90, 60, 'Williams1985b, TODO(presets.md)'),
      fePpm: flat(3, 'RPC2013'),
      alPpm: flat(20, 'Rezaee'),
      redox: flat(0.7, 'TODO(presets.md)'),
    }),
  ],
};
