import { describe, expect, it } from 'vitest';
import { cellsPerStep } from '../src/sim/calibration';
import { crystalShapeWgsl } from '../src/sim/crystalShape';
import commonWgsl from '../src/sim/gpu/common.wgsl?raw';
import finalizeWgsl from '../src/sim/gpu/finalize.wgsl?raw';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import metricsWgsl from '../src/sim/gpu/metrics.wgsl?raw';
import nucleateWgsl from '../src/sim/gpu/nucleate.wgsl?raw';
import supplyWgsl from '../src/sim/gpu/supply.wgsl?raw';
import { resolveParams } from '../src/sim/params';
import { PRESETS, presetDurationYears } from '../src/sim/presets';
import { STAT } from '../src/sim/simulation';
import crystalWgsl from '../src/sim/gpu/crystal.wgsl?raw';
import { packFeRecord, unpackFeRecord } from '../src/sim/layout';
import { moroccanAgate } from '../src/sim/presets/moroccan-agate';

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
  it('chalcedony versus quartz is decided by one blended choice shared by nucleation and growth', () => {
    expect(commonWgsl).toContain('fn chooseLayer');
    expect(nucleateWgsl).toContain('chooseLayer(');
    expect(growthWgsl).toContain('chooseLayer(');
    // no knife edge left in either kernel
    expect(nucleateWgsl).not.toContain('u.ceqA * u.samThr');
    expect(growthWgsl).not.toContain('u.ceqA * u.samThr');
  });
  it('a druse feeds the fluid that touches it, and crystal cells add a reduced path to the lining thickness', () => {
    expect(supplyWgsl).toContain('u.druse');
    expect(commonWgsl).toContain('DRUSE_PATH');
    expect(growthWgsl).toContain('newThick(p, true)');
  });
  it('secondary quartz seeds need a quartz crystal under them and calcite is kept sparse', () => {
    // both are slot data now: the secondary channel (substrate mask of the mineral's own material), the spacing in cells
    expect(nucleateWgsl).toContain('u.mn[s].nucS');
    expect(nucleateWgsl).toContain('u.mn[s].subS');
    expect(nucleateWgsl).toContain('u.mn[s].spacing');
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
      for (const s of p.stages) for (const [, t] of s.temperatureC!.pts) worst = Math.max(worst, cellsPerStep(params, t, cellCm));
      expect(worst, p.id).toBeLessThan(1);
    }
  });
});

describe('crystal iron record (layout.ts, word 14)', () => {
  it('packs and unpacks front and mean, and 0 means no record', () => {
    expect(unpackFeRecord(0)).toBeNull();
    for (const [f, m] of [[0, 0], [1, 1], [0.19, 0.136], [0.032, 0.5]]) {
      const r = unpackFeRecord(packFeRecord(f, m))!;
      expect(r.front).toBeCloseTo(f, 4);
      expect(r.mean).toBeCloseTo(m, 4);
      expect(packFeRecord(f, m)).not.toBe(0);
    }
  });
  it('the kernels write it: nucleation starts it, growth updates it and a resting crystal keeps it', () => {
    expect(nucleateWgsl).toMatch(/cry\[b \+ 14u\] = fe0 \| \(fe0 << 16u\)/);
    expect(crystalWgsl).toContain('cry[b + 14u] = fePack(front) | (fePack(avg) << 16u)');
    // the early return of a crystal that does not grow must not clear the record
    expect(crystalWgsl).not.toMatch(/cry\[b \+ 14u\] = bitcast/);
  });
});

describe('moroccan agate cavity', () => {
  it('the interior stage ends before the cavity closes (open cavity, issue 28)', () => {
    const interior = moroccanAgate.stages[3];
    expect(interior.durationYears).toBeLessThan(200_000);
    expect(interior.pulse!.periodYears).toBeGreaterThanOrEqual(40_000);
    expect(moroccanAgate.stages[2].pulse!.jitter).toBeGreaterThanOrEqual(0.5);
  });
});
