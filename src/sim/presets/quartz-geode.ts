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
  // cAxisConeDeg 30: a keokuk-type geode is a silicified anhydrite nodule (Chowns1974), whose chalcedony is length-slow
  // (quartzine, c-axis along the fibre, normal to the wall; Folk1971), so quartz overgrowing it inherits a c-axis near the
  // wall normal. No gravity layering: the rind is a thin skin, there is no onyx (presets.md section 5).
  // secondary nucleation: the stage runs at S_qz 3 to 3.8, so only above S_qz 3.4 and at 0.3 seeds per surface cell; at the
  // default strength the druse nucleates in patches that run away and the hollow turns ragged (hillclimb/log.md, 2026-12 upgrade).
  // druseTransmission 0.1: the druse feeds its tips, so the quartz stage is a few hundred kyr, not 2.6 Myr.
  params: { cAxisConeDeg: 30, gravityLayering: 0, secondarySqz: 3.4, secondaryNucleation: 0.3, druseTransmission: 0.1 },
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
      durationYears: 367_000, // growth rate dispersion and late nucleation (issue 28, size spread) add quartz volume, the science climb shortened it from 620_000 (x0.59, see hillclimb/log.md); before that: hill-climb cycle 2 doubled it (1_300_000 -> 2_600_000) because an impermeable druse starved its own growth; a druse that feeds its tips grows near the kinetic limit, so 620_000 gives the same lining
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
