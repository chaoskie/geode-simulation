// Celestine geode (issue 48, docs/research/presets.md section 6; Sakoany, Madagascar type, ref-14): a thin pale lining in a marly nodule
// and a few large pale blue celestine spears pointing into a wide open cavity. Thin literature: no peer-reviewed study of how the Sakoany
// geodes formed was found, so stages, temperatures and durations are sim choices inside the table of presets.md section 6, marked as such.
// The Ca sulfate nodule and the Sr-bearing water that dissolves it (stages 2 and 3 of the table) are pre-history: the generator writes the
// hollow at t = 0. Celestine is a mineral-table row (src/sim/minerals.ts) driven by the stage track `celestine`, no Sr or SO4 transport.

import { flat, stage, type Preset } from './types';

const DUR = 'presets.md section 6 (relative duration, sim choice)';

export const celestine: Preset = {
  id: 'celestine',
  label: 'Celestine geode',
  description: 'Marly nodule with a thin pale lining and a few large pale blue celestine spears pointing inward into an open cavity.',
  provisional: true,
  end: 'drain',
  params: {
    // spears stand on the wall like the other druse crystals: c axis within 30 degrees of the wall normal (sim choice, ref-14 blades lean)
    cAxisConeDeg: 30,
    secondarySqz: 3.4,
    secondaryNucleation: 0.3,
    druseTransmission: 0.1,
    gravityLayering: 0,
  },
  cavity: {
    boxCm: 16,
    nodule: { radiiCm: [5.8, 5.0, 7.4], bumpAmp: 0.04, bumpFreq: 2.5 },
    cavity: { shape: 'ellipsoid', radiiCm: [5.0, 4.2, 6.6], floorLevel: -1, noiseAmp: 0.05, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'pale lining',
      durationYears: 120_000,
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: flat(30, 'presets.md section 6 stage 3 (25 to 40 °C, sim choice)'),
      silicaPpm: flat(240, 'Gunnarsson2000, sim choice'),
      redox: flat(0.6, 'sim choice'),
    }),
    stage({
      name: 'white druse',
      durationYears: 60_000,
      durationSrc: 'presets.md section 6 (dealer descriptions: quartz or chalcedony inside; the white crust of ref-14; duration a sim choice)',
      phases: ['quartz'],
      temperatureC: flat(40, 'presets.md section 6 (25 to 40 °C, sim choice)'),
      silicaPpm: flat(110, 'Williams1985b, sim choice (low silica: a thin sugary crust)'),
      alPpm: flat(5, 'Rezaee, sim choice'),
      redox: flat(0.7, 'sim choice'),
    }),
    stage({
      name: 'celestine',
      durationYears: 400_000,
      durationSrc: DUR + ' (0.6 of the sequence, the longest stage)',
      phases: [],
      minerals: [{ id: 'celestine', drive: flat(0.3, 'presets.md section 6 stage 4 (low supersaturation, few large crystals; the number is a sim choice)') }],
      temperatureC: flat(30, 'presets.md section 6 stage 4 (below 200 °C so the colour survives, Bernstein1979; 30 °C is a sim choice for low temperature diagenesis)'),
      silicaPpm: flat(0, 'none (sulfate stage)'),
    }),
  ],
};
