// Keokuk-type geode: a silicified anhydrite nodule with a cauliflower outline (docs/research/presets.md section 5).
// v1 without pyrite, dolomite and sphalerite (they wait for the mineral table, docs/geology-roadmap.md).
// Stages 1 to 3 follow the silicification sequence of Warren2016 (citing Milliken 1979 and Chowns1974); the anhydrite nodule
// and its growth (presets.md stage 1) are pre-history: the generator writes the nodule and the hollow at t = 0.

import { flat, ramp, stage, type Preset } from './types';

export const keokuk: Preset = {
  id: 'keokuk',
  label: 'Keokuk geode',
  description: 'Cauliflower nodule in dolomitic mudstone: length-slow chalcedony rind, megaquartz coarsening inward, a drusy quartz lining and a little late calcite.',
  provisional: true,
  end: 'drain',
  // cAxisConeDeg 30: the rind is length-slow chalcedony (quartzine, c-axis along the fibre, normal to the wall; Folk1971, Chowns1974),
  // so quartz on it inherits a c-axis near the wall normal. No gravity layering: no onyx in the sources (presets.md section 5).
  params: { cAxisConeDeg: 30, gravityLayering: 0, secondarySqz: 3.4, secondaryNucleation: 0.3, druseTransmission: 0.1 },
  cavity: {
    // a 5 to 12 sphere union (Warren2016: coalesced, chicken-wire anhydrite nodule outline; Chowns1974) whose farthest lobe tip is at
    // 7 cm; the hollow is the same union shrunk to 5.9 cm, so the rind keeps the lobes (ref-13 exterior, ref-16 section)
    boxCm: 16,
    cauliflower: { lobes: [5, 12], spreadFrac: 0.45, jitter: 0.3, knobs: { spacingCm: 1.0, ampCm: 0.8 } },
    nodule: { radiiCm: [7, 7, 7], bumpAmp: 0.025, bumpFreq: 5 },
    cavity: { shape: 'cauliflower', radiiCm: [6.2, 6.2, 6.2], floorLevel: -1, noiseAmp: 0.07, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'chalcedony rind',
      durationYears: 150_000,
      durationSrc: 'presets.md section 5 stage 2 (relative duration 0.15, sim choice)',
      phases: ['chalcedony'],
      temperatureC: flat(35, 'presets.md section 5 stage 2 (sim choice 30 to 40 °C; shallow burial, Warren2016 under 500 to 1000 m)'),
      silicaPpm: flat(260, 'Gunnarsson2000, sim choice'),
      redox: flat(0.4, 'Hayes1964, Mahaffey2022 (reducing, early pyrite; sim choice)'),
    }),
    stage({
      name: 'megaquartz',
      durationYears: 325_000, // science round 3 (was 250_000), see hillclimb/log.md
      durationSrc: 'presets.md section 5 stage 3 (relative duration 0.3, sim choice)',
      phases: ['quartz'],
      temperatureC: ramp(45, 60, 'presets.md section 5 stage 3 (shallow to intermediate burial, sim choice)'),
      silicaPpm: ramp(110, 90, 'Williams1985b, sim choice (moderate silica, Warren2016 megaquartz grows inward)'),
      fePpm: flat(3, 'RPC2013'),
      alPpm: flat(20, 'Rezaee'),
      redox: flat(0.5, 'sim choice'),
    }),
    stage({
      name: 'drusy quartz',
      durationYears: 250_000,
      durationSrc: 'presets.md section 5 stage 4 (relative duration 0.2, sim choice)',
      phases: ['quartz'],
      temperatureC: ramp(65, 45, 'presets.md section 5 stage 4 (burial, sim choice 40 to 90 °C, uncertain)'),
      silicaPpm: ramp(80, 60, 'Williams1985b, sim choice (low silica: fewer, larger clear crystals toward the centre, IGS-EM3)'),
      fePpm: flat(2, 'RPC2013'),
      alPpm: flat(15, 'Rezaee'),
      redox: flat(0.7, 'sim choice'),
    }),
    stage({
      name: 'late calcite',
      durationYears: 60_000,
      durationSrc: 'presets.md section 5 stage 5 (relative duration 0.2, shortened: a few crystals, sim choice)',
      phases: ['calcite'],
      temperatureC: flat(60, 'presets.md section 5 stage 5 (85 to 140 °C only if MVT-linked, analogue, not shown; sim choice below that)'),
      silicaPpm: flat(10, 'sim choice (no silica)'),
      calcite: flat(0.2, 'Mahaffey2022, ref-16 (late calcite exists; the driving force is a sim choice)'),
      calciteHabit: 'scalenohedron',
      redox: flat(0.3, 'sim choice'),
    }),
  ],
};
