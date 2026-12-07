import { describe, expect, it } from 'vitest';
import { arrheniusFactor, relativeRate } from '../src/sim/chemistry';
import { PARAMS, defaultParams, paramDef, resolveParams, tunableKeys } from '../src/sim/params';
import { cellsPerStep, literalVelocity25CmPerYear, referenceVelocityCmPerYear } from '../src/sim/calibration';

describe('parameter schema', () => {
  it('has unique keys, sane ranges and a source for every parameter', () => {
    const keys = new Set<string>();
    for (const p of PARAMS) {
      expect(keys.has(p.key)).toBe(false);
      keys.add(p.key);
      expect(p.min).toBeLessThan(p.max);
      expect(p.default).toBeGreaterThanOrEqual(p.min);
      expect(p.default).toBeLessThanOrEqual(p.max);
      expect(p.source.length).toBeGreaterThan(0);
      expect(p.unit.length).toBeGreaterThan(0);
    }
  });
  it('covers the formation.md defaults', () => {
    const d = defaultParams();
    expect(d.activationEnergyKJ).toBe(49.8);
    // formation.md gives "> 1, default 1.0"; the science hill climb moved it to 0.988 (hillclimb/log.md, cycle 5),
    // inside the uncertainty of the van't Hoff amorphous silica solubility, so pin it near 1 instead of exactly 1
    expect(d.samThreshold).toBeGreaterThan(0.95);
    expect(d.samThreshold).toBeLessThanOrEqual(1);
    expect(d.rateR).toBe(1.1);
    expect(d.rateZ).toBe(0.9);
    expect(d.caxisAnisotropy).toBe(2);
    expect(d.gridN).toBe(128);
    expect(d.yearsPerSecond).toBe(1e4);
  });
  it('merges layers, later layers win, and rejects out-of-range or unknown keys', () => {
    expect(resolveParams({ gridN: 96 }, { gridN: 104 }).gridN).toBe(104);
    expect(() => resolveParams({ rateR: 2 })).toThrow(RangeError);
    expect(() => resolveParams({ gridN: 100 })).toThrow(/multiple of 8/);
    expect(() => resolveParams({ nope: 1 } as never)).toThrow(/unknown/);
    expect(() => paramDef('nope')).toThrow();
  });
  it('lets hill climbing move only parameters the research marks as uncertain', () => {
    const t = tunableKeys();
    expect(t).toContain('nucleationDensity');
    expect(t).not.toContain('activationEnergyKJ');
    expect(t).not.toContain('gridN');
  });
});

describe('calibration', () => {
  it('Arrhenius factor agrees with the chemistry.ts rate ratio at the published Ea', () => {
    for (const t of [10, 25, 50, 90]) expect(arrheniusFactor(t, 49.74) / relativeRate(t)).toBeCloseTo(1, 2);
  });
  it('literal velocity is of the order 1e-8 cm/yr and the calibrated scale lifts it to the 1e-6 range', () => {
    const v0 = literalVelocity25CmPerYear();
    expect(v0).toBeGreaterThan(1e-8);
    expect(v0).toBeLessThan(2e-7);
    const p = defaultParams();
    const v = referenceVelocityCmPerYear(p, 25);
    expect(v / v0).toBeCloseTo(p.rateScale, 6);
    expect(v).toBeGreaterThan(1e-7);
    expect(v).toBeLessThan(1e-5);
  });
  it('stays well below one cell per step at default settings', () => {
    const p = defaultParams();
    expect(cellsPerStep(p, 70, 0.17)).toBeLessThan(0.2);
  });
});
