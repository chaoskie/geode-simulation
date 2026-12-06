// Pure chemistry functions. Every formula cites docs/research/formation.md.

export const SIO2_G_PER_MOL = 60.08;
const R = 8.314462618; // J/(mol K)
const toK = (tC: number) => tC + 273.15;

/** Quartz solubility in pure water, ppm SiO2 (mg/kg). Rimstidt 1997: log m = -1107.12/T - 0.0254, 0 to 300 °C. */
export function quartzSolubilityPpm(tC: number): number {
  const logM = -1107.12 / toK(tC) - 0.0254;
  return 10 ** logM * SIO2_G_PER_MOL * 1000;
}

const vantHoffAmorphousPpm = (tC: number) => {
  const logK = -2.7 - (15950 / (R * Math.LN10)) * (1 / toK(tC) - 1 / 298.15);
  return 10 ** logK * SIO2_G_PER_MOL * 1000;
};

/** Fournier and Rowe 1977, eq. 2 (along the vapour-pressure curve, 0 to 250 °C): log C = -731/T + 4.52, C in mg/kg. */
const fournierRoweAmorphousPpm = (tC: number) => 10 ** (-731 / toK(tC) + 4.52);

/** Up to this temperature the van't Hoff law is used unchanged (it is within 15 % of the data up to here). */
export const AMORPHOUS_JOIN_C = 75;
/** The correction factor eases from its join value to 1 (the absolute Fournier and Rowe curve) by this temperature. */
export const AMORPHOUS_BLEND_END_C = 150;

/**
 * Amorphous silica solubility, ppm SiO2, valid to about 250 °C.
 * Up to 75 °C: van't Hoff from log K = -2.70 at 25 °C and ΔH°r = 15.95 kJ/mol (Gunnarsson and Arnórsson 2000),
 * unchanged. Above: Fournier and Rowe 1977 (docs/research/pressure-temperature.md section 1) times a factor that
 * starts at vH(75)/FR(75) (1.147, so the curve is continuous) and eases to 1 by 150 °C with a smoothstep, so
 * from 150 °C the law is the absolute Fournier and Rowe curve, which the Gunnarsson and Arnórsson polynomial
 * confirms within 6 % to 250 °C. A plain rescale would stay 15 to 20 % above both sources at 200 to 250 °C.
 */
export function amorphousSilicaSolubilityPpm(tC: number): number {
  if (tC <= AMORPHOUS_JOIN_C) return vantHoffAmorphousPpm(tC);
  const k = vantHoffAmorphousPpm(AMORPHOUS_JOIN_C) / fournierRoweAmorphousPpm(AMORPHOUS_JOIN_C);
  const x = Math.min(1, (tC - AMORPHOUS_JOIN_C) / (AMORPHOUS_BLEND_END_C - AMORPHOUS_JOIN_C));
  const w = x * x * (3 - 2 * x);
  return fournierRoweAmorphousPpm(tC) * (k + (1 - k) * w);
}

/** Silica precipitation rate constant k- in s^-1 (Rimstidt and Barnes 1980): log k- = -0.707 - 2598/T. */
export function precipitationRateConstant(tC: number): number {
  return 10 ** (-0.707 - 2598 / toK(tC));
}

/** Rate constant relative to 25 °C. The absolute units are uncertain, so the sim uses this ratio. */
export function relativeRate(tC: number): number {
  return precipitationRateConstant(tC) / precipitationRateConstant(25);
}

/** Arrhenius rate factor relative to 25 °C for an activation energy in kJ/mol (Rimstidt and Barnes 1980: 49.8). */
export function arrheniusFactor(tC: number, eaKJ = 49.8): number {
  return Math.exp(((-eaKJ * 1000) / R) * (1 / toK(tC) - 1 / 298.15));
}

export type Regime ='none' | 'quartz' | 'chalcedony' | 'opal';

/**
 * Sunagawa-style growth regime from saturation ratios (formation.md section 3).
 * opalThreshold: S_am above which opal-CT forms instead of chalcedony (uncertain, tunable).
 */
export function growthRegime(cPpm: number, tC: number, opalThreshold = 3): Regime {
  const sAm = cPpm / amorphousSilicaSolubilityPpm(tC);
  if (sAm > opalThreshold) return 'opal';
  if (sAm > 1) return 'chalcedony';
  if (cPpm / quartzSolubilityPpm(tC) > 1) return 'quartz';
  return 'none';
}

/** Liquid water density in kg/m^3 at 1 atm, Kell 1975, valid 0 to 150 °C. */
export function waterDensity(tC: number): number {
  const t = tC;
  return (
    (999.83952 + 16.945176 * t - 7.9870401e-3 * t ** 2 - 46.170461e-6 * t ** 3 + 105.56302e-9 * t ** 4 - 280.54253e-12 * t ** 5) /
    (1 + 16.87985e-3 * t)
  );
}

/** Volume fraction of the vapour bubble in water sealed at trapC and cooled to roomC (rigid cavity). */
export function enhydroBubbleFraction(trapC: number, roomC = 20): number {
  return Math.max(0, 1 - waterDensity(trapC) / waterDensity(roomC));
}
