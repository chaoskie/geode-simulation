// Bulk colloid inventory of the cavity fluid (issue 79): a reduced-order reservoir of dissolved silica M, suspended colloid C and
// cumulative sediment D, solved once per run in closed form and then queried at any time. Pure and CPU only.
//
// The flat-band gate of issue 52 derived the colloid load from the silica of the supplied fluid at each instant, so settling started and
// stopped with the inflow pulse. OBT 1.2 (docs/research/opal-banding-thresholds.md) describes sol nucleation as a burst that moves silica
// from the monomer into a colloid pool while the monomer returns toward saturation within hours. The particles then settle (OBT 2.2) or
// leave with the exchanged fluid, whatever the supply does afterwards. This file models that pool:
//
//   dM/dt = q (C_in - M) - J_n
//   dC/dt = J_n - q C - lambda_s C
//   dD/dt = lambda_s C
//
//   q         exchange rate of the cavity fluid with the inflow, 1/yr. LABELLED PROXY: no source gives a reservoir turnover
//             (`rechargePerKyr` is the relaxation of wall cells, not this).
//   J_n       nucleation burst: when M / c_eq exceeds S_crit (fluid.ts solNucleationThreshold, 23.5 kT, INFERRED, OBT 1.2) the excess
//             M - c_eq moves to C at once (burst time "hours", OBT 1.2: instantaneous on geological steps, INFERRED). Silica is conserved.
//             Settling does not need S_crit again: particles that exist keep settling.
//   lambda_s  F / tau_s below c_gel, 0 at or above it (the silica stays in C). F is the flocculation of fluid.ts. tau_s is a LABELLED
//             PROXY: OBT 2.2 gives Stokes settling of flocs in hours to weeks (INFERRED) and Metin 2010 sediment within days to 41 days
//             (MEASURED, lab). Reading F as a linear factor on the loss rate is INFERRED.
//   c_gel     `colloidGelGL` (10 g/L, INFERRED, OBT 2.2 and 4.2).
//   C(0)      0, D(0) 0, M(0) = C_in(0) (INFERRED initial condition: the cavity starts full of the first fluid).
//
// The forcing (C_in, T, pH, S_crit, F) comes from `compositionAt` and is held constant over short pieces. Inside a piece every quantity is
// a closed form; pieces are split at nucleation and gel crossings. A supply above S_crit c_eq makes a periodic sawtooth of bursts, and
// whole cycles are jumped with a geometric series, so the cost does not grow with the exchange rate. A ledger of inflow I and washout W
// checks conservation: M + C + D + W - I is constant.

import { amorphousSilicaSolubilityPpm } from './chemistry';
import { silicaPhFactor } from './fluid';
import type { ParamValues } from './params';
import { presetDurationYears, type Preset } from './presets/types';
import { compositionAt } from './timeline';

/** Reservoir state at one time. Concentrations in ppm (mg/L of fluid); D, W, I in ppm of the reservoir volume; Mi in ppm years. */
export interface BulkState {
  /** Dissolved silica of the bulk fluid. */
  M: number;
  /** Suspended colloid silica. */
  C: number;
  /** Cumulative silica settled as sediment. */
  D: number;
  /** Cumulative silica carried out by the exchanged fluid (dissolved and colloid). */
  W: number;
  /** Cumulative silica brought in by the inflow. */
  I: number;
  /** Time integral of M, so a step can use the mean M without sampling the sawtooth. */
  Mi: number;
}

/** What a step of the simulation needs from the reservoir between t0 and t1. */
export interface BulkInterval {
  /** Silica settled in the interval, ppm of the reservoir volume. */
  sediment: number;
  /** Mean dissolved silica over the interval (the state at t0 for an empty interval). */
  meanM: number;
  /** Silica carried out and brought in over the interval. */
  washout: number;
  inflow: number;
}

/** Settings of the reservoir that are not yet in the parameter schema (issue 79, PR 1). */
export interface BulkSettings {
  /** Exchange rate q of the cavity fluid with the inflow, per 1000 yr. LABELLED PROXY, no source. */
  exchangePerKyr: number;
  /** Settling time tau_s of a fully flocculated sol, years. LABELLED PROXY: OBT 2.2, Metin 2010 sediment within 41 days (MEASURED, lab). */
  settleYears: number;
  /** Forcing pieces per simulation step (numerical). */
  piecesPerStep: number;
}

/** Defaults: q is a placeholder until the retune (issue 79, PR 3); tau_s is Metin 2010's slowest sediment, 41 days. */
export const DEFAULT_BULK: BulkSettings = { exchangePerKyr: 100, settleYears: 41 / 365.25, piecesPerStep: 8 };

/** Constant forcing over one piece of time. */
export interface BulkForcing {
  t0: number;
  t1: number;
  /** Inflow silica C_in, ppm. */
  cin: number;
  /** Amorphous solubility of the bulk fluid (pH-corrected), ppm. */
  ceq: number;
  /** Sol nucleation threshold S_crit. */
  sCrit: number;
  /** Exchange rate q, 1/yr. */
  q: number;
  /** Settling rate lambda_s of the sol below the gel limit, 1/yr (F / tau_s). */
  lambda: number;
  /** Gel limit c_gel, ppm. */
  cGel: number;
}

/** (1 - exp(-a x)) / a, with its limit x at a = 0. */
const E = (a: number, x: number) => (a === 0 ? x : -Math.expm1(-a * x) / a);

interface Plain {
  kind: 'plain';
  t0: number;
  s: BulkState;
  q: number;
  lam: number;
  cin: number;
}
interface Cycles {
  kind: 'cycles';
  t0: number;
  /** Post-burst state at t0 (M = ceq). */
  s: BulkState;
  q: number;
  lam: number;
  cin: number;
  ceq: number;
  tau: number;
  n: number;
  /** Colloid added by each burst, (S_crit - 1) c_eq. */
  a: number;
}
type Segment = Plain | Cycles;

function advancePlain(s: BulkState, q: number, lam: number, cin: number, dt: number): BulkState {
  if (dt <= 0) return s;
  const k = q + lam;
  const intM = cin * dt + (s.M - cin) * E(q, dt);
  const intC = s.C * E(k, dt);
  return {
    M: cin + (s.M - cin) * Math.exp(-q * dt),
    C: s.C * Math.exp(-k * dt),
    D: s.D + lam * intC,
    W: s.W + q * (intM + intC),
    I: s.I + q * cin * dt,
    Mi: s.Mi + intM,
  };
}

/** Post-burst state at the start of cycle j of a cycle train (j = 0 is the segment start). */
function cycleStart(g: Cycles, j: number): BulkState {
  const k = g.q + g.lam;
  const r = Math.exp(-k * g.tau);
  const cStar = g.a / (1 - r);
  const rj = Math.exp(-k * g.tau * j);
  const sumC = j * cStar + (g.s.C - cStar) * (j === 0 ? 0 : -Math.expm1(-k * g.tau * j) / (1 - r));
  const eC = E(k, g.tau);
  const mCycle = g.cin * g.tau + (g.ceq - g.cin) * E(g.q, g.tau);
  return {
    M: g.ceq,
    C: cStar + (g.s.C - cStar) * rj,
    D: g.s.D + g.lam * eC * sumC,
    W: g.s.W + g.q * (j * mCycle + eC * sumC),
    I: g.s.I + g.q * g.cin * g.tau * j,
    Mi: g.s.Mi + j * mCycle,
  };
}

function evalSegment(g: Segment, t: number): BulkState {
  if (g.kind === 'plain') return advancePlain(g.s, g.q, g.lam, g.cin, t - g.t0);
  const j = Math.min(g.n - 1, Math.max(0, Math.floor((t - g.t0) / g.tau)));
  return advancePlain(cycleStart(g, j), g.q, g.lam, g.cin, t - g.t0 - j * g.tau);
}

/** Cap on events within one piece (bursts and gel crossings stepped one by one, outside the cycle jump). */
const MAX_EVENTS_PER_PIECE = 100_000;

export interface BulkTimeline {
  /** State at time t (clamped to the run). Right-continuous: at a burst instant the state is after the burst. */
  at(t: number): BulkState;
  /** Sediment, mean M, washout and inflow between t0 and t1 (t0 <= t1). */
  between(t0: number, t1: number): BulkInterval;
  /** Number of closed-form segments (diagnostic). */
  readonly segments: number;
  readonly total: number;
}

/**
 * Solve the reservoir over consecutive forcing pieces. The pieces must be sorted and contiguous from t = pieces[0].t0. `m0` is the
 * dissolved silica at the start (C = D = 0).
 */
export function solveBulk(pieces: readonly BulkForcing[], m0: number): BulkTimeline {
  const segs: Segment[] = [];
  const start = pieces.length ? pieces[0].t0 : 0;
  let s: BulkState = { M: m0, C: 0, D: 0, W: 0, I: 0, Mi: 0 };
  for (const p of pieces) {
    const { q, cin, ceq, sCrit, cGel, t1 } = p;
    const mCrit = sCrit * ceq;
    let t = p.t0;
    let justBurst = false;
    for (let ev = 0; t < t1; ev++) {
      if (ev > MAX_EVENTS_PER_PIECE) throw new Error(`bulkFluid: more than ${MAX_EVENTS_PER_PIECE} events in the piece at t = ${p.t0}`);
      if (s.M > mCrit) {
        // burst: the excess over amorphous saturation leaves the monomer for the colloid pool (OBT 1.2)
        s = { ...s, C: s.C + (s.M - ceq), M: ceq };
        justBurst = true;
      }
      const gel = s.C >= cGel;
      const lam = gel ? 0 : p.lambda;
      const supplyAbove = q > 0 && cin > mCrit;
      // the periodic regime: right after a burst, with a supply above S_crit c_eq, every cycle is the same
      if (justBurst && supplyAbove) {
        const tau = Math.log((cin - ceq) / (cin - mCrit)) / q;
        const n = Math.floor((t1 - t) / tau);
        if (n >= 1) {
          const k = q + p.lambda;
          const r = Math.exp(-k * tau);
          const a = mCrit - ceq;
          const cStar = a / (1 - r);
          // every post-burst value lies between C and C*, every pre-burst value between C r and C* r: jump when all sit on one side
          // of the gel limit (with lambda_s = 0 above it the jump uses the washout alone)
          const below = Math.max(s.C, cStar) < cGel;
          const rGel = Math.exp(-q * tau);
          const cStarGel = a / (1 - rGel);
          const above = Math.min(s.C, cStarGel) * rGel >= cGel;
          if (below || above) {
            const g: Cycles = { kind: 'cycles', t0: t, s, q, lam: below ? p.lambda : 0, cin, ceq, tau, n, a };
            segs.push(g);
            s = cycleStart(g, n);
            t += n * tau;
            justBurst = true;
            continue;
          }
        }
      }
      let next = t1;
      let event: 'none' | 'burst' | 'gel' = 'none';
      if (supplyAbove && s.M < mCrit) {
        const tb = t + Math.log((cin - s.M) / (cin - mCrit)) / q;
        if (tb < next) { next = tb; event = 'burst'; }
      }
      if (gel && q > 0 && s.C > cGel) {
        const tg = t + Math.log(s.C / cGel) / q;
        if (tg < next) { next = tg; event = 'gel'; }
      }
      if (next > t) {
        segs.push({ kind: 'plain', t0: t, s, q, lam, cin });
        s = advancePlain(s, q, lam, cin, next - t);
      }
      t = next;
      justBurst = false;
      if (event === 'burst') {
        s = { ...s, C: s.C + (s.M - ceq), M: ceq };
        justBurst = true;
      } else if (event === 'gel') {
        // at the gel limit the sol settles again: count it as just below
        s = { ...s, C: Math.min(s.C, cGel * (1 - 1e-12)) };
      }
    }
  }
  const end = s;
  const total = pieces.length ? pieces[pieces.length - 1].t1 : 0;
  const t0s = segs.map((g) => g.t0);
  const at = (t: number): BulkState => {
    if (!segs.length) return end;
    if (t >= total) return end;
    if (t <= start) return evalSegment(segs[0], start);
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (t0s[mid] <= t) lo = mid; else hi = mid - 1;
    }
    return evalSegment(segs[lo], t);
  };
  return {
    at,
    between(t0: number, t1: number): BulkInterval {
      const a = at(t0), b = at(t1);
      const dt = Math.min(t1, total) - Math.max(t0, start);
      return {
        sediment: b.D - a.D,
        meanM: dt > 0 ? (b.Mi - a.Mi) / dt : a.M,
        washout: b.W - a.W,
        inflow: b.I - a.I,
      };
    },
    segments: segs.length,
    total,
  };
}

/** Forcing pieces of a preset: stage boundaries and a grid of `yearsPerStep / piecesPerStep`, each held at its midpoint value. */
export function bulkForcing(preset: Preset, params: ParamValues, bulk: BulkSettings = DEFAULT_BULK): BulkForcing[] {
  const total = presetDurationYears(preset);
  const h = params.yearsPerStep / bulk.piecesPerStep;
  const cuts = new Set<number>([0, total]);
  let st = 0;
  for (const s of preset.stages) { cuts.add(st); st += s.durationYears; }
  const n = Math.ceil(total / h);
  for (let k = 1; k < n; k++) cuts.add(k * h);
  const ts = [...cuts].filter((t) => t >= 0 && t <= total).sort((a, b) => a - b);
  const q = bulk.exchangePerKyr / 1000;
  const out: BulkForcing[] = [];
  for (let i = 0; i + 1 < ts.length; i++) {
    const t0 = ts[i], t1 = ts[i + 1];
    if (!(t1 > t0)) continue;
    const c = compositionAt(preset, params, (t0 + t1) / 2);
    out.push({
      t0, t1,
      cin: c.silicaPpm,
      ceq: amorphousSilicaSolubilityPpm(c.tempC) * silicaPhFactor(c.tempC, c.fluid.pH),
      sCrit: c.fluid.sCrit,
      q,
      lambda: c.fluid.flocculation > 0 ? Math.min(1, c.fluid.flocculation) / bulk.settleYears : 0,
      cGel: params.colloidGelGL * 1000,
    });
  }
  return out;
}

/** True when the preset has a fluid block in any stage: only those presets run the reservoir (the others keep their hashes). */
export const usesBulkFluid = (preset: Preset) => preset.stages.some((s) => s.fluid);

/** Compile the reservoir of a preset once per run (issue 79). M(0) is the inflow silica at t = 0. */
export function compileBulkTimeline(preset: Preset, params: ParamValues, bulk: BulkSettings = DEFAULT_BULK): BulkTimeline {
  const pieces = bulkForcing(preset, params, bulk);
  return solveBulk(pieces, pieces.length ? pieces[0].cin : 0);
}

/** Particle density of the settled sol, kg/m3 (OBT 2.2, used for all its settling numbers; INFERRED). */
export const SOL_PARTICLE_DENSITY_KG_M3 = 2000;

/**
 * Sediment volume per volume of reservoir fluid for `ppm` of settled silica: mass over the bulk density of a layer of porosity phi,
 * rho_p (1 - phi). ppm is mg/L = g/m3, so the bulk density is 1e3 rho_p (1 - phi) g/m3 of sediment. The porosity (0.5 in OBT 2.2) is a
 * guess (LABELLED PROXY).
 */
export function sedimentVolumeFraction(ppm: number, porosity: number): number {
  return ppm / (1000 * SOL_PARTICLE_DENSITY_KG_M3 * (1 - porosity));
}
