// Parana basalt amethyst geode (Ametista do Sul type). Provisional: values from docs/research/formation.md,
// anything not there is marked TODO(presets.md) until docs/research/presets.md lands.

import { flat, ramp, stage, track, type Preset } from './types';

export const paranaAmethyst: Preset = {
  id: 'parana-amethyst',
  label: 'Parana amethyst geode',
  description: 'Celadonite rim, thin chalcedony, colourless then violet quartz at 40 to 90 °C, late calcite below 45 °C.',
  provisional: true,
  end: 'drain',
  cavity: {
    boxCm: 22,
    nodule: { radiiCm: [9.6, 10.2, 9.6], bumpAmp: 0.05, bumpFreq: 2.5 },
    // cap shape with a flattened base and a domed top, aspect 1.2 (Gilg2003)
    cavity: { shape: 'ellipsoid', radiiCm: [6.2, 7.4, 6.2], centreCm: [0, 0.4, 0], floorLevel: -0.55, noiseAmp: 0.03, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'celadonite rim',
      durationYears: 40_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['celadonite'],
      temperatureC: ramp(65, 60, 'Gilg2014'),
      silicaPpm: flat(450, 'TODO(presets.md)'),
      fePpm: flat(80, 'TODO(presets.md)'),
      redox: flat(0.3, 'TODO(presets.md)'),
    }),
    stage({
      name: 'chalcedony',
      durationYears: 700_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['chalcedony'],
      temperatureC: ramp(52, 46, 'Gilg2014'),
      silicaPpm: ramp(320, 270, 'Rimstidt1997, TODO(presets.md)'),
      fePpm: flat(25, 'TODO(presets.md)'),
      redox: flat(0.6, 'TODO(presets.md)'),
      pigment: flat(0.15, 'Cartwright2026'),
      pulse: { periodYears: 60_000, duty: 0.6, low: 0.45, edge: 0.15, pigmentOnPulse: true, src: 'Golobradovo2026, TODO(presets.md)' },
    }),
    stage({
      name: 'quartz',
      durationYears: 1_100_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['quartz'],
      temperatureC: ramp(70, 48, 'Gilg2014'),
      silicaPpm: ramp(110, 80, 'Williams1985b, TODO(presets.md)'),
      // colourless quartz first, then amethyst once Fe is above about 20 ppm (RPC2013, uncertain)
      fePpm: track('RPC2013', [0, 4], [0.4, 4], [0.55, 32], [1, 34]),
      alPpm: flat(100, 'Rezaee'),
      redox: flat(0.8, 'TODO(presets.md)'),
    }),
    stage({
      name: 'calcite',
      durationYears: 160_000,
      durationSrc: 'TODO(presets.md)',
      phases: ['calcite'],
      temperatureC: ramp(43, 36, 'Gilg2003'),
      silicaPpm: flat(40, 'TODO(presets.md)'),
      calcite: flat(1.0, 'Gilg2003'),
      redox: flat(0.8, 'TODO(presets.md)'),
    }),
  ],
};
