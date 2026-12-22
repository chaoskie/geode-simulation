// Opal (issue 59): which opal a stage lays down, and when opal-A has aged to opal-CT. Pure and CPU only: the supply, the temperature and
// the pH are uniform over the grid, so the phase is one choice per step and the ageing is one integral over time.
// Sources and status: docs/research/opal-banding-thresholds.md (OBT below), sections 1.2, 1.4, 1.5 and 4.1.
//
// Deposition. Above S_crit(T, pH) (fluid.ts, Weres 1980) the bulk fluid makes a sol and what it lays down is amorphous: opal-A. The test is
// on the SUPPLY, not on the monomer M of the bulk reservoir (bulkFluid.ts): a supply above S_crit c_eq drives one burst after another, and
// M between two bursts lies between c_eq and S_crit c_eq by construction, so M never says whether a sol forms. How much is laid down does
// follow M (local growth) and the settled sol. Below S_crit an opal stage grows chalcedony, as any silica layer (OBT 4.1).
//
// Ageing. Opal-A turns into opal-CT at a first-order rate k(T) = A exp(-Ea / RT). The converted fraction of a cell is
// 1 - exp(-K), K the integral of k from its born time to now; at a half (K = ln 2) the cell is called opal-CT. K only depends on the born
// time, so there is one cut-off: every opal-A cell born before `bornLimit(t)` is opal-CT at time t.

import type { ParamValues } from './params';
import type { Preset } from './presets/types';
import { compositionAt, stageStarts, type Composition } from './timeline';

const R = 8.314462618; // J/(mol K)

/** Sourced rate fits of opal-A to opal-CT (OBT 1.4, both MODELLED on natural sediments): A in 1/yr, Ea in kJ/mol. */
export const OPAL_AGEING_FITS = {
  /** Mizutani 1970, as used by Aiello et al. 2024 Table 4 note, p.79 (secondary). The default. */
  mizutani1970: { opalAgeingA: 2.37e4, opalAgeingEaKJ: 66.9 },
  /** Aiello et al. 2024 p.79, Table 4 (10 sites with fast burial): about 8 times slower. The slow option. */
  aiello2024: { opalAgeingA: 8421, opalAgeingEaKJ: 70.0 },
} as const;

/**
 * Solubility of opal-CT relative to amorphous silica, the lower edge of the window in which opal-CT is supersaturated and opal-A is not
 * (OBT 1.1: 0.66 to 0.78 from 25 to 200 °C after Fournier 1977, a constant 0.72 is within 10 %; INFERRED).
 */
export const OPAL_CT_REL_SOLUBILITY = 0.72;

/** Converted fraction at which a cell is called opal-CT (OBT 4.1). */
export const OPAL_CT_FRACTION = 0.5;

/** What the silica layer of a stage with the `opal` phase is in a step: null means no opal (the stage's plain layer, or chalcedony). */
export function opalDeposit(supply: { sAm: number; sCrit: number }, mgNuclei: boolean): 'opal-a' | 'opal-ct' | null {
  if (supply.sAm > supply.sCrit) return 'opal-a';
  // direct opal-CT: only on Mg-hydroxide nuclei, below amorphous saturation (Kastner 1977 p.1055, OBT 1.5)
  if (mgNuclei && supply.sAm < 1 && supply.sAm > OPAL_CT_REL_SOLUBILITY) return 'opal-ct';
  return null;
}

/** Rate of opal-A to opal-CT at tC, 1/yr. */
export function opalAgeingRate(tC: number, p: Pick<ParamValues, 'opalAgeingA' | 'opalAgeingEaKJ'>): number {
  return p.opalAgeingA * Math.exp((-p.opalAgeingEaKJ * 1000) / (R * (tC + 273.15)));
}

export interface OpalAgeing {
  /** Fraction of the opal-A born at `born` that is opal-CT at time t. `post` adds the preset's ageing after the run. */
  converted(born: number, t: number, post?: boolean): number;
  /** Opal-A born before this time is opal-CT at time t; 0 when none is. */
  bornLimit(t: number, post?: boolean): number;
}

/** True when the preset can lay down opal: only those presets run the ageing. */
export const usesOpal = (preset: Preset) => preset.stages.some((s) => s.phases.includes('opal'));

/** Samples of the temperature per stage (numerical: midpoint rule, temperature tracks are piecewise linear). */
const SAMPLES_PER_STAGE = 1000;

/** Integrate the ageing rate over the temperature history of a preset once. */
export function compileOpalAgeing(preset: Preset, params: ParamValues): OpalAgeing {
  const ts = [0], ks = [0];
  const starts = stageStarts(preset);
  preset.stages.forEach((s, si) => {
    const h = s.durationYears / SAMPLES_PER_STAGE;
    const factor = s.mgNuclei ? params.mgAgeingFactor : 1;
    for (let k = 0; k < SAMPLES_PER_STAGE; k++) {
      const rate = opalAgeingRate(compositionAt(preset, params, starts[si] + (k + 0.5) * h).tempC, params) * factor;
      ts.push(starts[si] + (k + 1) * h);
      ks.push(ks[ks.length - 1] + rate * h);
    }
  });
  /** Linear interpolation of ys over the ascending xs, clamped to the ends. */
  const interp = (xs: number[], ys: number[], x: number) => {
    const n = xs.length - 1;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n]) return ys[n];
    let lo = 0, hi = n;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid; else hi = mid;
    }
    return ys[lo] + ((ys[hi] - ys[lo]) * (x - xs[lo])) / (xs[hi] - xs[lo]);
  };
  const after = preset.postFormationAgeing;
  const kPost = after ? opalAgeingRate(after.tempC, params) * after.years : 0;
  return {
    converted: (born, t, post = false) => -Math.expm1(-(Math.max(0, interp(ts, ks, t) - interp(ts, ks, born)) + (post ? kPost : 0))),
    bornLimit(t, post = false) {
      const k = interp(ts, ks, t) + (post ? kPost : 0) + Math.log(1 - OPAL_CT_FRACTION);
      return k <= 0 ? 0 : Math.min(t, interp(ks, ts, k));
    },
  };
}

/** Supply state of a composition for `opalDeposit`. */
export const supplyOf = (comp: Composition) => ({ sAm: comp.fluid.sAm, sCrit: comp.fluid.sCrit });
