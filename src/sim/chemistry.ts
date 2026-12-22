// Pure chemistry functions. Every formula cites docs/research/formation.md (or docs/research/pressure-temperature.md).

import { WATER_MAX_BAR, WATER_MAX_C, WATER_MIN_C, liquidVolumeCm3PerG, saturationPressureBar } from './water';

export const SIO2_G_PER_MOL = 60.08;
const R = 8.314462618; // J/(mol K)
const toK = (tC: number) => tC + 273.15;

/** Quartz solubility in pure water, ppm SiO2 (mg/kg). Rimstidt 1997: log m = -1107.12/T - 0.0254, 0 to 300 °C. */
export function quartzSolubilityPpm(tC: number): number {
  const logM = -1107.12 / toK(tC) - 0.0254;
  return 10 ** logM * SIO2_G_PER_MOL * 1000;
}

/**
 * log10 of the molality of quartz from Fournier and Potter 1982 (docs/research/pressure-temperature.md section 2),
 * T in K and V the specific volume of water in cm^3/g: log m = A + B log V + C (log V)^2. The constant of A is
 * negative (-4.66206): the secondary copy prints a plus sign, which gives log m = +5.4 at 25 C; the minus sign
 * agrees with Manning 1994 and Rimstidt 1997. Used only as a ratio, never as an absolute value.
 */
function fournierPotterLogM(tK: number, v: number): number {
  const a = -4.66206 + 0.0034063 * tK + 2179.7 / tK - 1.1292e6 / tK ** 2 + 1.3543e8 / tK ** 3;
  const b = -0.001418 * tK - 806.97 / tK;
  const c = 3.9465e-4 * tK;
  const lv = Math.log10(v);
  return a + b * lv + c * lv * lv;
}

/**
 * Quartz solubility ppm SiO2 at temperature tC and fluid pressure pBar: Rimstidt(T) times the Fournier and Potter
 * ratio FP(T, V(T, P)) / FP(T, V(T, Psat)). The pressure is raised to at least Psat(T) (below it the liquid is
 * not stable), and at Psat the result is Rimstidt's value exactly. Temperature is clamped to 0..350 C and pressure
 * to 1000 bar for the ratio. Amorphous silica has no pressure term: the research gives only two points (the
 * Fournier and Rowe 1977 curves along saturation and at 1034 bar), not a form that can be applied between them.
 */
export function quartzSolubilityAtPressurePpm(tC: number, pBar: number): number {
  const base = quartzSolubilityPpm(tC);
  const tc = Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, tC));
  const psat = saturationPressureBar(tc);
  const p = Math.min(WATER_MAX_BAR, pBar);
  if (!(p > psat)) return base;
  const tK = toK(tc);
  return base * 10 ** (fournierPotterLogM(tK, liquidVolumeCm3PerG(tc, p)) - fournierPotterLogM(tK, liquidVolumeCm3PerG(tc, psat)));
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
 * sCrit: S_am above which the fluid makes a sol and opal forms instead of chalcedony (fluid.ts solNucleationThreshold).
 */
export function growthRegime(cPpm: number, tC: number, sCrit: number): Regime {
  const sAm = cPpm / amorphousSilicaSolubilityPpm(tC);
  if (sAm > sCrit) return 'opal';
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
