// Pure chemistry functions. Every formula cites docs/research/formation.md.

export const SIO2_G_PER_MOL = 60.08;
const R = 8.314462618; // J/(mol K)
const toK = (tC: number) => tC + 273.15;

/** Quartz solubility in pure water, ppm SiO2 (mg/kg). Rimstidt 1997: log m = -1107.12/T - 0.0254, 0 to 300 °C. */
export function quartzSolubilityPpm(tC: number): number {
  const logM = -1107.12 / toK(tC) - 0.0254;
  return 10 ** logM * SIO2_G_PER_MOL * 1000;
}

/**
 * Amorphous silica solubility, ppm SiO2. van't Hoff from log K = -2.70 at 25 °C and ΔH°r = 15.95 kJ/mol
 * (Gunnarsson and Arnórsson 2000). Good to about 75 °C; overestimates by 15 to 20 % near 100 °C.
 */
export function amorphousSilicaSolubilityPpm(tC: number): number {
  const logK = -2.7 - (15950 / (R * Math.LN10)) * (1 / toK(tC) - 1 / 298.15);
  return 10 ** logK * SIO2_G_PER_MOL * 1000;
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
