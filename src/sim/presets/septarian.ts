// Septarian concretion (Jurassic British type, Hendry 2006, Pratt 2001, Paxton 2021): a ferroan calcite body cut by many thin
// shrinkage septa into polygonal blocks around a wide central void; the septa are lined with brown fibrous calcite that closes the thin
// outer ones, then yellow sparry calcite grows on the walls and leaves an open void in the centre on some seeds.
// Values follow docs/research/presets.md section 8. "sim choice" = no source gives a number. The body cementation and the rupture are
// pre-history: the crack generator writes the cracked body at t = 0 (docs/sim-model.md, "Crack cavity").

import { flat, ramp, stage, type Preset } from './types';

const DUR = 'presets.md section 8 (relative duration, sim choice)';
const COOL = 'Paxton2021 (9 to 19 °C for the body and early cements)';

export const septarian: Preset = {
  id: 'septarian',
  label: 'Septarian',
  description: 'Grey ferroan calcite concretion cut into polygonal blocks by thin septa: brown fibrous calcite on the walls, then yellow calcite spar filling the wide centre.',
  provisional: true,
  end: 'drain',
  params: {
    yearsPerStep: 1000,
    calciteNucleation: 0.02, // sparse spar points on the fringe (sim choice)
    calciteSpacingCm: 0.5,
  },
  cavity: {
    boxCm: 20,
    nodule: { radiiCm: [8, 8, 8], bumpAmp: 0.03, bumpFreq: 2 },
    cavity: {
      shape: 'crack',
      radiiCm: [7.1, 7.1, 7.1],
      noiseAmp: 0.04,
      noiseFreq: 4,
      crack: {
        // many thin radial septa (16 sectors, 30 % of the boundaries open) plus a block network of 44 Voronoi cells (sim choices: ref-38
        // shows tens of polygonal blocks), a wide polygonal centre, two partial shells
        partition: { random: 16 },
        widthCm: 0.2,
        taperExp: 1,
        reachFrac: 0.99,
        coreRadiusCm: 2.4,
        coreFaceCm: 3.2,
        coreWobble: 0.3,
        openFrac: 0.3,
        jitter: 0.35,
        blocks: { count: 130, widthCm: 0.5, taperExp: 0.35, minWidthCm: 0.2 }, // wider septa as in ref-38 (variant s2 of the geometry round)
        shells: [
          { radiusFrac: 0.5, widthCm: 0.3 },
          { radiusFrac: 0.68, widthCm: 0.25 },
        ],
        ribAmp: 0.3,
        ribW: 0.8,
      },
    },
  },
  stages: [
    stage({
      name: 'fibrous fringe',
      durationYears: 45_000,
      durationSrc: DUR,
      phases: ['calciteFringe'],
      temperatureC: flat(15, COOL),
      silicaPpm: flat(0, 'none (carbonate stage)'),
      calcite: flat(0.5, 'Hendry2006 (brown fibrous calcite fringe), sim choice drive'),
      fePpm: ramp(15, 90, 'Hendry2006 (the Fe and d13C of the brown fibrous calcite rise through the fringe), sim choice amounts: pale honey at the wall to dark brown at the inner edge, ref-38'),
    }),
    stage({
      name: 'white calcite',
      durationYears: 65_000,
      durationSrc: DUR,
      phases: ['calcite'],
      calciteSubstrate: 'wall',
      calciteHabit: 'scalenohedron',
      temperatureC: flat(15, COOL),
      silicaPpm: flat(0, 'none (carbonate stage)'),
      calcite: flat(0.5, 'Hendry2006 (calcite after the fringe), photo:ref-38 (white calcite between the brown fringe and the yellow spar), sim choice drive'),
      fePpm: flat(4, 'Hendry2006 (only the later spar is named strongly ferroan, so the first generation is low in Fe), photo:ref-38 (white), sim choice amount'),
    }),
    stage({
      name: 'yellow spar',
      durationYears: 72_000,
      durationSrc: DUR,
      phases: ['calcite'],
      calciteSubstrate: 'wall',
      calciteHabit: 'scalenohedron',
      temperatureC: flat(15, COOL + '; the spar sits at the body temperature because at 30 °C the spar closes the centre on every seed (sim choice, Paxton2021 gives up to 43 °C)'),
      silicaPpm: flat(0, 'none (carbonate stage)'),
      calcite: flat(0.5, 'Hendry2006 (yellow ferroan sparry calcite), sim choice drive'),
      fePpm: ramp(30, 90, 'Hendry2006 (strongly ferroan yellow sparry calcite), sim choice amounts'),
    }),
  ],
};
