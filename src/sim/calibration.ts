// Time calibration: from the Rimstidt and Barnes rate constant to a growth velocity in cm per year.
// The derivation and every assumption are in docs/sim-model.md.

import { arrheniusFactor, precipitationRateConstant, SIO2_G_PER_MOL } from './chemistry';
import type { ParamValues } from './params';

/** Molar volume of quartz, cm^3/mol (2.65 g/cm^3). */
export const QUARTZ_MOLAR_VOLUME_CM3 = SIO2_G_PER_MOL / 2.65;
/** Reference driving force: the excess over saturation that the velocity scale is quoted at, ppm SiO2. */
export const REF_DRIVE_PPM = 120;
const SECONDS_PER_YEAR = 3.15576e7;

/**
 * Literal growth velocity at 25 °C for REF_DRIVE_PPM of excess silica, in cm/yr, taking k- (formation.md, 3.8e-10 at
 * 25 °C) as a flux coefficient in mol m^-2 s^-1 per (mol/kg): J = k- * dm, v = J * Vm. The units of k- are uncertain
 * (formation.md section 3), so this is an order-of-magnitude anchor, not a prediction.
 */
export function literalVelocity25CmPerYear(): number {
  const dm = REF_DRIVE_PPM / SIO2_G_PER_MOL / 1000; // mol/kg
  const flux = precipitationRateConstant(25) * dm; // mol m^-2 s^-1
  const vMetresPerSecond = flux * (QUARTZ_MOLAR_VOLUME_CM3 * 1e-6); // m/s
  return vMetresPerSecond * 100 * SECONDS_PER_YEAR;
}

/** Calibrated fibrous growth velocity, cm/yr, at temperature tC for a driving force of REF_DRIVE_PPM. */
export function referenceVelocityCmPerYear(p: Pick<ParamValues, 'rateScale' | 'activationEnergyKJ'>, tC: number): number {
  return p.rateScale * literalVelocity25CmPerYear() * arrheniusFactor(tC, p.activationEnergyKJ);
}

/** Growth in cells per step for a driving force of REF_DRIVE_PPM (layers: factor 1, faceted quartz: quartzRateFactor). */
export function cellsPerStep(p: Pick<ParamValues, 'rateScale' | 'activationEnergyKJ' | 'yearsPerStep'>, tC: number, cellCm: number): number {
  return (referenceVelocityCmPerYear(p, tC) * p.yearsPerStep) / cellCm;
}
