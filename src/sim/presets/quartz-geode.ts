// Plain quartz geode: thin chalcedony skin, then a colourless quartz lining. Modelled on the keokuk-type sedimentary
// geode of docs/research/presets.md section 5 (silicification near the surface, drusy quartz at 40 to 90 °C, sim choice).
// Provisional: no dedicated plain-quartz preset exists in presets.md.

import { flat, ramp, stage, type Preset } from './types';

export const quartzGeode: Preset = {
  id: 'quartz-geode',
  label: 'Quartz geode',
  description: 'Thin chalcedony skin and a colourless quartz druse lining a hollow cavity.',
  provisional: true,
  end: 'drain',
  cavity: {
    // a weathered-out geode: only a thin rind (presets.md section 5 gives a 2 to 5 mm chalcedony rind) remains outside the
    // lining, not a slab of host mudstone
    boxCm: 15,
    nodule: { radiiCm: [6.4, 6.0, 6.4], bumpAmp: 0.06, bumpFreq: 2.5 },
    cavity: { shape: 'ellipsoid', radiiCm: [5.6, 5.1, 5.6], floorLevel: -1, noiseAmp: 0.04, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'chalcedony skin',
      durationYears: 156_000, // hill-climb cycle 1, see hillclimb/log.md (was 120_000)
      durationSrc: 'presets.md section 5 (relative duration, sim choice)',
      phases: ['chalcedony'],
      temperatureC: flat(36, 'presets.md section 5 (sim choice 30 to 40 °C)'),
      silicaPpm: flat(260, 'Gunnarsson2000, sim choice'),
      redox: flat(0.6, 'sim choice'),
    }),
    stage({
      name: 'quartz',
      durationYears: 2_600_000, // hill-climb cycle 2, see hillclimb/log.md (was 1_300_000)
      durationSrc: 'presets.md section 5 (relative duration, sim choice)',
      phases: ['quartz'],
      temperatureC: ramp(70, 45, 'presets.md section 5 (sim choice 40 to 90 °C)'),
      silicaPpm: ramp(100, 70, 'Williams1985b, sim choice'),
      fePpm: flat(3, 'RPC2013'),
      alPpm: flat(20, 'Rezaee'),
      redox: flat(0.7, 'sim choice'),
    }),
  ],
};
