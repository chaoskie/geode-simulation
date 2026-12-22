// Thunderegg (rhyolite lithophysa, Oregon and Saxony type): a star-shaped crack cavity on a dodecahedral partition in a rhyolite
// nodule, filled in the order of Holzhey 2001 (Thuringian lithophysae, Fig. 17 p.170; docs/research/opal-banding-thresholds.md 2.1):
// opal skin, wall-lining banded chalcedony, horizontal (water-level) chalcedony, a white band, quartz in the void that is left.
// Values follow docs/research/presets.md section 4 (Staples1965, Gotze2023). "sim choice" = no source gives a number.
//
// The spherulite growth and the opening of the cavity (stages 1 and 2 of the section 4 table, above the glass transition)
// are pre-history: the crack generator writes their result at t = 0 (docs/sim-model.md, "Crack cavity").
//
// Hot kinetics: the Arrhenius rate at 120 to 150 °C is 60 to 400 times the 25 °C rate, so the preset runs at the smallest
// step the parameter range allows (20 yr) and its stages last decades to centuries, not millennia. The durations are
// therefore short on a geological clock: they only set how far each stage fills at that rate (sim choices).

import { naFromNaclWtPct, type FluidChemistry } from '../fluid';
import { flat, ramp, stage, track, type Preset } from './types';

// Fluid chemistry (issue 52, src/sim/fluid.ts). pH: no data, a labelled proxy: 7, the default of the sol threshold, inside the pH 5.7 to 7.3
// that Weres1980 measured. Salinity is measured only in the macrocrystalline quartz of the agates (Gotze2023 p.34 and Table 6 p.37: 4.96 to
// 9.21, average 7.45 wt% NaCl eq.), so only the quartz stage uses it (QUARTZ_FLUID). The earlier stages keep a labelled proxy of 0.2 wt%,
// the parent water of a boiling geothermal system of mixed magmatic and meteoric origin (SC1994, docs/research/veins-vugs.md section 6).
// The choice matters there: 7.45 wt% is 1.27 M Na, 7 times the flocculation limit at 118 °C (Iler1979 p.378), so F would be 1 in the rim
// stage and its sol would settle on the floors. At 0.2 wt% Na is 0.2 of the limit and F is about 1e-4 (vanderLinden2015): the sol stays
// suspended, leaves with the exchanged fluid, and the rim is an even wall lining. S_crit has no salinity term, and the quartz stage makes
// no sol, so the measured value changes neither there.
const FLUID: FluidChemistry = {
  pH: { pts: [[0, 7], [1, 7]], src: 'PROXY: no pH data (presets.md section 4); default of the sol threshold, docs/research/opal-banding-thresholds.md 4.1', uncertain: true },
  naMM: { pts: [[0, naFromNaclWtPct(0.2)], [1, naFromNaclWtPct(0.2)]], src: 'PROXY: SC1994 parent water 0.2 wt% NaCl eq. (veins-vugs.md section 6, pp.361, 393), analogue for the low salinity of presets.md section 4', uncertain: true },
};

const QUARTZ_FLUID: FluidChemistry = {
  ...FLUID,
  naMM: { pts: [[0, naFromNaclWtPct(7.45)], [1, naFromNaclWtPct(7.45)]], src: 'Gotze2023 p.34 (fluid inclusions in the quartz of Saxon agates, 4.96 to 9.21, average 7.45 wt% NaCl eq., MEASURED)' },
};

// The horizontal-band fluid also carries Al, a labelled proxy: no fluid Al is measured. The direction is sourced: horizontal bands hold
// 150 to 590 ppm Al against 28 to 213 ppm in the wall-lining bands of the same agates (Moxon2013 Table 3 p.233), and phyllosilicates sit
// inside the horizontally layered agate of the Thuringian lithophysae (Holzhey2001 Fig. 23 p.173); Al3+ is one of the polyvalent
// coagulants (Petranek2004, Iler1979 p.379). The amount is AL_MM against polyvalentCritMM (1 mM), so it sets F directly.
const AL_MM = 1;
const FLAT_FLUID: FluidChemistry = {
  ...FLUID,
  alMM: { pts: [[0, AL_MM], [1, AL_MM]], src: 'PROXY: no fluid Al measured; direction from Moxon2013 Table 3 p.233 (Al-rich horizontal bands) and Holzhey2001 p.173, amount a sim choice (docs/sim-model.md "Flat-band gate")', uncertain: true },
};

const DUR = 'presets.md section 4 (relative duration, sim choice)';

export const thunderegg: Preset = {
  id: 'thunderegg',
  label: 'Thunderegg',
  description: 'Rhyolite nodule with a star-shaped crack cavity: opal rim, banded blue-grey and white chalcedony with horizontal water-level bands, quartz druse in the centre.',
  provisional: false,
  end: 'drain',
  params: {
    yearsPerStep: 20, // the hot rate (see the header) needs the smallest step, the range minimum
    // supply: the hot rate outruns the wall recharge, so silica supply limits the fill; the range maximum is used (sim choice)
    rechargePerKyr: 5,
    // exchange of the cavity fluid (issue 79), PROXY from the mass balance q = 2.65e6 f / (dC T), docs/sim-model.md "Exchange rate per preset":
    // f 0.21 (flat bands of porosity 0.5 filling 0.56 of the fluid, inside the 50 to 80 % of the web-thunderegg-flat photos), dC 183 mg/L
    // SiO2 (supply minus the mean monomer while a sol forms), T 4.7 kyr (the time the pulses are above S_crit), 7 % of the sol washed out
    bulkExchangePerKyr: 700,
    sealThicknessCm: 8, // a thick rhyolite shell: the wall stays permeable (sim choice)
  },
  cavity: {
    boxCm: 20,
    // host nodule 7.5 cm radius (presets.md section 4: baseball size, 7 to 8 cm); the cavity numbers are the
    // fixture thundereggWedgeCavity of tests/cavityFixtures.ts: a polygonal core bounded by the partition planes (coreFaceCm) and 80 % of the
    // boundaries open as wide wedges (width 3.8, openFrac 0.8), tuned to ref-26
    nodule: { radiiCm: [7.5, 7.5, 7.5], bumpAmp: 0.03, bumpFreq: 2 },
    cavity: {
      shape: 'crack',
      radiiCm: [6.7, 6.7, 6.7],
      noiseAmp: 0.04,
      noiseFreq: 4,
      crack: { partition: 'dodecahedron', widthCm: 5, taperExp: 1.2, reachFrac: 0.95, coreRadiusCm: 1.2, coreFaceCm: 3.4, openFrac: 0.8, jitter: 0.3, ribAmp: 0.5, ribW: 0.7 },
    },
  },
  stages: [
    stage({
      name: 'opal rim',
      // one grid cell (1.5 mm) of rim at the wall growth rate of Carroll1998 eq. 14 (1e-10 S_am^4.4 mol/m2/s, field, 58 to 100 °C): the bulk
      // monomer swings between saturation and S_crit, mean S_am 1.72, which gives about 1 µm per year (INFERRED, extrapolated to 118 °C)
      durationYears: 1_500, // was 300 (issue 59): the monomer of the reservoir could not fill one cell in that time
      durationSrc: 'Carroll1998 eq. 14 pp.1387-1389 via docs/research/opal-banding-thresholds.md 7 (INFERRED: 1.5 mm at about 1 µm/yr)',
      phases: ['opal'],
      // Opal needs a supply above the sol threshold S_crit (issue 59, opal.ts): S_am 2.11 against 2.03 at 118 °C and the 1000 ppm cap; at 150 °C
      // it is 1.6 against 1.78. No source gives the temperature or the phase (opal-A or opal-CT) of the rim: Staples1965 describes only its
      // colloform texture and Gotze2023 does not mention opal (its 134 to 186 °C are of the later quartz). Opal-A that ages is INFERRED.
      temperatureC: flat(118, 'INFERRED: no source for the rim; inside the 70 to 130 °C of Holzhey2001 p.181 (isotopes, MODELLED), where 1000 ppm makes a sol'),
      silicaPpm: flat(1000, 'sim choice (cap)'),
      fePpm: flat(20, 'Staples1965 (Fe oxyhydroxide traces)'),
      mnPpm: flat(50, 'Staples1965 (Fe and Mn oxides darken the wall layer), photo:ref-26 (near black band along the wall), sim choice amount'),
      pigment: flat(0.15, 'Staples1965 (Fe oxyhydroxide traces)'),
      redox: flat(0.6, 'sim choice'),
      fluid: FLUID,
    }),
    stage({
      // wall-layered agate (Holzhey2001: after the skin, before the horizontal agate). Steady supply keeps S_am (1.58 at 1000 ppm) under
      // S_crit (1.77 at 152 °C, pH 7): no sol forms, so the bands follow the walls (docs/research/opal-banding-thresholds.md 4.2)
      name: 'banded chalcedony',
      durationYears: 2_000, // issue 79: was 1_000, so the wall rind keeps its share beside the settled sol
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: flat(152, 'Gotze2023 p.34 (134 to 186 °C, homogenization in the later quartz, MEASURED), an analogue for the chalcedony; Holzhey2001 Table 9 p.176 (wall-layered agate 124 °C)'),
      silicaPpm: flat(1000, 'sim choice (cap)'),
      fePpm: flat(40, 'Staples1965 (Fe gives moss, red and yellow)'),
      mnPpm: track('Staples1965 (Fe and Mn oxides in the first layers), photo:ref-26 (the dark band is 2 to 3 mm thick, in ref-26 a few percent of the lobe radius), sim choice amount', [0, 50], [0.3, 50], [0.45, 0], [1, 0]),
      pigment: flat(0.1, 'Staples1965 (little Fe: ref-26 bands are blue-grey and white, ochre only in traces)'),
      redox: flat(0.5, 'sim choice'),
      fluid: FLUID,
      pulse: { periodYears: 4_000, duty: 0.5, low: 0.05, edge: 0.15, jitter: 0.5, ampJitter: 0.4, pigmentOnPulse: true, src: 'Staples1965 (Liesegang rings and bands), sim choice' },
      oscillator: { ratePerKyr: 0.8, threshold: 0.95, reset: 0.7, jitter: 0.25, src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator), sim choice rate' },
    }),
    stage({
      // horizontal (water-level) agate, after the wall-layered agate (Holzhey2001 Fig. 17 p.170) and cooler (68 and 128 °C, Table 9 p.176,
      // MODELLED). Short silica pulses at the cap rise above S_crit (S_am 2.11 against 2.03 at 118 °C, pH 7) and make a burst of sol that
      // flocculates and settles: one flat band per pulse. Between pulses the supply falls below saturation and the walls stop (issue 79:
      // low 0.3, was 0.52, which kept a wall band growing). Discrete, short supply for horizontal bands: Moxon2013 p.244 (their speculation).
      // The pulse numbers are sim choices.
      name: 'water-level chalcedony',
      durationYears: 12_000, // issue 79: was 8_100, then 10_500 while the rim sol still settled (coagulation law, fluid.ts)
      durationSrc: DUR,
      phases: ['chalcedony'],
      levelBands: true, // issue 52: the settled sol fills the lobe floors flat (docs/sim-model.md, "Water-level bands")
      temperatureC: flat(118, 'Holzhey2001 Table 9 p.176 (horizontally layered agate 68 and 128 °C, MODELLED); the opal rim temperature, sim choice inside that range'),
      silicaPpm: flat(1000, 'sim choice (cap); the pulse peak above S_crit, docs/research/opal-banding-thresholds.md 4.2'),
      fePpm: flat(30, 'Staples1965 (Fe traces), sim choice'),
      pigment: flat(0.25, 'photo:ref-30 (clear grey agate with horizontal bands), sim choice'),
      redox: flat(0.5, 'sim choice'),
      fluid: FLAT_FLUID,
      pulse: { periodYears: 1_200, duty: 0.5, low: 0.3, edge: 0.15, jitter: 0.4, ampJitter: 0.3, pigmentOnPulse: true, src: 'Moxon2013 p.244 (horizontal bands: discrete deposits of limited duration), sim choice' },
    }),
    stage({
      name: 'white chalcedony',
      durationYears: 2_000, // issue 79: was 2_600, then 1_300
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: flat(118, 'as the water-level chalcedony stage'),
      silicaPpm: flat(800, 'photo:ref-26 (a white wall band before the drusy centre), sim choice: steady and under S_crit, so wall-parallel'),
      fePpm: flat(0, 'photo:ref-26 (a white band with no pigment before the drusy centre), sim choice'),
      pigment: flat(0, 'photo:ref-26 (white band), sim choice'),
      redox: flat(0.5, 'sim choice'),
      fluid: FLUID,
    }),
    stage({
      name: 'quartz centre',
      durationYears: 4_500,
      durationSrc: DUR,
      phases: ['quartz'],
      temperatureC: ramp(145, 134, 'Gotze2023 p.34 (homogenization in agate quartz 134 to 186 °C; site minima 134, 157 and 177 °C are minimum trapping temperatures, MEASURED), the path inside that range is a sim choice'),
      silicaPpm: flat(380, 'sim choice (above quartz, below amorphous solubility)'),
      redox: flat(0.5, 'sim choice'),
      fluid: QUARTZ_FLUID,
    }),
  ],
};
