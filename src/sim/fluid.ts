// Fluid chemistry beyond silica: pH and the cations that flocculate a silica sol (issue 52), and the two quantities the flat-band
// gate needs from them: the sol nucleation threshold S_crit(T, pH) and the flocculation F. Pure and CPU only (T, pH and the
// cations are uniform over the grid, as the other stage tracks).
//
// Sources and status, all in docs/research/opal-banding-thresholds.md (OBT below), sections 1.2, 2.2, 3, 4.2 and 9:
//   S_crit   classical nucleation crossover fitted to Weres et al. 1980 Table 3.1 (MEASURED runs, MODELLED fit, OBT 1.2)
//   N_crit   Iler 1979 p.378, empirical Na limit (MEASURED at pH about 9, OBT 2.2; used at any pH, INFERRED)
//   Ca_crit  Iler 1979 Fig. 4.17b p.384, read from the figure (MEASURED), log-linear in pH (INFERRED, OBT 4.2)
//   Mg_crit  not in Iler: Ca_crit times Metin 2010's MgCl2 / CaCl2 ratio 1.3 / 2.3 mM (MEASURED ratio, its use for Mg INFERRED)
//   Fe, Al   labelled proxy `polyvalentCritMM` (Iler 1979 p.379: polyvalent metals act at very low concentration; the one number is
//            Cu at 1e-3 M at pH 5.2; Moxon and Palyanova 2020 p.11: 10 to 40 ppm Fe3+ had no visible effect, OBT 2.1)
//   pKa1     silicic acid dissociation for the pH factor of the amorphous solubility: a labelled proxy fitted to the factors of OBT 1.1
//            (pH 9: 1.15 at 25 C, 1.8 to 2.4 above 100 C; MODELLED from PHREEQC constants in OBT, the constants themselves are not in the docs)

import { amorphousSilicaSolubilityPpm } from './chemistry';
import type { ParamValues } from './params';
import type { Track } from './presets/types';

/** A fluid track: a stage track plus a flag for values whose source is weak (an analogue, a snippet, or a labelled proxy). */
export interface FluidTrack extends Track {
  uncertain?: boolean;
}

/**
 * Fluid chemistry of a stage (optional). Concentrations are mmol per litre of fluid (for Na this equals milli-normal). Without the block a
 * stage has pH 7 and no flocculating cations, so F = 0 and the flat-band gate stays shut. Each track carries a source key.
 */
export interface FluidChemistry {
  pH: FluidTrack;
  naMM?: FluidTrack;
  caMM?: FluidTrack;
  mgMM?: FluidTrack;
  /** Dissolved ferric iron (Fe3+). Separate from the `fePpm` colour track, which is total Fe for the crystal and band colour. */
  fe3MM?: FluidTrack;
  alMM?: FluidTrack;
}

export type FluidKey = keyof FluidChemistry;

export interface FluidInputDef {
  key: FluidKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Value of a stage without the input. */
  default: number;
  /** Where the range and default come from. */
  source: string;
}

/** Schema of the fluid inputs. The ranges are what the gate's laws were measured or extended over, so preset values are checked against them. */
export const FLUID_INPUTS: readonly FluidInputDef[] = [
  { key: 'pH', label: 'pH of the fluid at the stage temperature', unit: 'pH', min: 4, max: 10, default: 7,
    source: 'OBT 4.1 (pH a stage input, default 7); S_crit measured at pH 5.7 to 7.3 (Weres1980), Ca_crit at pH 8 to 9.5 (Iler1979 Fig. 4.17b); both clamped or extrapolated outside' },
  { key: 'naMM', label: 'Na+', unit: 'mmol/L', min: 0, max: 5000, default: 0,
    source: 'upper end about 26 wt% NaCl eq., the most saline fluid in docs/research/presets.md (Wenz2012, analogue for Keokuk); default no salt' },
  { key: 'caMM', label: 'Ca2+', unit: 'mmol/L', min: 0, max: 500, default: 0, source: 'covers the 7 to 100 mM of Iler1979 Fig. 4.17b at pH 8; default none' },
  { key: 'mgMM', label: 'Mg2+', unit: 'mmol/L', min: 0, max: 500, default: 0, source: 'as Ca2+; default none' },
  { key: 'fe3MM', label: 'Fe3+ (dissolved ferric iron)', unit: 'mmol/L', min: 0, max: 10, default: 0,
    source: 'ten times the 1e-3 M of the one polyvalent example in Iler1979 p.379; default none' },
  { key: 'alMM', label: 'Al3+', unit: 'mmol/L', min: 0, max: 10, default: 0, source: 'as Fe3+; default none' },
];

export const FLUID_KEYS: readonly FluidKey[] = FLUID_INPUTS.map((d) => d.key);

const NACL_G_PER_MOL = 58.44;

/**
 * Na+ in mmol/L for a salinity in wt% NaCl eq. (how fluid inclusion papers report it): w g NaCl per 100 g of fluid, fluid density taken
 * as 1 kg/L (INFERRED arithmetic; Metin 2010 gives 1 wt% = 0.17 M, OBT 2.2, the same within 2 %).
 */
export const naFromNaclWtPct = (w: number) => (w * 10 * 1000) / NACL_G_PER_MOL;

const K_ERG = 1.380649e-16; // Boltzmann constant, erg/K
const RHO_SIO2 = 2.21322e22; // SiO2 units per cm^3 (Weres 1980 eq. 2.17.1, OBT 1.2)

/** pH range of the interfacial energy fit (OBT 1.2: "pH clamped to 5.5 .. 7.3"; measured 5.7 to 7.3). */
export const SCRIT_PH_MIN = 5.5;
export const SCRIT_PH_MAX = 7.3;

/**
 * Silica-water interfacial energy, erg/cm^2 (= mJ/m^2): gamma = 63.68 - 0.049 T - 0.017 * 10^(0.84 (pH - 7)) * T, T in K (Weres 1980
 * eq. A3.1.5 with the ionization term fitted to the gamma values of Table 3.1, OBT 1.2; INFERRED fit, valid pH 5.7 to 7.3).
 */
export function interfacialEnergy(tC: number, pH: number): number {
  const tK = tC + 273.15;
  const p = Math.min(SCRIT_PH_MAX, Math.max(SCRIT_PH_MIN, pH));
  return 63.68 - 0.049 * tK - 0.017 * 10 ** (0.84 * (p - 7)) * tK;
}

/**
 * Supersaturation S_am above which amorphous silica nucleates in the bulk fluid (a sol forms): the S at which the classical nucleation
 * barrier 16 pi gamma^3 / (3 rho^2 (kT)^3 (ln S)^2) equals `barrierKT` (23.5 by default: the six Weres 1980 Table 3.1 runs sit at 16.8 to
 * 23.1 kT (homogeneous) and 23.9 to 60.5 kT (heterogeneous), and only a value in that gap separates them all; the 25 of OBT 1.2 misplaces
 * the 50 °C heterogeneous run). At 23.5 kT, pH 7: 3.05 at 50 °C, 2.22 at 100 °C, 1.78 at 150 °C (at 25 kT 2.95, 2.16, 1.75).
 * MEASURED crossover 50 to 100 °C, extrapolated outside (weak above 100 °C).
 */
export function solNucleationThreshold(tC: number, pH: number, barrierKT = 23.5): number {
  const g = interfacialEnergy(tC, pH);
  const kT = K_ERG * (tC + 273.15);
  return Math.exp(Math.sqrt((16 * Math.PI * g ** 3) / (3 * RHO_SIO2 ** 2 * kT ** 3 * barrierKT)));
}

/** Floor of the Na limit: the p.378 law reaches zero near 250 °C, outside anything it was measured at (guard, INFERRED). */
export const NA_CRIT_MIN_N = 0.02;

/**
 * Critical Na normality for aggregation of a 5 to 25 nm sol within hours (Iler 1979 p.378, MEASURED empirical law, OBT 2.2):
 * N = 0.26 - 0.005 C - 0.0012 (T - 40), C in g SiO2 per 100 ml, T in °C. About 0.28 N at 25 °C and 0.13 N at 150 °C. Iler measured it
 * at pH about 9 (OBT 2.2); applying it at the pH 7 to 7.5 of the presets is an extrapolation (INFERRED).
 */
export function naCritN(tC: number, colloidG100ml: number): number {
  return Math.max(NA_CRIT_MIN_N, 0.26 - 0.005 * colloidG100ml - 0.0012 * (tC - 40));
}

/** Iler 1979 Fig. 4.17b, critical Ca at pH 8 by particle diameter (read from the figure, OBT 2.2 and 3): [nm, mM]. */
export const CA_CRIT_PH8: readonly [number, number][] = [[5, 100], [13, 35], [24, 25]];
/** Critical Ca at pH 9.5 for all particle sizes, "about 1 to 2 mM" (Fig. 4.17b): the middle. */
export const CA_CRIT_PH95_MM = 1.5;

/**
 * Critical Ca2+ concentration in mM (Iler 1979 Fig. 4.17b): log10 Ca_crit linear in pH through the pH 8 value of the particle diameter
 * (log-log interpolation between 5, 13 and 24 nm, clamped to that range) and 1.5 mM at pH 9.5 (OBT 4.2). Above pH 9.5 it is held at
 * 1.5 mM (no data); below pH 8 the line is extended (INFERRED: a few hundred mM at pH 7, so Ca alone does not flocculate a neutral fluid).
 */
export function caCritMM(pH: number, diameterNm: number): number {
  const t = CA_CRIT_PH8;
  const d = Math.min(t[t.length - 1][0], Math.max(t[0][0], diameterNm));
  let i = 0;
  while (i < t.length - 2 && d > t[i + 1][0]) i++;
  const [d0, c0] = t[i], [d1, c1] = t[i + 1];
  const f = Math.log(d / d0) / Math.log(d1 / d0);
  const log8 = Math.log10(c0) + f * (Math.log10(c1) - Math.log10(c0));
  const p = Math.min(9.5, pH);
  return 10 ** (log8 + ((p - 8) / 1.5) * (Math.log10(CA_CRIT_PH95_MM) - log8));
}

/** Metin 2010 critical salt concentrations for 25 nm silica at the same pH: MgCl2 1.3 mM, CaCl2 2.3 mM (MEASURED, OBT 2.2). */
export const MG_PER_CA_CRIT = 1.3 / 2.3;

/** Critical Mg2+ in mM: Ca_crit scaled by Metin's Mg / Ca ratio (INFERRED: Iler has no Mg; OBT 4.2 "use Metin's 1.3 mM as a high-pH value"). */
export const mgCritMM = (pH: number, diameterNm: number) => caCritMM(pH, diameterNm) * MG_PER_CA_CRIT;

/** Fluid state at one time: the inputs and what the gate derives from them. */
export interface FluidState {
  pH: number;
  naMM: number;
  caMM: number;
  mgMM: number;
  fe3MM: number;
  alMM: number;
  /** Sol nucleation threshold S_crit(T, pH). */
  sCrit: number;
  /** Flocculation F in 0..1. */
  flocculation: number;
  /** The input that sets F (the largest ratio), or 'none'. */
  flocBy: 'none' | 'na' | 'ca' | 'mg' | 'fe3' | 'al';
  /** Silica of the supplied fluid above amorphous saturation, ppm (mg/L): the silica available for colloids, c_col. */
  colloidPpm: number;
  /**
   * Weight of the flat-band gate (issue 52), 0..1: F * clamp(c_col / c_vis, 0, 1) when the supplied fluid is above S_crit (a sol forms)
   * and c_col is below the gel limit, else 0 (see flatBandWeight).
   */
  settleWeight: number;
}

/**
 * The flat-band gate of docs/research/opal-banding-thresholds.md 4.2 (the maintainer's choice on issue 52): settled, flocculated sol
 * needs particles in the bulk fluid (S_am > S_crit), a flocculated sol (F) and a sol dilute enough to sediment instead of gelling
 * (c_col < c_gel). The weight grows with the colloid mass, `F * clamp(c_col / c_vis, 0, 1)`. S_am and c_col are those of the supplied
 * fluid (pulses included): sol nucleation is an event in the bulk fluid when the supply overshoots S_crit (OBT 1.2, regime 3), not at a
 * wall cell whose fluid the growing lining has just depleted. mg/L and ppm are taken as equal (fluid density 1), so g/L is ppm / 1000.
 * The linear ratio-to-F response (nonzero below the critical concentrations) is an assumed law, not a measured flocculated fraction
 * (MODELLED).
 */
export function flatBandWeight(sAm: number, sCrit: number, F: number, colloidPpm: number, params: Pick<ParamValues, 'colloidVisibleGL' | 'colloidGelGL'>): number {
  if (!(F > 0) || !(sAm > sCrit) || !(colloidPpm < params.colloidGelGL * 1000)) return 0;
  return Math.min(1, F) * Math.min(1, Math.max(0, colloidPpm / (params.colloidVisibleGL * 1000)));
}

/**
 * Flocculation of the sol, F = clamp(max(Na / N_crit, Ca / Ca_crit, Mg / Mg_crit, Fe3 / P, Al / P), 0, 1) with P = `polyvalentCritMM`
 * (OBT 4.2, the maintainer's formula of issue 52 extended by Mg, Fe and Al). `colloidPpm` is the silica above amorphous saturation, the
 * C of the Na law (ppm / 1e4 = g per 100 ml).
 */
export function flocculation(
  f: Pick<FluidState, 'pH' | 'naMM' | 'caMM' | 'mgMM' | 'fe3MM' | 'alMM'>,
  tC: number,
  colloidPpm: number,
  params: Pick<ParamValues, 'solParticleNm' | 'polyvalentCritMM'>,
): { F: number; by: FluidState['flocBy'] } {
  const d = params.solParticleNm;
  const terms: [FluidState['flocBy'], number][] = [
    ['na', f.naMM / 1000 / naCritN(tC, Math.max(0, colloidPpm) / 1e4)],
    ['ca', f.caMM / caCritMM(f.pH, d)],
    ['mg', f.mgMM / mgCritMM(f.pH, d)],
    ['fe3', f.fe3MM / params.polyvalentCritMM],
    ['al', f.alMM / params.polyvalentCritMM],
  ];
  let by: FluidState['flocBy'] = 'none', best = 0;
  for (const [k, v] of terms) if (v > best) { best = v; by = k; }
  return { F: Math.min(1, best), by };
}

/**
 * Proxy for the first dissociation of silicic acid, H4SiO4 = H3SiO4- + H+ (INFERRED, labelled proxy: the docs quote no pKa1 and no
 * PHREEQC constant, only the resulting factors). The anchors are solved from the factors of OBT section 1.1 ("pH, salt, pressure" bullet, MODELLED from
 * PHREEQC constants): the solubility at pH 9 relative to neutral pH is 1.15 at 25 C and 1.8 to 2.4 above 100 C. With
 * R = (1 + 10^(9 - pKa)) / (1 + 10^(7 - pKa)) this gives pKa1 9.819 at 25 C, 9.089 at 100 C (R = 1.8) and 8.843 at 250 C (R = 2.4,
 * the end of the validity range of `amorphousSilicaSolubilityPpm`). Linear in T between the anchors, held outside. Which end of the
 * 1.8 to 2.4 range belongs to which temperature is not stated in OBT. 1.8 at 100 C is supported by the same OBT bullet ("a pH drop from 9 to 7
 * at 100 C raises S_am by 1.8"); 2.4 at 250 C is this code's own assignment of the upper end of the range, not a source value.
 */
export function silicicAcidPKa1(tC: number): number {
  const t = Math.min(250, Math.max(25, tC));
  if (t <= 100) return 9.81888541459401 + ((t - 25) / 75) * (9.089021500795006 - 9.81888541459401);
  return 9.089021500795006 + ((t - 100) / 150) * (8.843321781988454 - 9.089021500795006);
}

/**
 * Solubility of amorphous silica at `pH` relative to its neutral-pH value (the pure-water curve of `amorphousSilicaSolubilityPpm`,
 * OBT 1.1): total dissolved silica = H4SiO4 * (1 + 10^(pH - pKa1)), divided by the same at pH 7 so that pH 7 is exactly 1 (the
 * published curves are for neutral pH; OBT: under 15 % between pH 6 and 8, 1.15 at pH 9 and 25 C, 1.8 to 2.4 above 100 C).
 * Salt and pressure are not applied here (OBT: 5 wt% NaCl lowers it by 6.5 to 15 %, INFERRED).
 */
export function silicaPhFactor(tC: number, pH: number): number {
  if (pH === 7) return 1;
  const pKa = silicicAcidPKa1(tC);
  return (1 + 10 ** (pH - pKa)) / (1 + 10 ** (7 - pKa));
}

/** Fluid state of a stage at stage fraction `frac`, temperature tC and silica cPpm (the inflow; its excess over amorphous saturation is C). */
export function fluidStateAt(
  fluid: FluidChemistry | undefined,
  frac: number,
  tC: number,
  cPpm: number,
  params: Pick<ParamValues, 'solParticleNm' | 'polyvalentCritMM' | 'nucleationBarrierKT' | 'colloidVisibleGL' | 'colloidGelGL'>,
  evalTrack: (tr: Track, f: number) => number,
): FluidState {
  const v = (k: FluidKey) => {
    const tr = fluid?.[k];
    return tr ? evalTrack(tr, frac) : FLUID_INPUTS.find((d) => d.key === k)!.default;
  };
  const s = { pH: v('pH'), naMM: v('naMM'), caMM: v('caMM'), mgMM: v('mgMM'), fe3MM: v('fe3MM'), alMM: v('alMM') };
  // pH-dependent solubility of the supplied fluid (silicic acid dissociation): an alkaline fluid holds more silica before it is supersaturated
  const cAm = amorphousSilicaSolubilityPpm(tC) * silicaPhFactor(tC, s.pH);
  const colloidPpm = Math.max(0, cPpm - cAm);
  const { F, by } = flocculation(s, tC, colloidPpm, params);
  const sCrit = solNucleationThreshold(tC, s.pH, params.nucleationBarrierKT);
  return { ...s, sCrit, flocculation: F, flocBy: by, colloidPpm, settleWeight: flatBandWeight(cPpm / cAm, sCrit, F, colloidPpm, params) };
}

/** Problems with a stage's fluid block (missing source, value outside the schema range). */
export function validateFluid(fluid: FluidChemistry, where: string): string[] {
  const bad: string[] = [];
  if (!fluid.pH) bad.push(`${where}.fluid.pH: required in a fluid block`);
  for (const [k, tr] of Object.entries(fluid) as [FluidKey, FluidTrack | undefined][]) {
    const def = FLUID_INPUTS.find((d) => d.key === k);
    if (!def) { bad.push(`${where}.fluid.${k}: unknown fluid input`); continue; }
    if (!tr) continue;
    if (!tr.src) bad.push(`${where}.fluid.${k}: no source key`);
    if (tr.pts.length < 1) bad.push(`${where}.fluid.${k}: no points`);
    for (let i = 0; i < tr.pts.length; i++) {
      const [x, val] = tr.pts[i];
      if (!(x >= 0 && x <= 1)) bad.push(`${where}.fluid.${k}: point ${i} outside 0..1`);
      if (i > 0 && !(x >= tr.pts[i - 1][0])) bad.push(`${where}.fluid.${k}: points not sorted`);
      if (!(val >= def.min && val <= def.max)) bad.push(`${where}.fluid.${k}: ${val} outside ${def.min}..${def.max} ${def.unit}`);
    }
  }
  return bad;
}
