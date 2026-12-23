import { describe, expect, it } from 'vitest';
import { bulkForcing, compileBulkTimeline, sedimentVolumeFraction, solveBulk, usesBulkFluid, type BulkForcing, type BulkState } from '../src/sim/bulkFluid';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { defaultParams, resolveParams } from '../src/sim/params';
import { PRESETS, getPreset, presetDurationYears } from '../src/sim/presets';
import { compositionAt, stageStarts } from '../src/sim/timeline';

const CEQ = 400;
const piece = (o: Partial<BulkForcing> & { t0: number; t1: number }): BulkForcing => ({ cin: 500, ceq: CEQ, sCrit: 2, q: 0, lambda: 0, cGel: 1e9, ...o });
/** Silica in the reservoir and the ledger; constant when nothing is lost (M + C + D + W - I). */
const total = (s: BulkState) => s.M + s.C + s.D + s.W - s.I;

describe('bulk colloid reservoir (issue 79): closed forms', () => {
  it('a burst moves M - c_eq into the colloid pool and conserves silica', () => {
    const tl = solveBulk([piece({ t0: 0, t1: 10 })], 3 * CEQ);
    const s = tl.at(0);
    expect(s.M).toBe(CEQ);
    expect(s.C).toBe(2 * CEQ);
    expect(total(s)).toBe(3 * CEQ);
  });

  it('zero-loss case (q = 0): C = A exp(-lambda t), D = A (1 - exp(-lambda t)), M stays at saturation', () => {
    const lambda = 0.3;
    const tl = solveBulk([piece({ t0: 0, t1: 100, lambda })], 3 * CEQ);
    const A = 2 * CEQ;
    for (const t of [0, 0.5, 2, 7.25, 40]) {
      const s = tl.at(t);
      expect(s.M).toBe(CEQ);
      expect(s.C).toBeCloseTo(A * Math.exp(-lambda * t), 9);
      expect(s.D).toBeCloseTo(A * (1 - Math.exp(-lambda * t)), 9);
      expect(s.W).toBe(0);
    }
  });

  it('exponential case: one burst, then washout and settling; D tends to A lambda / (q + lambda)', () => {
    const q = 0.05, lambda = 0.2, cin = 1.5 * CEQ;
    const tl = solveBulk([piece({ t0: 0, t1: 2000, q, lambda, cin })], 3 * CEQ);
    const A = 2 * CEQ, k = q + lambda;
    for (const t of [1, 10, 33.3]) {
      const s = tl.at(t);
      expect(s.C).toBeCloseTo(A * Math.exp(-k * t), 9);
      expect(s.D).toBeCloseTo((A * lambda * (1 - Math.exp(-k * t))) / k, 9);
      expect(s.M).toBeCloseTo(cin + (CEQ - cin) * Math.exp(-q * t), 9);
    }
    expect(tl.at(2000).D).toBeCloseTo((A * lambda) / k, 9);
  });

  it('particles keep settling after the supersaturation falls below S_crit', () => {
    const tl = solveBulk([piece({ t0: 0, t1: 100, q: 0.01, lambda: 0.1, cin: 1.2 * CEQ })], 3 * CEQ);
    for (const [a, b] of [[1, 2], [5, 6], [20, 30]]) {
      expect(tl.at(a).M / CEQ).toBeLessThan(2);
      expect(tl.between(a, b).sediment).toBeGreaterThan(0);
    }
  });

  it('F = 0 (lambda 0) gives no sediment at all, also with bursts and exchange', () => {
    const tl = solveBulk([piece({ t0: 0, t1: 500, q: 0.2, lambda: 0, cin: 3 * CEQ })], 3 * CEQ);
    for (const t of [0, 1, 17, 250, 500]) expect(tl.at(t).D).toBe(0);
    expect(tl.at(250).C).toBeGreaterThan(0);
  });

  it('above the gel limit nothing settles until the washout brings C back under it', () => {
    const q = 0.1, lambda = 1, cGel = CEQ;
    const tl = solveBulk([piece({ t0: 0, t1: 100, q, lambda, cin: CEQ, cGel })], 3 * CEQ); // C = 2 c_gel after the burst
    const tg = Math.log(2) / q;
    expect(tl.at(tg * 0.99).D).toBe(0);
    expect(tl.at(tg * 0.99).C).toBeGreaterThan(cGel);
    expect(tl.at(tg + 5).D).toBeGreaterThan(0);
    expect(total(tl.at(100))).toBeCloseTo(3 * CEQ, 6);
  });

  it('a supply above S_crit c_eq makes a sawtooth; the jumped cycles equal stepping them one by one', () => {
    const q = 2, lambda = 5, cin = 3 * CEQ;
    const tau = Math.log((cin - CEQ) / (cin - 2 * CEQ)) / q;
    const jumped = solveBulk([piece({ t0: 0, t1: 300, q, lambda, cin })], CEQ);
    // pieces shorter than one cycle never take the jump
    const fine: BulkForcing[] = [];
    for (let k = 0; k < 3000; k++) fine.push(piece({ t0: k * 0.1, t1: (k + 1) * 0.1, q, lambda, cin }));
    const stepped = solveBulk(fine, CEQ);
    expect(tau).toBeGreaterThan(0.1);
    expect(jumped.segments).toBeLessThan(10);
    for (const t of [0.3, 7.77, 123.4, 299.9]) {
      const a = jumped.at(t), b = stepped.at(t);
      for (const k of ['M', 'C', 'D', 'W', 'I', 'Mi'] as const) expect(a[k]).toBeCloseTo(b[k], 6);
      expect(a.M).toBeLessThanOrEqual(2 * CEQ * (1 + 1e-12));
      expect(a.M).toBeGreaterThanOrEqual(CEQ);
    }
  });

  it('a reservoir exactly at S_crit c_eq bursts at once (no plain exchange above the threshold)', () => {
    const p = piece({ t0: 0, t1: 10, cin: 1200, ceq: 400, sCrit: 2, q: 1 });
    const tl = solveBulk([p], 800);
    expect(tl.at(0).M).toBe(400);
    expect(tl.at(0).C).toBe(400);
    for (const t of [0.5, 5, 9.9]) expect(tl.at(t).M).toBeLessThanOrEqual(800 * (1 + 1e-9));
    const two = solveBulk([piece({ ...p, t1: 1 }), piece({ ...p, t0: 1, t1: 2 })], 800);
    expect(two.at(0.9).M).toBeLessThanOrEqual(800 * (1 + 1e-9));
  });

  /** The same forcing cut into pieces shorter than one cycle, so the solver never jumps cycles. */
  const fine = (o: Partial<BulkForcing>, T: number, dt: number) => {
    const out: BulkForcing[] = [];
    for (let k = 0; k * dt < T; k++) out.push(piece({ ...o, t0: k * dt, t1: Math.min(T, (k + 1) * dt) }));
    return out;
  };
  const sameState = (a: BulkState, b: BulkState, digits: number) => {
    for (const k of ['M', 'C', 'D', 'W', 'I', 'Mi'] as const) expect(a[k] / Math.max(1, Math.abs(b[k]))).toBeCloseTo(b[k] / Math.max(1, Math.abs(b[k])), digits);
  };

  it('above the gel limit all the time, the jumped cycles use the washout alone and equal stepping them', () => {
    const o = { q: 2, lambda: 5, cin: 3 * CEQ, cGel: 50 };
    const jumped = solveBulk([piece({ ...o, t0: 0, t1: 300 })], CEQ);
    const stepped = solveBulk(fine(o, 300, 0.1), CEQ);
    expect(jumped.segments).toBeLessThan(10);
    for (const t of [0.3, 7.77, 123.4, 299.9]) sameState(jumped.at(t), stepped.at(t), 8);
    expect(jumped.at(300).D).toBe(0);
  });

  it('when C crosses the gel limit in every cycle, the train settles on its limit cycle and the cost does not grow with time', () => {
    const o = { q: 2, lambda: 5, cin: 3 * CEQ, cGel: 420 };
    const jumped = solveBulk([piece({ ...o, t0: 0, t1: 30_000 })], CEQ);
    expect(jumped.segments).toBeLessThan(500);
    const stepped = solveBulk(fine(o, 300, 0.1), CEQ);
    for (const t of [0.3, 7.77, 123.4, 299.9]) sameState(jumped.at(t), stepped.at(t), 6);
    expect(jumped.at(30_000).D).toBeGreaterThan(0);
    expect(total(jumped.at(30_000)) / CEQ).toBeCloseTo(1, 6);
  });

  it('is right-continuous at every burst instant of a cycle train', () => {
    const q = 2, cin = 3 * CEQ;
    const tau = Math.log((cin - CEQ) / (cin - 2 * CEQ)) / q;
    // starting at S_crit c_eq the first burst is at t = 0, so the train starts there and its bursts fall on j * tau
    const tl = solveBulk([piece({ t0: 0, t1: 300, q, lambda: 1, cin })], 2 * CEQ);
    for (let j = 0; j * tau < 299; j++) expect(tl.at(j * tau).M).toBeLessThan(1.01 * CEQ);
  });

  it('conserves silica through bursts, cycles, gel and changing forcing', () => {
    const pieces: BulkForcing[] = [
      piece({ t0: 0, t1: 50, q: 0.3, lambda: 2, cin: 3 * CEQ }),
      piece({ t0: 50, t1: 80, q: 0.3, lambda: 0, cin: 1.5 * CEQ, ceq: 300 }),
      piece({ t0: 80, t1: 81, q: 0.3, lambda: 1, cin: 4 * CEQ, ceq: 200, sCrit: 1.8, cGel: 500 }),
      piece({ t0: 81, t1: 400, q: 0.01, lambda: 0.5, cin: 100, ceq: 350 }),
    ];
    const tl = solveBulk(pieces, 500);
    for (let t = 0; t <= 400; t += 3.7) expect(total(tl.at(t)) / 500).toBeCloseTo(1, 9);
  });

  it('queries in any order give identical results, and batching steps does not change the integrated deposit', () => {
    const pieces = bulkForcing(getPreset('thunderegg'), resolveParams(getPreset('thunderegg').params));
    const tl = solveBulk(pieces, pieces[0].cin);
    const ts = Array.from({ length: 200 }, (_, k) => ((k * 7919) % 200) * (tl.total / 200));
    const first = ts.map((t) => tl.at(t));
    const again = [...ts].reverse().map((t) => tl.at(t)).reverse();
    expect(again).toEqual(first);
    const t0 = 1000, t1 = 9000;
    let sum = 0;
    for (let k = 0; k < 400; k++) sum += tl.between(t0 + (k * (t1 - t0)) / 400, t0 + ((k + 1) * (t1 - t0)) / 400).sediment;
    expect(sum).toBeCloseTo(tl.between(t0, t1).sediment, 6);
  });

  it('a settling event shorter than one step still deposits its full mass in that step', () => {
    const q = 0.01, lambda = 1 / defaultParams().colloidSettleYears;
    const tl = solveBulk([piece({ t0: 0, t1: 1000, q, lambda, cin: CEQ })], 3 * CEQ);
    const k = q + lambda;
    const full = (2 * CEQ * lambda) / k;
    expect(tl.between(0, 20).sediment).toBeCloseTo(full * (1 - Math.exp(-20 * k)), 9);
    expect(tl.between(0, 20).sediment / full).toBeGreaterThan(0.999);
  });

  it('meanM is the time average of the sawtooth, not a sample of it', () => {
    const q = 2, cin = 3 * CEQ;
    const tl = solveBulk([piece({ t0: 0, t1: 1000, q, lambda: 1, cin })], CEQ);
    const m = tl.between(100, 120).meanM;
    expect(m).toBeGreaterThan(CEQ);
    expect(m).toBeLessThan(2 * CEQ);
    let avg = 0;
    for (let k = 0; k < 20000; k++) avg += tl.at(100 + (k + 0.5) * 0.001).M;
    expect(Math.abs(m - avg / 20000) / m).toBeLessThan(1e-4); // midpoint rule on the jumps
  });
});

describe('bulk colloid reservoir: presets', () => {
  it('only presets with a fluid block run the reservoir', () => {
    expect(Object.keys(PRESETS).filter((id) => usesBulkFluid(PRESETS[id])).sort()).toEqual(['parana-amethyst', 'thunderegg']);
  });

  for (const id of ['thunderegg', 'parana-amethyst']) {
    it(`${id}: compiles deterministically, conserves silica and settles sediment in its flocculated stages`, () => {
      const pr = getPreset(id);
      const params = resolveParams(pr.params);
      const a = compileBulkTimeline(pr, params), b = compileBulkTimeline(pr, params);
      const T = presetDurationYears(pr);
      const m0 = a.at(0).M + a.at(0).C;
      for (let k = 0; k <= 50; k++) {
        const t = (k / 50) * T;
        expect(a.at(t)).toEqual(b.at(t));
        const s = a.at(t);
        expect((s.M + s.C + s.D + s.W - s.I) / m0).toBeCloseTo(1, 6);
        expect(s.C).toBeGreaterThanOrEqual(0);
        expect(s.D).toBeGreaterThanOrEqual(0);
      }
      expect(a.at(T).D).toBeGreaterThan(0);
    });
  }

  it('the reservoir does not depend on the numerical step (yearsPerStep)', () => {
    for (const id of ['thunderegg', 'parana-amethyst']) {
      const pr = getPreset(id);
      const T = presetDurationYears(pr);
      const D = (yearsPerStep: number) => compileBulkTimeline(pr, resolveParams(pr.params, { yearsPerStep })).at(T).D;
      expect(D(1000)).toBe(D(20));
      expect(D(20000)).toBe(D(20));
    }
  });

  it('thunderegg at the extremes of the sliders (gel 0.5 g/L, fast exchange) compiles and conserves silica', () => {
    const pr = getPreset('thunderegg');
    const tl = compileBulkTimeline(pr, resolveParams(pr.params, { colloidGelGL: 0.5, bulkExchangePerKyr: 5000, colloidSettleYears: 0.1 }));
    const T = presetDurationYears(pr);
    const m0 = tl.at(0).M + tl.at(0).C;
    for (const t of [0, T / 3, T]) {
      const s = tl.at(t);
      expect((s.M + s.C + s.D + s.W - s.I) / m0).toBeCloseTo(1, 6);
    }
    expect(tl.at(T).D).toBeGreaterThan(0);
  });

  it('Paraná: the steady chalcedony supply makes no sol, the silica spikes do', () => {
    const pr = getPreset('parana-amethyst');
    const params = resolveParams(pr.params);
    const si = pr.stages.findIndex((s) => s.name === 'chalcedony');
    const t0 = stageStarts(pr)[si], dur = pr.stages[si].durationYears;
    const tl = compileBulkTimeline(pr, params);
    const forcing = bulkForcing(pr, params);
    // the inflow is above S_crit at the spikes and below it in the steady part
    const sAm = (f: number) => {
      const fc = forcing.find((x) => x.t0 <= t0 + f * dur && t0 + f * dur < x.t1)!;
      return fc.cin / fc.ceq / fc.sCrit;
    };
    expect(sAm(0.033)).toBeGreaterThan(1);
    expect(sAm(0.5)).toBeLessThan(1);
    expect(tl.between(t0, t0 + 0.1 * dur).sediment).toBeGreaterThan(0);
    expect(tl.between(t0 + 0.4 * dur, t0 + 0.6 * dur).sediment).toBe(0);
  });

  it('thunderegg: the water-level stage settles more than the wall stage, where the supply stays under S_crit', () => {
    const pr = getPreset('thunderegg');
    const tl = compileBulkTimeline(pr, resolveParams(pr.params));
    const st = stageStarts(pr);
    const per = (i: number) => tl.between(st[i], st[i] + pr.stages[i].durationYears).sediment / pr.stages[i].durationYears;
    expect(per(2)).toBeGreaterThan(10 * per(1));
  });
});

describe('sediment volume (OBT 2.2 mass per episode)', () => {
  it('one fill of a 5 cm cavity at S_am 2 and 25 °C leaves about 6 µm at porosity 0.5', () => {
    const um = sedimentVolumeFraction(amorphousSilicaSolubilityPpm(25), 0.5) * 5e4;
    expect(um).toBeGreaterThan(5);
    expect(um).toBeLessThan(7);
  });
});

describe('exchange rate per preset (issue 79, docs/sim-model.md "Exchange rate per preset")', () => {
  it('follows from the mass balance q = 2.65e6 f / (dC T) with the documented f, dC and T', () => {
    for (const [id, si, f, dC, T, settled] of [['thunderegg', 2, 0.21, 183, 4.7, 0.93], ['parana-amethyst', 1, 0.041, 244, 22.5, 1]] as const) {
      const pr = getPreset(id), pa = resolveParams(pr.params), tl = compileBulkTimeline(pr, pa);
      const t0 = stageStarts(pr)[si], dur = pr.stages[si].durationYears, n = 20_000, h = dur / n;
      let years = 0, drop = 0;
      for (let k = 0; k < n; k++) {
        const t = t0 + k * h, c = compositionAt(pr, pa, t + h / 2);
        if (c.fluid.sAm <= c.fluid.sCrit) continue;
        years += h;
        drop += (c.silicaPpm - tl.between(t, t + h).meanM) * h;
      }
      const share = tl.between(t0, t0 + dur).sediment / 2.65e6; // solid quartz per volume of fluid
      expect(years / 1000 / T, `${id} T`).toBeCloseTo(1, 1);
      expect(drop / years / dC, `${id} dC`).toBeCloseTo(1, 1);
      expect(share / f, `${id} f`).toBeCloseTo(1, 1);
      expect((2.65e6 * f) / (dC * T) / settled / pa.bulkExchangePerKyr, `${id} q`).toBeCloseTo(1, 1);
    }
  });
});
