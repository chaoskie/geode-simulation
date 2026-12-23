// Parana basalt amethyst geode (Ametista do Sul and Los Catalanes type).
// Values follow docs/research/presets.md section 1 (machine table and staged timeline) and formation.md.
// Source keys resolve in those files. "sim choice" means no source gives a number.
// Size: the cavity is a ~11 cm hand specimen with a thin (under 1 cm) basalt rind, inside the published range (few cm to 6 m, Gilg2003) but far below the
// 0.4 m default of presets.md, so that quartz points are resolved by a 128 grid (cell about 1.1 mm).

import { naFromNaclWtPct } from '../fluid';
import { flat, ramp, stage, track, type Preset } from './types';

// Fluid chemistry (issue 52, src/sim/fluid.ts). pH: present-day groundwater in the basalt, 7.2 to 8.0 (ArduinRode2025, presets.md section 1
// stage III), the only pH in the sources, used for every stage as an analogue. Salinity per stage from presets.md section 1 (fluid
// inclusions; wt% NaCl eq. converted with naFromNaclWtPct). No source gives Ca, Mg, Fe3+ or Al of the fluid, so they are left out (0).
const PH = { pts: [[0, 7.5], [1, 7.5]] as [number, number][], src: 'ArduinRode2025 (groundwater today pH 7.2 to 8.0, presets.md section 1), analogue', uncertain: true };
// silica of the chalcedony stage: a steady ramp from 250 to 210 ppm with three short spikes of SPIKE ppm (see the stage)
const SPIKE = 620;
const steady = (f: number) => 250 + (210 - 250) * f;
const SPIKES: [number, number][] = [[0, 250]];
for (const [a, b] of [[0.03, 0.036], [0.055, 0.061], [0.08, 0.086]]) SPIKES.push([a, steady(a)], [a + 0.001, SPIKE], [b, SPIKE], [b + 0.001, steady(b + 0.001)]);
SPIKES.push([1, 210]);
const na = (wt: number, src: string, uncertain = true) => ({ pts: [[0, naFromNaclWtPct(wt)], [1, naFromNaclWtPct(wt)]] as [number, number][], src, uncertain });

const DUR = 'presets.md section 1 (relative duration, sim choice)';

export const paranaAmethyst: Preset = {
  id: 'parana-amethyst',
  label: 'Parana amethyst geode',
  description: 'Celadonite rim, chalcedony, colourless then violet quartz at 40 to 80 °C with hot pulses to 90 °C, late calcite below 45 °C.',
  provisional: false,
  end: 'drain',
  // a permeable amethyst druse keeps feeding its tips (numerical, see docs/sim-model.md, druse permeability)
  // bulkExchangePerKyr (issue 79), PROXY from the mass balance q = 2.65e6 f / (dC T), docs/sim-model.md "Exchange rate per preset": f 0.042 (flat
  // bands of porosity 0.5 filling 11 % of the fluid volume, 30 % of the chalcedony, the low end of MoxonPalyanova2020 pp.15-16), dC 244 mg/L SiO2 (supply minus
  // the mean monomer while a sol forms), T 22.5 kyr (the three spikes). A groundwater supply needs 30 to 60 per kyr to fill half or all of it
  params: { druseTransmission: 0.2, secondarySqz: 3, bulkExchangePerKyr: 20 },
  cavity: {
    boxCm: 14,
    nodule: { radiiCm: [6.4, 6.0, 6.0], bumpAmp: 0.05, bumpFreq: 2.5 },
    // cap shape with a flattened base and a domed top (Gilg2003, ArduinRode2025)
    cavity: { shape: 'ellipsoid', radiiCm: [5.6, 5.2, 5.2], centreCm: [0, 0.1, 0], floorLevel: -0.8, noiseAmp: 0.03, noiseFreq: 3 },
  },
  stages: [
    stage({
      name: 'celadonite rim',
      durationYears: 27_308, // hill-climb cycle 1 (was 60_000), science round 3 (was 46_152), see hillclimb/log.md
      durationSrc: DUR,
      phases: ['celadonite'],
      // celadonite 22 to 60 °C (literature cited in ArduinRode2025)
      temperatureC: ramp(40, 35, 'ArduinRode2025'),
      silicaPpm: flat(380, 'Gunnarsson2000, sim choice'),
      fePpm: flat(60, 'sim choice'),
      redox: flat(0.2, 'Gilg2014 (stage I reducing)'),
    }),
    stage({
      name: 'chalcedony',
      // tripled from 560_000 so the agate rim reaches 7 to 8 mm instead of 4 (the photos show 10 to 15 mm, hillclimb/log-look.md; the
      // supply limit, not the kinetics, sets the thickness, so it grows slower than the duration, see docs/sim-model.md)
      durationYears: 1_260_000, // issue 52: was 1_680_000; the flat floor bands of the silica spikes take volume, so the stage is shorter to keep the hollow
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: ramp(32, 28, 'ArduinRode2025 (chalcedony 15 to 35 °C)'),
      // Onyx (flat) bands at the base (presets.md section 1; ArduinRode2025): in Brazilian agates a thin wall rind of 1 to 3 mm comes
      // first, then the horizontal layers (MoxonPalyanova2020 pp.15-16). The steady supply (250 to 210 ppm, S_am about 1.8 at 30 °C) stays
      // under the sol threshold S_crit (3.0 at pH 7.5), so it grows wall bands only. Flat bands need a short overshoot above S_crit
      // (at least about 405 ppm at 30 °C and pH 7.5 with S_crit at 23.5 kT; docs/research/opal-banding-thresholds.md 4.2 gives about 450 ppm at pH 7, which a fluid cooled from amorphous saturation
      // at 150 °C provides). SPIKE is that fluid: amorphous saturation at 150 °C, 620 mg/kg (FR1977, OBT 1.1 table, MODELLED). Three
      // short spikes early in the stage, each a discrete deposit of limited duration (Moxon2013 p.244); their timing and length are sim
      // choices. ArduinRode2025: repeated pulses of highly supersaturated fluid.
      silicaPpm: track('Rimstidt1997, sim choice (steady); FR1977 via docs/research/opal-banding-thresholds.md 1.1 and 4.2 (spikes), timing sim choice',
        ...SPIKES),
      fePpm: flat(20, 'sim choice'),
      redox: flat(0.25, 'Gilg2014 (stage I reducing)'),
      pigment: flat(0.2, 'Cartwright2026'),
      // stage I has no inclusions to measure (Gilg2014); the early calcite of stage I holds up to 1.6 wt% NaCl eq. (Uruguay, ArduinRode2025)
      levelBands: true, // the settled sol of the spikes fills the floor flat (issue 52, docs/sim-model.md "Flat-band gate")
      fluid: { pH: PH, naMM: na(1.6, 'ArduinRode2025 (stage I early calcite, up to 1.6 wt% NaCl eq., presets.md section 1)') },
      // a few broad packets of unequal length and strength (Golobradovo2026: successive fluid pulses; ArduinRode2025: broad blue-grey
      // and white bands, 10 to 15 mm on the photos), with the fine self-organised oscillation on top
      pulse: { periodYears: 420_000, duty: 0.55, low: 0.4, edge: 0.15, jitter: 0.5, ampJitter: 0.4, pigmentOnPulse: true, src: 'Golobradovo2026, sim choice' },
      oscillator: { ratePerKyr: 0.3, threshold: 0.95, reset: 0.75, jitter: 0.2, pigmentOnOscillation: true, src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator, numerical rates)' },
    }),
    stage({
      name: 'quartz and amethyst',
      durationYears: 350_000,
      durationSrc: DUR,
      phases: ['quartz'],
      // 40 to 80 °C with pulses of rising fluid to 80 to 90 °C (Gilg2014)
      temperatureC: track('Gilg2014', [0, 55], [0.25, 62], [0.4, 86], [0.5, 62], [0.75, 52], [1, 45]),
      // groundwater analogue 22 mg/L Si = 47 ppm SiO2 (ArduinRode2025); raised so S_qz stays above 1 at the hot pulse
      // falling supersaturation (presets.md section 1 stage II: "falling supersaturation, competitive growth"): S_qz about 6 at the
      // start, so a sugary zone nucleates on the first crystals (secondarySqz 3), then 3 to 4 with no new nuclei and coarser points inward
      silicaPpm: ramp(150, 75, 'ArduinRode2025 (47 ppm analogue), presets.md section 1 stage II, sim choice'),
      // a thin colourless, sugary quartz zone first (presets.md section 1 visual signature, step 3), then amethyst once Fe is
      // above about 20 ppm (RPC2013, uncertain). The first version switched at 45 % of the stage, which left most of the
      // visible quartz colourless; the photos are violet nearly to the base (hillclimb/log-look.md), so the switch is at 10 to 22 %.
      fePpm: track('RPC2013, presets.md section 1 (visual signature)', [0, 4], [0.1, 4], [0.22, 32], [1, 34]),
      alPpm: flat(100, 'Rezaee'),
      fluid: { pH: PH, naMM: na(5.3, 'Gilg2014 (stage II salinity mode 5.3 wt% NaCl eq., abstract; Uruguay up to 3.0, ArduinRode2025)') },
      redox: flat(0.8, 'Gilg2014 (turns oxidising)'),
    }),
    stage({
      name: 'calcite',
      durationYears: 375_000,
      durationSrc: DUR,
      phases: ['calcite'],
      temperatureC: ramp(43, 32, 'Gilg2014 (below 45 °C)'),
      silicaPpm: flat(30, 'sim choice'),
      calcite: flat(0.25, 'Gilg2014 (late calcite exists; the driving force is a sim choice)'),
      // euhedral calcite on the amethyst: dog-tooth scalenohedra (formation.md: rhombs/scalenohedra on quartz, Gilg2003; sim choice between the two)
      calciteHabit: 'scalenohedron',
      fluid: { pH: PH, naMM: na(3.4, 'Gilg2014 (stage III salinity mode 3.4 wt% NaCl eq., abstract)') },
      redox: flat(0.8, 'Gilg2014'),
    }),
  ],
};
