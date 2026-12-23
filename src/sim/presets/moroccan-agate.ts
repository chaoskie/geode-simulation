// Moroccan banded agate (Sidi Rahal type): pink opal rim (opal-CT today), hematite and goethite bands, blue-grey chalcedony to the
// centre with a small quartz druse. Values follow docs/research/presets.md section 2. "sim choice" = no source gives a number.

import { flat, ramp, stage, type Preset } from './types';

const DUR = 'presets.md section 2 (relative duration, sim choice)';

export const moroccanAgate: Preset = {
  id: 'moroccan-agate',
  label: 'Moroccan banded agate',
  description: 'Pink opal rim, red Fe-oxide bands from supply pulses, blue-grey chalcedony filling most of a lens-shaped cavity.',
  provisional: false,
  end: 'auto',
  // The rim is opal-CT today: Raman puts opal-CT almost only in the rim (DumanskaSlowik2013 pp.153, 157-158, MEASURED), and Prsek2020 p.12
  // reads it as opal-A that aged. 200 Myr is the age of the Triassic host basalt, an upper limit for the agate (Prsek2020: it could be
  // younger). 25 °C is a surface temperature, no burial history (INFERRED); burial would only speed it up. Half is converted after about
  // 15 Myr (Mizutani) or 150 Myr (Aiello), so the default rate gives opal-CT for any agate older than that (docs/sim-model.md "Opal")
  postFormationAgeing: { years: 2e8, tempC: 25, src: 'DumanskaSlowik2013, Prsek2020 p.12 (Triassic host, opal-A to opal-CT); temperature INFERRED' },
  // gravity: no source shows horizontal layering in Moroccan agates. The preset has no fluid block, so the flat-band gate (issue 52,
  // flocculation F = 0) keeps the floor weight at 0; the strength is kept so that a fluid block alone switches it on
  params: { sealThicknessCm: 6 },
  cavity: {
    boxCm: 14,
    nodule: { radiiCm: [6.4, 5.0, 6.4], bumpAmp: 0.07, bumpFreq: 2 },
    // lens-shaped monocentric body, aspect 1.6 (DumanskaSlowik2013; presets.md sim choice). The wall is lumpy (noise 0.09, was 0.04):
    // the bands follow it, so they run as irregular wall-following ribbons as on ref-31 and ref-12 instead of smooth contours (sim choice)
    cavity: { shape: 'lens', radiiCm: [5.5, 3.8, 5.5], noiseAmp: 0.12, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'celadonite skin',
      durationYears: 4_000,
      durationSrc: DUR,
      phases: ['celadonite'],
      temperatureC: flat(90, 'Powolny2024 (below 120 °C)'),
      silicaPpm: flat(520, 'sim choice'),
      redox: flat(0.5, 'sim choice'),
    }),
    stage({
      // the supply (S_am 2.8) is above the sol threshold (2.5 at 80 °C, pH 7), so the rim is laid down as opal-A (issue 59, opal.ts). The rim is
      // opal-CT today (DumanskaSlowik2013), about 200 Myr later; a third of it converts in this run (0.3 Myr), the rest in
      // postFormationAgeing (Mizutani1970 rate, MODELLED)
      name: 'opal rim',
      durationYears: 9_000,
      durationSrc: DUR,
      phases: ['opal'],
      temperatureC: flat(80, 'presets.md section 2 (sim choice 80 °C)'),
      silicaPpm: flat(900, 'Gunnarsson2000, sim choice'),
      mnPpm: flat(60, 'sim choice (dark olive-grey band under the green skin, ref-12)'),
      pigment: flat(0.25, 'DumanskaSlowik2013 (pink rim)'),
      redox: flat(0.5, 'sim choice'),
    }),
    stage({
      name: 'red and yellow bands',
      durationYears: 125_000, // was 90_000, then 140_000 with the weaker gravity floor; 125_000 with the larger cavity (docs/sim-model.md)
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: flat(74, 'Powolny2024 (Raman thermometer 74 °C)'),
      silicaPpm: flat(430, 'Gunnarsson2000, sim choice'),
      fePpm: flat(60, 'DumanskaSlowik2013'),
      pigment: flat(0.9, 'DumanskaSlowik2013, Powolny2024 (hematite red, goethite yellow)'),
      redox: flat(0.9, 'sim choice'),
      // packets of unequal period and strength instead of evenly spaced contour lines (ref-12), with the fine oscillation on top
      pulse: { periodYears: 40_000, duty: 0.7, low: 0.5, edge: 0.12, jitter: 0.7, ampJitter: 0.6, pigmentOnPulse: true, src: 'DumanskaSlowik2013 (band packets 1 to 10 mm), sim choice' },
      oscillator: { ratePerKyr: 0.07, threshold: 0.95, reset: 0.75, jitter: 0.2, pigmentOnOscillation: true, src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator, numerical rates)' },
    }),
    stage({
      name: 'blue-grey interior',
      // 108_000, was 270_000: the supply ends before the cavity closes, so an open cavity lined with a drusy quartz crown is left, as on
      // ref-31 and ref-12 (an agate fills only as long as silica arrives; Heaney1993 and Moxon2020 describe filling as episodic and
      // incomplete, durations are sim choices, presets.md section 2). Stages 1 to 3 are unchanged.
      durationYears: 130_000,
      durationSrc: DUR,
      phases: ['chalcedony', 'quartz'],
      temperatureC: ramp(66, 56, 'presets.md section 2 (sim choice 60 °C)'),
      // chalcedony grades into quartz as the supply weakens: a small drusy quartz centre (Powolny2024)
      silicaPpm: { pts: [[0, 480], [0.7, 390], [0.85, 200], [1, 110]], src: 'Powolny2024, sim choice' },
      redox: flat(0.9, 'sim choice'),
      pigment: flat(0.35, 'DumanskaSlowik2013 (hematite pink, ref-12), sim choice'),
      mnPpm: { pts: [[0, 0], [0.18, 0], [0.22, 45], [0.28, 45], [0.32, 0], [0.55, 0], [0.58, 40], [0.62, 0], [1, 0]], src: 'DumanskaSlowik2013, Prsek2020 (organic and carbonaceous matter), sim choice (dark bands, ref-31)' },
      alPpm: flat(200, 'sim choice (smoky dark druse, ref-12 and ref-31)'),
      pulse: { periodYears: 45_000, duty: 0.7, low: 0.75, edge: 0.15, jitter: 0.7, ampJitter: 0.3, pigmentOnPulse: true, src: 'DumanskaSlowik2013, sim choice' },
      oscillator: { ratePerKyr: 0.3, threshold: 0.95, reset: 0.75, jitter: 0.2,  src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator, numerical rates)' },
    }),
    stage({
      name: 'calcite',
      durationYears: 30_000,
      durationSrc: DUR,
      phases: ['calcite'],
      temperatureC: ramp(45, 35, 'presets.md section 2 (late, low)'),
      silicaPpm: flat(20, 'sim choice'),
      calcite: flat(0.7, 'DumanskaSlowik2013 (calcite in voids)'),
      calciteHabit: 'rhombohedron', // small rhombs (presets.md section 2 stage 5: DumanskaSlowik2013, Powolny2024)
    }),
  ],
};
