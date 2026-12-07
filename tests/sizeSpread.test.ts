import { describe, expect, it } from 'vitest';
import commonWgsl from '../src/sim/gpu/common.wgsl?raw';
import crystalWgsl from '../src/sim/gpu/crystal.wgsl?raw';
import nucleateWgsl from '../src/sim/gpu/nucleate.wgsl?raw';
import { defaultParams, paramDef, resolveParams } from '../src/sim/params';
import { widthSpread } from '../src/sim/simulation';

describe('crystal size spread (issue 28)', () => {
  it('growth dispersion and late nucleation are sourced, ranged, tunable parameters', () => {
    for (const key of ['growthDispersion', 'lateNucleation']) {
      const d = paramDef(key);
      expect(d.uncertain).toBe(true);
      expect(d.min).toBe(0);
      expect(d.default).toBeGreaterThan(0);
      expect(d.default).toBeLessThan(d.max);
      expect(d.source).toMatch(/\w/);
    }
    expect(() => resolveParams({ growthDispersion: 0.9 })).toThrow(RangeError);
  });
  it('the rate factor is a pure function of crystal id and seed, applied to quartz only, with mean 1', () => {
    expect(commonWgsl).toContain('fn growthFactor(id: u32, sigma: f32)');
    expect(commonWgsl).toContain('hash3(id,');
    expect(commonWgsl).toContain('0.5 * sigma * sigma');
    // the sigma is the dispersion of the mineral's slot: quartz gets growthDispersion, a mineral without the parameter gets 0 (factor 1)
    expect(crystalWgsl).toContain('growthFactor(id, u.mn[slot].disp)');
    expect(nucleateWgsl).toContain('u.mn[s].nucL');
  });
  it('widthSpread gives nearest-rank percentiles and p90 / p10', () => {
    const w = Array.from({ length: 100 }, (_, i) => i + 1).reverse();
    const s = widthSpread(w);
    expect(s.p).toEqual([11, 51, 91]);
    expect(s.spread).toBeCloseTo(91 / 11, 10);
    expect(widthSpread([])).toEqual({ p: [0, 0, 0], spread: 0 });
    expect(widthSpread([2, 2, 2]).spread).toBe(1);
  });
  it('a truncated log-normal factor with the default sigma has mean 1 and the expected p90 / p10', () => {
    const sigma = defaultParams().growthDispersion;
    let x = 12345;
    const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
    const f: number[] = [];
    for (let i = 0; i < 20000; i++) {
      const z = Math.max(-2.5, Math.min(2.5, Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-6))) * Math.cos(2 * Math.PI * rnd())));
      f.push(Math.exp(sigma * z - 0.5 * sigma * sigma));
    }
    f.sort((a, b) => a - b);
    const mean = f.reduce((a, b) => a + b, 0) / f.length;
    expect(mean).toBeGreaterThan(0.97);
    expect(mean).toBeLessThan(1.03);
    expect(f[18000] / f[2000]).toBeCloseTo(Math.exp(2 * 1.2816 * sigma), 0);
  });
});
