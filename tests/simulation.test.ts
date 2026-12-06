import { describe, expect, it } from 'vitest';
import { cellsPerStep } from '../src/sim/calibration';
import { crystalShapeWgsl } from '../src/sim/crystalShape';
import commonWgsl from '../src/sim/gpu/common.wgsl?raw';
import finalizeWgsl from '../src/sim/gpu/finalize.wgsl?raw';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import metricsWgsl from '../src/sim/gpu/metrics.wgsl?raw';
import nucleateWgsl from '../src/sim/gpu/nucleate.wgsl?raw';
import { resolveParams } from '../src/sim/params';
import { PRESETS, presetDurationYears } from '../src/sim/presets';
import { STAT } from '../src/sim/simulation';

describe('kernel sources', () => {
  it('the shared prelude declares no bindings (they are per kernel, parsed into explicit layouts)', () => {
    expect(commonWgsl).not.toMatch(/@binding/);
  });
  it('every kernel module stays within the default limit of 8 storage buffers', () => {
    for (const src of [growthWgsl, nucleateWgsl, finalizeWgsl, metricsWgsl]) {
      const n = (src.match(/var<storage/g) ?? []).length;
      expect(n).toBeLessThanOrEqual(8);
    }
  });
  it('growth uses the shared crystal polyhedra (kind switch), not a copy', () => {
    expect(growthWgsl).toContain('crystalGauge(');
    expect(growthWgsl).not.toContain('QZ_N');
    expect(growthWgsl).not.toContain('CAL_N');
    expect(crystalShapeWgsl()).toContain('fn qzGauge');
    expect(crystalShapeWgsl()).toContain('fn crystalGauge');
  });
  it('stats offsets do not overlap', () => {
    expect(STAT.LAYER + 192).toBeLessThanOrEqual(STAT.MODE);
    expect(STAT.MODE + 5).toBeLessThanOrEqual(STAT.MAT);
    expect(STAT.MAT + 9).toBeLessThanOrEqual(STAT.RIMCNT);
    expect(STAT.RIMMAX).toBeLessThan(STAT.WORDS);
  });
});

describe('time scale of the presets', () => {
  it('every preset finishes in a few thousand steps and fibrous growth stays below one cell per step per 120 ppm', () => {
    for (const p of Object.values(PRESETS)) {
      const params = resolveParams(p.params);
      const steps = presetDurationYears(p) / params.yearsPerStep;
      expect(steps, p.id).toBeGreaterThan(100);
      expect(steps, p.id).toBeLessThan(5000);
      const cellCm = p.cavity.boxCm / params.gridN;
      let worst = 0;
      // per 120 ppm of excess; the kernels also cap fibrous growth at 0.5 cell per step
      for (const s of p.stages) for (const [, t] of s.temperatureC.pts) worst = Math.max(worst, cellsPerStep(params, t, cellCm));
      expect(worst, p.id).toBeLessThan(1);
    }
  });
});
