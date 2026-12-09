// Render-side look parameters (colours, absorption, thresholds). These are the "look loop" knobs of docs/design.md:
// they never touch simulation state. Colours are linear RGB.
export type RGB = [number, number, number];

export interface Look {
  /** Exterior rind colours (two tones that vary over the surface). */
  exteriorA: RGB;
  exteriorB: RGB;
  /** Rust coloured iron stain on the rind. */
  rust: RGB;
  celadonite: RGB;
  host: RGB;
  /** Amethyst absorption per cm at full Fe*dose (docs/research/rendering.md 1.2, estimates), and a gain on top. */
  amethystSigma: RGB;
  amethystGain: number;
  /**
   * Iron share (fraction of 125 ppm) where the amethyst colour centres start and where they are fully effective: quartz with
   * less iron stays colourless (RPC2013). The Cycles reference has no threshold (issue 29), the photos of a colourless quartz
   * geode need one, so it is a look knob: about 9 .. 21 ppm for every preset (0.07 .. 0.17 of the Fe scale).
   */
  amethystFeLo: number;
  amethystFeHi: number;
  smokySigma: RGB;
  smokyGain: number;
  /** Agate band colours: clear chalcedony and milky white. */
  bandClear: RGB;
  bandMilky: RGB;
  /** Depth in cm of the short absorption march into the agate on a cut face. */
  agateDepthCm: number;
  /**
   * Gain on the radiance of the agate (chalcedony) layers of a cut face. The two-flux layering gives the inner white band a
   * luminance 1.6 times that of the same band in Cycles (L* 64 against 55), and the photos of the Moroccan geode prefer it
   * darker too; 1 = as computed. Estimate, 0.6 .. 1.
   */
  agateGain: number;
  exposure: number;
  /** White balance of the presented frame, 0 = neutral; 0.1 lifts red by 10 % and lowers blue by 10 % (cream white of a warm lit photo). Optional, default 0. */
  warmth?: number;
  /** Saturation applied before tone mapping (AgX desaturates), 1 = unchanged. */
  saturation: number;
  /** Strength of the extra glints on crystal facets. */
  sparkle: number;
  /**
   * Diffuse light scattered by flaws inside colourless quartz (milky body), 0 = flawless glass. Estimate, 0.05 .. 0.4.
   * Coloured amethyst zones keep a third of it: the sugary colourless quartz is milky, the amethyst tips are clear.
   */
  crystalMilk: number;
  /**
   * Calcite crystals (exact rhombohedra and scalenohedra). Absorption per cm of a pale honey crystal (blue absorbed most),
   * estimate, each channel 0 .. 0.5 (weak: the crystal stays near colourless).
   */
  calciteSigma: RGB;
  /** Mean refractive index used for refraction, 1.486 (n_e) .. 1.658 (n_o); default (2 n_o + n_e) / 3 = 1.60. */
  calciteIor: number;
  /** Cleavage and inclusion scatter of calcite (slightly milky body), same scale as crystalMilk, 0 .. 0.6, estimate. */
  calciteMilk: number;
  /**
   * Ferroan calcite: how much of the absorption of `calciteSigma` the iron poor crystals lose, 0 .. 1 (optional, default 0 = every
   * crystal has the colour of `calciteSigma`, as before). At g the crystals without iron have (1 - g) of it and the strongly ferroan
   * ones (62 ppm Fe and more at the crystal surface, ramp from 10 ppm) all of it: white spar first, then yellow (Hendry 2006).
   */
  calciteFeGain?: number;
  background: RGB;
  /** Exterior bump and knob strength, 0 .. 1. */
  exteriorRough: number;
  /** Fibrous calcite colours and fibre texture; DEFAULT_FIBROUS when absent. */
  fibrous?: FibrousLook;
}

/**
 * Fibrous calcite (material FibrousCalcite, the brown septa of a septarian nodule, docs/research/presets.md section 8). Optional on
 * a Look: a look without it uses DEFAULT_FIBROUS. Colours are linear RGB estimates read from ref-38: honey where the fluid carried
 * little iron, dark brown where it carried much; the timeline Fe at the born time sets the mix.
 */
export interface FibrousLook {
  /** Colour of the iron poor fibrous calcite (honey). */
  pale: RGB;
  /** Colour where the fluid carried much iron (brown). */
  brown: RGB;
  /** Contrast of the fibre streaks, 0 (none) .. 1. */
  fibreContrast: number;
  /** Fibre noise frequency across the fibres, per cm. */
  fibreFreq: number;
}
export const DEFAULT_FIBROUS: FibrousLook = { pale: [0.62, 0.36, 0.06], brown: [0.26, 0.09, 0.015], fibreContrast: 0.6, fibreFreq: 24 };

export const LOOKS: Record<string, Look> = {
  parana: {
    exteriorA: [0.2, 0.135, 0.085],
    exteriorB: [0.3, 0.27, 0.19],
    rust: [0.42, 0.2, 0.08],
    celadonite: [0.09, 0.13, 0.1],
    host: [0.12, 0.105, 0.09],
    amethystSigma: [0.7, 2.6, 0.45],
    amethystGain: 7,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.4, 0.5, 0.72],
    bandMilky: [0.93, 0.93, 0.94],
    agateDepthCm: 0.55,
    agateGain: 0.8,
    exposure: 1.0,
    warmth: 0,
    saturation: 1.2,
    sparkle: 3.0,
    crystalMilk: 0.15,
    calciteSigma: [0.01, 0.02, 0.06],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.8,
  },
  // Quartz geode (keokuk type): colourless, milky quartz (little iron, so a low amethyst gain). It keeps the warm tan host of
  // its photos: the grey basalt host of the parana look raised its image distance by about 2 % (hillclimb/log-look.md, cycle 18).
  quartz: {
    exteriorA: [0.2, 0.135, 0.085],
    exteriorB: [0.3, 0.27, 0.19],
    rust: [0.42, 0.2, 0.08],
    celadonite: [0.09, 0.13, 0.1],
    host: [0.18, 0.15, 0.09],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 6,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.4, 0.5, 0.72],
    bandMilky: [0.93, 0.93, 0.94],
    agateDepthCm: 0.55,
    agateGain: 1.0,
    exposure: 1.0,
    warmth: 0.12,
    saturation: 1.12,
    sparkle: 1.8,
    crystalMilk: 0.4,
    calciteSigma: [0.03, 0.09, 0.28],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.8,
  },
  // Keokuk (ref-13 exterior, ref-16, ref-19): cream to orange-tan, grey-tan dolomitic mudstone rind, blue-grey and white chalcedony, colourless
  // to white quartz. Warmer and greyer than the plain quartz look: the rind is olive-grey in ref-16, the outside orange-tan in ref-13.
  keokuk: {
    exteriorA: [0.5, 0.3, 0.15],
    exteriorB: [0.62, 0.45, 0.28],
    rust: [0.5, 0.24, 0.09],
    celadonite: [0.12, 0.14, 0.1],
    host: [0.13, 0.115, 0.075],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 3,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.5, 0.56, 0.7],
    bandMilky: [0.93, 0.93, 0.93],
    agateDepthCm: 0.4,
    agateGain: 1.0,
    exposure: 1.0,
    warmth: 0.28,
    saturation: 1.1,
    sparkle: 1.8,
    crystalMilk: 0.55,
    calciteSigma: [0.1, 0.18, 0.4],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.95,
  },
  // Celestine (ref-14): a pale grey-white marly crust outside and around the cavity, a white crust of lining, then pale sky-blue spears.
  // The blue itself is the celestine row of the optics table (minerals.ts), not a look knob; only the rock and the lining are set here.
  celestine: {
    exteriorA: [0.5, 0.48, 0.44],
    exteriorB: [0.62, 0.6, 0.55],
    rust: [0.4, 0.24, 0.12],
    celadonite: [0.12, 0.14, 0.1],
    host: [0.52, 0.5, 0.46],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 0,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 0,
    bandClear: [0.8, 0.84, 0.88],
    bandMilky: [0.93, 0.93, 0.92],
    agateDepthCm: 0.3,
    agateGain: 1.0,
    exposure: 1.0,
    warmth: 0,
    saturation: 1.1,
    sparkle: 1.6,
    crystalMilk: 0.3,
    calciteSigma: [0.03, 0.09, 0.28],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.9,
  },
  morocco: {
    exteriorA: [0.6, 0.3, 0.16],
    exteriorB: [0.72, 0.44, 0.28],
    rust: [0.5, 0.2, 0.08],
    celadonite: [0.16, 0.28, 0.15],
    host: [0.58, 0.28, 0.14],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 8,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.6, 0.66, 0.78],
    bandMilky: [0.95, 0.93, 0.9],
    // 1 cm: the milky bands of this agate pass light that deep, and the two-flux march needs that depth to colour the pale bands with
    // the red ones under them as Cycles does (Cycles distance 0.085 to 0.066, issue 29); the gain keeps the photo's darker agate
    agateDepthCm: 1.0,
    agateGain: 0.6,
    exposure: 1.0,
    warmth: 0,
    saturation: 1.12,
    sparkle: 3.0,
    crystalMilk: 0.02,
    calciteSigma: [0.03, 0.09, 0.28],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.8,
  },
  // Thunderegg (ref-26, ref-30, ref-27): red-brown to pinkish rhyolite, clear blue-grey and white chalcedony, a pale druse centre.
  thunderegg: {
    exteriorA: [0.24, 0.11, 0.07],
    exteriorB: [0.42, 0.28, 0.2],
    rust: [0.5, 0.2, 0.08],
    celadonite: [0.16, 0.2, 0.14],
    host: [0.3, 0.1, 0.06],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 4,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.07, 0.1, 0.17],
    bandMilky: [0.92, 0.92, 0.93],
    agateDepthCm: 0.4,
    agateGain: 1,
    exposure: 1.0,
    warmth: 0.05,
    saturation: 1.1,
    sparkle: 1.6,
    crystalMilk: 0.3,
    calciteSigma: [0.03, 0.09, 0.28],
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.9,
  },
  // Septarian (ref-38, ref-32): grey ferroan calcite body, mid-brown mudstone rind, yellow-amber calcite spar. The brown fibrous fringe colour
  // comes from the fibrous calcite renderer (issue 40); host and exterior are set here.
  septarian: {
    exteriorA: [0.12, 0.1, 0.085],
    exteriorB: [0.26, 0.21, 0.16],
    rust: [0.42, 0.2, 0.07],
    celadonite: [0.16, 0.2, 0.14],
    host: [0.12, 0.08, 0.075],
    amethystSigma: [1.4, 2.6, 0.45],
    amethystGain: 4,
    amethystFeLo: 0.07,
    amethystFeHi: 0.17,
    smokySigma: [0.7, 1.0, 1.4],
    smokyGain: 1.0,
    bandClear: [0.14, 0.19, 0.28],
    bandMilky: [0.92, 0.92, 0.93],
    agateDepthCm: 0.4,
    agateGain: 1,
    exposure: 1.0,
    warmth: 0.15,
    saturation: 1.1,
    sparkle: 1.6,
    crystalMilk: 0.3,
    calciteSigma: [0.03, 0.17, 0.5],
    calciteFeGain: 0, // the mechanism works, but at 0.4 and 0.85 the cut centre turns cool grey-white without a visible white ring (look 0.2831, 0.2865 vs 0.2807 at 0); revisit when the spar shows as a zoned cut
    calciteIor: 1.6,
    calciteMilk: 0.4,
    background: [0.0015, 0.0015, 0.002],
    exteriorRough: 0.6,
    fibrous: { pale: [0.5, 0.26, 0.04], brown: [0.17, 0.06, 0.01], fibreContrast: 0.6, fibreFreq: 24 },
  },
};

/** Look of the septarian test volume (testVolume.ts): the morocco look with a dark grey mudstone host (ref-38). */
export const SEPTARIAN_LOOK: Look = { ...LOOKS.morocco, host: [0.07, 0.065, 0.06] };
