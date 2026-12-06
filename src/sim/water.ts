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
