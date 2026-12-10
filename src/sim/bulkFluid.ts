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
// The forcing (C_in, T, pH, S_crit, F) comes from `compositionAt` and is held constant over short pieces (see bulkForcing; the grid does
// not depend on the simulation step). Inside a piece every quantity is a closed form; pieces are split at nucleation and gel crossings. A
// supply above S_crit c_eq makes a periodic sawtooth of bursts. When every value of C stays on one side of the gel limit, whole cycles are
// jumped exactly with a geometric series. When C crosses the gel limit within each cycle, cycles are stepped until the train repeats
// (relative change under 1e-10) and the rest is jumped as identical cycles. A ledger of inflow I and washout W checks conservation:
// M + C + D + W - I is constant.

import { amorphousSilicaSolubilityPpm } from './chemistry';
import { silicaPhFactor } from './fluid';
import type { ParamValues } from './params';
import type { Preset } from './presets/types';
import { compositionAt, oscillatorPeriodYears } from './timeline';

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
}

/** Defaults: q is a placeholder until the retune (issue 79, PR 3); tau_s is Metin 2010's slowest sediment, 41 days. */
export const DEFAULT_BULK: BulkSettings = { exchangePerKyr: 100, settleYears: 41 / 365.25 };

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
/** Cycle train with every value on one side of the gel limit: exact geometric series. */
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
/** Cycle train on its limit cycle (C crosses the gel limit within each cycle): identical cycles, each adding `inc`. */
interface Periodic {
  kind: 'periodic';
  t0: number;
  s: BulkState;
  inc: BulkState;
  q: number;
  lam: number;
  cin: number;
  cGel: number;
  tau: number;
  n: number;
}
type Segment = Plain | Cycles | Periodic;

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
  const oneMinusR = -Math.expm1(-k * g.tau);
  const cStar = g.a / oneMinusR;
  const rj = Math.exp(-k * g.tau * j);
  const sumC = j * cStar + (g.s.C - cStar) * (j === 0 ? 0 : -Math.expm1(-k * g.tau * j) / oneMinusR);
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

/**
 * x years into a cycle that starts with `s` (q > 0): first the washout alone while C is at or above the gel limit, then settling.
 * The same rule as the event loop of solveBulk.
 */
function withinCycle(s: BulkState, x: number, q: number, lam: number, cin: number, cGel: number): BulkState {
  let st = s, rem = x;
  if (st.C >= cGel) {
    const tg = Math.log(st.C / cGel) / q;
    const d = Math.min(rem, tg);
    st = advancePlain(st, q, 0, cin, d);
    rem -= d;
  }
  return rem > 0 ? advancePlain(st, q, lam, cin, rem) : st;
}

/** Index of the cycle that holds t, so that a burst instant belongs to the cycle it starts (right-continuous). */
function cycleIndex(t0: number, tau: number, n: number, t: number): number {
  let j = Math.floor((t - t0) / tau);
  if (t0 + (j + 1) * tau <= t) j++;
  else if (j > 0 && t0 + j * tau > t) j--;
  return Math.min(n - 1, Math.max(0, j));
}

function evalSegment(g: Segment, t: number): BulkState {
  if (g.kind === 'plain') return advancePlain(g.s, g.q, g.lam, g.cin, t - g.t0);
  const j = cycleIndex(g.t0, g.tau, g.n, t);
  const x = t - (g.t0 + j * g.tau);
  if (g.kind === 'cycles') return advancePlain(cycleStart(g, j), g.q, g.lam, g.cin, x);
  return withinCycle(periodicStart(g, j), x, g.q, g.lam, g.cin, g.cGel);
}

function periodicStart(g: Periodic, j: number): BulkState {
  return { M: g.s.M, C: g.s.C, D: g.s.D + j * g.inc.D, W: g.s.W + j * g.inc.W, I: g.s.I + j * g.inc.I, Mi: g.s.Mi + j * g.inc.Mi };
}

/** Cap on events within one piece (bursts and gel crossings stepped one by one, before a cycle train settles on its limit cycle). */
const MAX_EVENTS_PER_PIECE = 100_000;
/** Relative change of the post-burst colloid between two cycles below which a cycle train is taken as periodic (numerical). */
const LIMIT_CYCLE_TOL = 1e-10;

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
    const supplyAbove = q > 0 && cin > mCrit;
    const tau = supplyAbove ? Math.log((cin - ceq) / (cin - mCrit)) / q : Infinity;
    const a = mCrit - ceq;
    let t = p.t0;
    let justBurst = false;
    // right after the washout brought C down to the gel limit: settling resumes even if rounding leaves C a hair above it
    let leftGel = false;
    for (let ev = 0; t < t1; ev++) {
      if (ev > MAX_EVENTS_PER_PIECE) throw new Error(`bulkFluid: more than ${MAX_EVENTS_PER_PIECE} events in the piece at t = ${p.t0}`);
      if (s.M >= mCrit) {
        // burst: the excess over amorphous saturation leaves the monomer for the colloid pool (OBT 1.2)
        s = { ...s, C: s.C + (s.M - ceq), M: ceq };
        justBurst = true;
        leftGel = false;
      }
      // the periodic regime: right after a burst, with a supply above S_crit c_eq, every cycle follows the same law
      if (justBurst && supplyAbove) {
        const n = Math.floor((t1 - t) / tau);
        if (n >= 1) {
          const cStar = a / -Math.expm1(-(q + p.lambda) * tau);
          // every post-burst value lies between C and C*, every pre-burst value between C r and C* r: jump in closed form when all
          // sit on one side of the gel limit (with lambda_s = 0 above it the jump uses the washout alone)
          const below = Math.max(s.C, cStar) < cGel;
          const rGel = Math.exp(-q * tau);
          const cStarGel = a / -Math.expm1(-q * tau);
          const above = Math.min(s.C, cStarGel) * rGel >= cGel;
          let g: Segment | undefined;
          if (below || above) {
            g = { kind: 'cycles', t0: t, s, q, lam: below ? p.lambda : 0, cin, ceq, tau, n, a };
            s = cycleStart(g, n);
          } else {
            // C crosses the gel limit within a cycle: step whole cycles until the post-burst C repeats, then jump the rest
            const end = withinCycle(s, tau, q, p.lambda, cin, cGel);
            const next = end.C + (end.M - ceq);
            if (Math.abs(next - s.C) <= LIMIT_CYCLE_TOL * Math.max(s.C, a)) {
              // a periodic cycle leaves M and C as they were, so it must carry out what it brought in: the washout takes the last
              // rounding of the limit cycle, and conservation holds exactly however many cycles are jumped
              const inc = { M: 0, C: 0, D: end.D - s.D, W: end.I - s.I - (end.D - s.D), I: end.I - s.I, Mi: end.Mi - s.Mi };
              g = { kind: 'periodic', t0: t, s, inc, q, lam: p.lambda, cin, cGel, tau, n };
              s = periodicStart(g, n);
            } else {
              g = { kind: 'periodic', t0: t, s, inc: { ...end, M: 0, C: 0 }, q, lam: p.lambda, cin, cGel, tau, n: 1 };
              s = { ...end, C: next, M: ceq };
            }
          }
          segs.push(g);
          t += g.n * tau;
          justBurst = true;
          continue;
        }
      }
      const gel = s.C >= cGel && !leftGel;
      const lam = gel ? 0 : p.lambda;
      let next = t1;
      let event: 'none' | 'burst' | 'gel' = 'none';
      if (supplyAbove && s.M < mCrit) {
        const tb = t + Math.log((cin - s.M) / (cin - mCrit)) / q;
        if (tb < next) { next = tb; event = 'burst'; }
      }
      if (gel && q > 0) {
        const tg = t + Math.log(s.C / cGel) / q;
        if (tg < next) { next = tg; event = 'gel'; }
      }
      if (next > t) {
        segs.push({ kind: 'plain', t0: t, s, q, lam, cin });
        s = advancePlain(s, q, lam, cin, next - t);
        if (!gel) leftGel = false;
      }
      t = next;
      justBurst = false;
      if (event === 'burst') {
        s = { ...s, C: s.C + (s.M - ceq), M: ceq };
        justBurst = true;
        leftGel = false;
      } else if (event === 'gel') {
        leftGel = true;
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

/** Forcing pieces per stage at least (numerical): the grid of a stage is at most its duration / BULK_PIECES_PER_STAGE. */
export const BULK_PIECES_PER_STAGE = 400;

/** Breakpoints of every track of a stage (its own tracks and its fluid block), as stage fractions. */
function trackBreaks(stage: Preset['stages'][number]): number[] {
  const xs: number[] = [];
  const add = (v: unknown) => {
    const pts = (v as { pts?: unknown })?.pts;
    if (Array.isArray(pts)) for (const pt of pts) if (Array.isArray(pt) && typeof pt[0] === 'number') xs.push(pt[0]);
  };
  for (const v of Object.values(stage)) add(v);
  for (const v of Object.values(stage.fluid ?? {})) add(v);
  for (const m of stage.minerals ?? []) add(m.drive);
  return xs;
}

/**
 * Forcing pieces of a preset, each held at its midpoint value. Cut at stage starts and track breakpoints, and on a grid per stage no
 * coarser than a quarter of the shortest pulse edge, a sixteenth of the shortest oscillator cycle, or 1/400 of the stage. The grid does
 * not depend on `yearsPerStep`, so the numerical step does not change the reservoir.
 */
export function bulkForcing(preset: Preset, params: ParamValues, bulk: BulkSettings = DEFAULT_BULK): BulkForcing[] {
  const ts: number[] = [];
  let st = 0;
  for (const s of preset.stages) {
    const dur = s.durationYears;
    let h = dur / BULK_PIECES_PER_STAGE;
    if (s.pulse) {
      const shortest = s.pulse.periodYears * (1 - Math.min(0.9, s.pulse.jitter ?? 0));
      h = Math.min(h, (shortest * Math.max(0.02, Math.min(s.pulse.edge ?? 0.1, s.pulse.duty, 1 - s.pulse.duty))) / 4);
    }
    if (s.oscillator) {
      const o = s.oscillator;
      const x0 = Math.min(o.threshold - 0.02, Math.max(0.02, o.reset * (1 + o.jitter)));
      h = Math.min(h, oscillatorPeriodYears(o, x0) / 16);
    }
    h = Math.max(h, dur / 1e5);
    const cuts = new Set<number>([0, dur]);
    for (const x of trackBreaks(s)) if (x > 0 && x < 1) cuts.add(x * dur);
    const n = Math.ceil(dur / h);
    for (let k = 1; k < n; k++) cuts.add((k * dur) / n);
    for (const c of [...cuts].sort((x, y) => x - y)) ts.push(st + c);
    st += dur;
  }
  const uniq = ts.filter((t, i) => i === 0 || t > ts[i - 1]);
  const q = bulk.exchangePerKyr / 1000;
  const out: BulkForcing[] = [];
  for (let i = 0; i + 1 < uniq.length; i++) {
    const t0 = uniq[i], t1 = uniq[i + 1];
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
