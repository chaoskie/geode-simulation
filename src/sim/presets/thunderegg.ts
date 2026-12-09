// Thunderegg (rhyolite lithophysa, Oregon and Saxony type): a star-shaped crack cavity on a dodecahedral partition in a rhyolite
// nodule, filled in three stages: opal rim, banded chalcedony with water-level bands, quartz in the void that is left.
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

// Fluid chemistry (issue 52, src/sim/fluid.ts): presets.md section 4 has no salinity or pH data ("late-magmatic/meteoric mixing suggests
// low salinity", uncertain). Both values are labelled proxies. pH 7: the default of the sol threshold, inside the pH 5.7 to 7.3 that
// Weres1980 measured. Na: 0.2 wt% NaCl eq., the parent water of a boiling geothermal system of mixed magmatic and meteoric origin
// (SC1994, docs/research/veins-vugs.md section 6), an analogue for "low salinity".
const FLUID: FluidChemistry = {
  pH: { pts: [[0, 7], [1, 7]], src: 'PROXY: no pH data (presets.md section 4); default of the sol threshold, docs/research/opal-banding-thresholds.md 4.1', uncertain: true },
  naMM: { pts: [[0, naFromNaclWtPct(0.2)], [1, naFromNaclWtPct(0.2)]], src: 'PROXY: SC1994 parent water 0.2 wt% NaCl eq. (veins-vugs.md section 6, pp.361, 393), analogue for the low salinity of presets.md section 4', uncertain: true },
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
    // gravity layering: strong, and it must act at S_am of about 1.6 (the silica cap of 1000 ppm at 150 °C): threshold at the range
    // minimum, a narrow ramp. Water-level bands need the sol to settle (Gotze2020, sim choice)
    gravityLayering: 0.9, gravityThreshold: 1.5, gravityRamp: 0.1,
    // opal-CT needs S_am above this; at 120 °C and 1000 ppm S_am is 2.08, so the threshold sits at the range minimum
    opalThreshold: 2,
    // supply: the hot rate outruns the wall recharge, so silica supply limits the fill; the range maximum is used (sim choice)
    rechargePerKyr: 5,
    // flat bands (issue 52 round 2): slopes and walls withhold 90 % of their deposit, sinks gain 3x (docs/sim-model.md, Water-level bands)
    settleWallDamp: 0.9, settleStrength: 3,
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
      durationYears: 300,
      durationSrc: DUR,
      phases: ['opal'],
      // Staples1965 and Gotze2023 put the rim above 150 °C, but opal-CT needs S_am above the opalThreshold range minimum of 2 and
      // at 150 °C and below the 1000 ppm cap S_am is at most 1.6: the rim is a cooler pulse (sim choice, docs/sim-model.md)
      temperatureC: flat(118, 'Gotze2023 (above 150 °C) not reachable, sim choice (S_am above 2 needs T below 128 °C)'),
      silicaPpm: flat(1000, 'sim choice (cap)'),
      fePpm: flat(20, 'Staples1965 (Fe oxyhydroxide traces)'),
      mnPpm: flat(50, 'Staples1965 (Fe and Mn oxides darken the wall layer), photo:ref-26 (near black band along the wall), sim choice amount'),
      pigment: flat(0.15, 'Staples1965 (Fe oxyhydroxide traces)'),
      redox: flat(0.6, 'sim choice'),
      fluid: FLUID,
    }),
    stage({
      name: 'banded chalcedony',
      durationYears: 30_000, // was 21_850, 19_650, 36_000, 33_000 (robust seeds round: 33 kyr closed the quartz centre on seed 5, hillclimb/log.md)
      durationSrc: DUR,
      phases: ['chalcedony'],
      levelBands: true, // issue 52: settled silica fills the lobe floors flat (docs/sim-model.md, "Water-level bands")
      temperatureC: flat(152, 'Gotze2023 (about 150-190 °C), Gotze2016 (snippet); low end so that S_am stays above the gravity threshold'),
      silicaPpm: flat(1000, 'sim choice (cap)'),
      fePpm: flat(40, 'Staples1965 (Fe gives moss, red and yellow)'),
      mnPpm: track('Staples1965 (Fe and Mn oxides in the first layers), photo:ref-26 (the dark band is 2 to 3 mm thick, in ref-26 a few percent of the lobe radius), sim choice amount', [0, 50], [0.14, 50], [0.22, 0], [1, 0]),
      pigment: flat(0.1, 'Staples1965 (little Fe: ref-26 bands are blue-grey and white, ochre only in traces)'),
      redox: flat(0.5, 'sim choice'),
      fluid: FLUID,
      pulse: { periodYears: 4_000, duty: 0.5, low: 0.05, edge: 0.15, jitter: 0.5, ampJitter: 0.4, pigmentOnPulse: true, src: 'Staples1965 (Liesegang rings and bands), sim choice' },
      oscillator: { ratePerKyr: 0.8, threshold: 0.95, reset: 0.7, jitter: 0.25, src: 'Wang1990, Heaney1995 (threshold-relaxation oscillator), sim choice rate' },
    }),
    stage({
      name: 'white chalcedony',
      durationYears: 2_600, // was 1_500: the white band is nearly the same on every seed, the banded stage is not, so more white takes the excess that left seed 6 a quartz centre of over 0.45
      durationSrc: DUR,
      phases: ['chalcedony'],
      temperatureC: flat(152, 'as the banded chalcedony stage'),
      silicaPpm: flat(1000, 'sim choice (cap)'),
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
      temperatureC: ramp(145, 130, 'Gotze2023 (150 °C or lower), sim choice'),
      silicaPpm: flat(380, 'sim choice (above quartz, below amorphous solubility)'),
      redox: flat(0.5, 'sim choice'),
      fluid: FLUID,
    }),
  ],
};
