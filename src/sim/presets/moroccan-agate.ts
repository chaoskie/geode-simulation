// Moroccan banded agate: pink opal-CT rim, Fe-oxide red bands, blue-grey chalcedony to the centre, mostly filled.
// Provisional: see parana-amethyst.ts.

import { flat, ramp, stage, type Preset } from './types';

export const moroccanAgate: Preset = {
  id: 'moroccan-agate',
  label: 'Moroccan banded agate',
  description: 'Opal-CT pink rim, red Fe-oxide bands from supply pulses, blue-grey chalcedony filling most of the cavity.',
  provisional: true,
  end: 'auto',
  params: { sealThicknessCm: 6 },
  cavity: {
    boxCm: 15,
    nodule: { radiiCm: [6.4, 6.0, 6.4], bumpAmp: 0.08, bumpFreq: 2 },
    cavity: { shape: 'ellipsoid', radiiCm: [4.2, 3.8, 4.2], floorLevel: -1, noiseAmp: 0.05, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'opal-CT rim',
      durationYears: 60_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['opal'],
      temperatureC: flat(50, 'Moxon2020'),
      silicaPpm: flat(700, 'Gunnarsson2000, TODO(presets.md)'),
      mnPpm: flat(40, 'TODO(presets.md)'),
      pigment: flat(0.3, 'TODO(presets.md)'),
      redox: flat(0.5, 'TODO(presets.md)'),
    }),
    stage({
      name: 'red bands',
      durationYears: 500_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['chalcedony'],
      temperatureC: ramp(50, 40, 'Moxon2020'),
      silicaPpm: ramp(380, 330, 'TODO(presets.md)'),
      fePpm: flat(60, 'Gotze2020'),
      pigment: flat(0.95, 'Cartwright2026, Gotze2020'),
      redox: flat(0.9, 'TODO(presets.md)'),
      pulse: { periodYears: 45_000, duty: 0.5, low: 0.55, edge: 0.12, pigmentOnPulse: true, src: 'Golobradovo2026, TODO(presets.md)' },
    }),
    stage({
      name: 'blue-grey chalcedony',
      durationYears: 1_500_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['chalcedony'],
      temperatureC: ramp(40, 30, 'Moxon2020'),
      silicaPpm: ramp(330, 270, 'TODO(presets.md)'),
      redox: flat(0.5, 'TODO(presets.md)'),
      pulse: { periodYears: 90_000, duty: 0.7, low: 0.6, edge: 0.15, src: 'Golobradovo2026, TODO(presets.md)' },
    }),
  ],
};
