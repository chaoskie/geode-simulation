// Water properties from IAPWS-IF97 (IAPWS R7-97(2012), Revised Release on the Industrial Formulation 1997), pure
// and CPU only. Region 4 (saturation pressure) and region 1 (compressed liquid, specific volume) are enough for the
// depth and pressure work. Coefficients are copied from docs/research/pressure-temperature.md section 3, which took
// them from the release; the release's own test values are in tests/pressure.test.ts.

const KELVIN = 273.15;

/** Region 4, Table 34 of the release. */
const N4: number[] = [
  0.11670521452767e4, -0.72421316703206e6, -0.17073846940092e2, 0.12020824702470e5, -0.32325550322333e7,
  0.14915108613530e2, -0.48232657361591e4, 0.40511340542057e6, -0.23855557567849, 0.65017534844798e3,
];

/** Saturation pressure of water in MPa, eqs. (29b) and (30), for 273.15 K <= T <= 647.096 K (the release allows the extrapolation down from the triple point). */
export function saturationPressureMPa(tK: number): number {
  const th = tK + N4[8] / (tK - N4[9]);
  const a = th * th + N4[0] * th + N4[1];
  const b = N4[2] * th * th + N4[3] * th + N4[4];
  const c = N4[5] * th * th + N4[6] * th + N4[7];
  return (2 * c / (-b + Math.sqrt(b * b - 4 * a * c))) ** 4;
}

/** Saturation pressure in bar at tC degrees Celsius. */
export const saturationPressureBar = (tC: number): number => saturationPressureMPa(tC + KELVIN) * 10;

/** Region 1, Table 2 of the release: exponents I, J and coefficients n for i = 1 to 34. */
const R1_I: number[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2,
  2, 2, 3, 3, 3, 4, 4, 4, 5, 8, 8, 21, 23, 29, 30, 31, 32,
];
const R1_J: number[] = [
  -2, -1, 0, 1, 2, 3, 4, 5, -9, -7, -1, 0, 1, 3, -3, 0, 1,
  3, 17, -4, 0, 6, -5, -2, 10, -8, -11, -6, -29, -31, -38, -39, -40, -41,
];
const R1_N: number[] = [
  0.14632971213167, -0.84548187169114, -0.37563603672040e1, 0.33855169168385e1,
  -0.95791963387872, 0.15772038513228, -0.16616417199501e-1, 0.81214629983568e-3,
  0.28319080123804e-3, -0.60706301565874e-3, -0.18990068218419e-1, -0.32529748770505e-1,
  -0.21841717175414e-1, -0.52838357969930e-4, -0.47184321073267e-3, -0.30001780793026e-3,
  0.47661393906987e-4, -0.44141845330846e-5, -0.72694996297594e-15, -0.31679644845054e-4,
  -0.28270797985312e-5, -0.85205128120103e-9, -0.22425281908000e-5, -0.65171222895601e-6,
  -0.14341729937924e-12, -0.40516996860117e-6, -0.12734301741641e-8, -0.17424871230634e-9,
  -0.68762131295531e-18, 0.14478307828521e-19, 0.26335781662795e-22, -0.11947622640071e-22,
  0.18228094581404e-23, -0.93537087292458e-25,
];

const R_KJ_PER_KG_K = 0.461526;

/**
 * Specific volume of liquid water in m^3/kg, region 1 (eq. 7 and Table 3): v = (R T / p) pi gamma_pi.
 * Valid for 273.15 K <= T <= 623.15 K and psat(T) <= p <= 100 MPa. Below psat the liquid is metastable and the
 * formula does not apply; callers clamp the pressure to at least the saturation pressure.
 */
export function liquidVolumeM3PerKg(tK: number, pMPa: number): number {
  const pi = pMPa / 16.53, tau = 1386 / tK;
  let gp = 0;
  for (let i = 0; i < 34; i++) {
    const ii = R1_I[i];
    if (ii === 0) continue; // the I = 0 terms vanish in the pressure derivative
    gp -= R1_N[i] * ii * (7.1 - pi) ** (ii - 1) * (tau - 1.222) ** R1_J[i];
  }
  return (R_KJ_PER_KG_K * tK * pi * gp) / (pMPa * 1000);
}

/** Specific volume of liquid water in cm^3/g at tC degrees Celsius and pBar bar (region 1). */
export const liquidVolumeCm3PerG = (tC: number, pBar: number): number => liquidVolumeM3PerKg(tC + KELVIN, pBar / 10) * 1000;

/** Range the pressure correction is evaluated in; inputs outside are clamped (region 1 ends at 350 °C here and 1000 bar). */
export const WATER_MIN_C = 0;
export const WATER_MAX_C = 350;
export const WATER_MAX_BAR = 1000;

/**
 * Saturation temperature in K for a pressure in MPa, the backward equation (31) of the release (Region 4, same Table 34
 * coefficients as the saturation pressure): beta = p^(1/4), E = beta^2 + n3 beta + n6, F = n1 beta^2 + n4 beta + n7,
 * G = n2 beta^2 + n5 beta + n8, D = 2 G / (-F - sqrt(F^2 - 4 E G)), T = (n10 + D - sqrt((n10 + D)^2 - 4 (n9 + n10 D))) / 2.
 * Valid for 611.213 Pa <= p <= 22.064 MPa; the release's test values are in tests/boiling.test.ts. The equation
 * was written from the release's form, so its inverse relation to `saturationPressureMPa` is also tested.
 */
export function saturationTemperatureK(pMPa: number): number {
  const beta = Math.sqrt(Math.sqrt(pMPa));
  const e = beta * beta + N4[2] * beta + N4[5];
  const f = N4[0] * beta * beta + N4[3] * beta + N4[6];
  const g = N4[1] * beta * beta + N4[4] * beta + N4[7];
  const d = (2 * g) / (-f - Math.sqrt(f * f - 4 * e * g));
  return (N4[9] + d - Math.sqrt((N4[9] + d) ** 2 - 4 * (N4[8] + N4[9] * d))) / 2;
}

/** Boiling point in degrees Celsius at pBar bar. */
export const boilingPointC = (pBar: number): number => saturationTemperatureK(pBar / 10) - KELVIN;

/**
 * Specific enthalpy of liquid water in kJ/kg, region 1, eq. (7) and Table 4: h = R T tau gamma_tau with
 * gamma_tau = sum n_i (7.1 - pi)^I_i J_i (tau - 1.222)^(J_i - 1), same coefficients as the volume (Table 2).
 * Same validity as `liquidVolumeM3PerKg`: psat(T) <= p, so callers pass at least the saturation pressure.
 */
export function liquidEnthalpyKJPerKg(tK: number, pMPa: number): number {
  const pi = pMPa / 16.53, tau = 1386 / tK;
  let gt = 0;
  for (let i = 0; i < 34; i++) gt += R1_N[i] * (7.1 - pi) ** R1_I[i] * R1_J[i] * (tau - 1.222) ** (R1_J[i] - 1);
  return R_KJ_PER_KG_K * tK * tau * gt;
}

const T_CRIT_K = 647.096;
/** Latent heat of vaporization of water at 100 °C in kJ/kg (steam tables, 2256.4). Anchor of the Watson form below. */
const HFG_100C = 2256.4;

/**
 * Latent heat of vaporization in kJ/kg at tK, a SIMPLE FORM and not from the release: Watson's correlation
 * hfg = hfg(100 °C) ((Tc - T) / (Tc - 373.15 K))^0.38. The release's region 2 enthalpy (which would give hg - hf exactly)
 * was not extracted for this project, and Watson's exponent 0.38 is from memory, not an opened source. Its error
 * against steam-table values is a few percent from 100 to 300 °C (about 2 % at 200 °C), see tests/boiling.test.ts.
 */
export function latentHeatKJPerKg(tK: number): number {
  return HFG_100C * ((T_CRIT_K - tK) / (T_CRIT_K - 373.15)) ** 0.38;
}

/**
 * Adiabatic flash: mass fraction of steam when liquid at tResK and pressure pResBar (at least its saturation pressure)
 * drops to pBar and boils at the boiling point there, h0 = hL(Tb) + x hfg(Tb). Zero when the liquid does not boil
 * at pBar (its saturation pressure is not above pBar). Clamped to 0..0.95.
 */
export function steamFraction(tResC: number, pResBar: number, pBar: number): number {
  const tRes = Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, tResC));
  const psatRes = saturationPressureBar(tRes);
  if (!(pBar < psatRes)) return 0;
  const tb = saturationTemperatureK(Math.max(pBar, 0.00612) / 10);
  const h0 = liquidEnthalpyKJPerKg(tRes + KELVIN, Math.max(pResBar, psatRes) / 10);
  const hb = liquidEnthalpyKJPerKg(tb, pBar / 10);
  return Math.min(0.95, Math.max(0, (h0 - hb) / latentHeatKJPerKg(tb)));
}
