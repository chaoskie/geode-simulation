// Enhydro agate: a small chalcedony nodule whose lining seals while water still fills the void, leaving water with a
// vapour bubble (docs/research/presets.md section 3, formation.md sections 1 and 7). The seal is emergent: wall
// permeability falls as the lining thickens (sealThicknessCm). Trapping temperature 50 °C gives a 1.0 % bubble from
// thermal contraction alone (presets.md), which is the default here.

import { flat, ramp, stage, type Preset } from './types';

const DUR = 'presets.md section 3 (relative duration, sim choice)';

export const enhydroAgate: Preset = {
  id: 'enhydro-agate',
  label: 'Enhydro agate',
  description: 'Chalcedony lining and a thin quartz lining that seal before the void is filled, trapping water and a bubble.',
  provisional: false,
  end: 'auto',
  params: { sealThicknessCm: 0.5, sealThreshold: 0.25, secondaryNucleation: 0.3 },
  cavity: {
    boxCm: 12,
    nodule: { radiiCm: [5.0, 4.8, 5.0], bumpAmp: 0.06, bumpFreq: 2 },
    cavity: { shape: 'ellipsoid', radiiCm: [3.6, 3.4, 3.6], floorLevel: -1, noiseAmp: 0.03, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'rim and banding',
      durationYears: 980_000, // was 840_000: the lining sat exactly on the seal threshold, so the enhydro hinged on a 1 percent change
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: ramp(48, 50, 'presets.md section 3 (trapping T 15 to 60 UY, 40 to 90 BR, default 50)'),
      silicaPpm: ramp(400, 360, 'sim choice'),
      pigment: flat(0.2, 'Cartwright2026'),
      redox: flat(0.6, 'sim choice'),
      pulse: { periodYears: 60_000, duty: 0.6, low: 0.5, edge: 0.15, jitter: 0.4, ampJitter: 0.3, pigmentOnPulse: true, src: 'Golobradovo2026, sim choice' },
      oscillator: { ratePerKyr: 0.3, threshold: 0.95, reset: 0.75, jitter: 0.2, pigmentOnOscillation: true, src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator, numerical rates)' },
    }),
    stage({
      name: 'quartz lining',
      durationYears: 300_000, // was 360_000: the permeable druse grows the lining faster
      durationSrc: DUR,
      phases: ['quartz'],
      temperatureC: flat(50, 'presets.md section 3 (same T)'),
      silicaPpm: flat(90, 'sim choice'),
      redox: flat(0.7, 'sim choice'),
    }),
  ],
};
