import { describe, expect, it } from 'vitest';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { resolveParams } from '../src/sim/params';
import { getPreset, presetDurationYears, validatePreset } from '../src/sim/presets';
import { compileBulkTimeline } from '../src/sim/bulkFluid';
import { compositionAt, stageStarts } from '../src/sim/timeline';

describe('thunderegg preset', () => {
  const p = getPreset('thunderegg');
  it('validates, uses the crack cavity and fills in the order of Holzhey 2001: opal skin, wall bands, flat bands, white band, quartz', () => {
    expect(validatePreset(p)).toEqual([]);
    expect(p.cavity.cavity.shape).toBe('crack');
    expect(p.cavity.cavity.crack?.partition).toBe('dodecahedron');
    expect(p.stages.map((s) => s.phases[0])).toEqual(['opal', 'chalcedony', 'chalcedony', 'chalcedony', 'quartz']);
    expect(p.stages.map((s) => s.name)).toEqual(['opal rim', 'banded chalcedony', 'water-level chalcedony', 'white chalcedony', 'quartz centre']);
  });
  it('has a dark wall band (Mn) before the blue-grey bands and a pigment-free white stage before the quartz', () => {
    expect(Math.max(...p.stages[0].mnPpm!.pts.map(([, v]) => v))).toBeGreaterThanOrEqual(50);
    expect(p.stages[1].mnPpm!.pts[0][1]).toBeGreaterThanOrEqual(50);
    expect(p.stages[3].pigment!.pts.every(([, v]) => v === 0)).toBe(true);
  });
  it('is hot, with a small step and a short run', () => {
    const params = resolveParams(p.params);
    expect(params.yearsPerStep).toBeLessThanOrEqual(100);
    expect(presetDurationYears(p) / params.yearsPerStep).toBeLessThan(5000);
    for (const [, v] of p.stages[1].temperatureC!.pts) expect(v).toBeGreaterThanOrEqual(150);
    // the horizontal agate is cooler than the wall agate, inside Holzhey 2001's 68 to 128 °C
    for (const [, v] of p.stages[2].temperatureC!.pts) { expect(v).toBeGreaterThanOrEqual(68); expect(v).toBeLessThanOrEqual(128); }
    for (const [, v] of p.stages[4].temperatureC!.pts) expect(v).toBeLessThanOrEqual(150);
  });
  it('the reservoir bursts only on the pulses of the water-level stage; the wall and white stages stay under S_crit', () => {
    const params = resolveParams(p.params);
    const starts = stageStarts(p);
    const rim = compositionAt(p, params, starts[0] + 10);
    expect(rim.silicaPpm / amorphousSilicaSolubilityPpm(rim.tempC)).toBeGreaterThan(rim.fluid.sCrit);
    // share of the stage with the inflow above S_crit (the supply that can make a sol)
    const share = (si: number) => {
      let above = 0, n = 0;
      for (let y = 10; y < p.stages[si].durationYears; y += 20, n++) {
        const c = compositionAt(p, params, starts[si] + y);
        if (c.silicaPpm / amorphousSilicaSolubilityPpm(c.tempC) > c.fluid.sCrit) above++;
      }
      return above / n;
    };
    // steady supply under S_crit: wall bands only
    expect(share(1)).toBe(0);
    expect(share(3)).toBe(0);
    // pulsed supply above S_crit: on part of the stage, below between pulses
    expect(share(2)).toBeGreaterThan(0.2);
    expect(share(2)).toBeLessThan(0.8);
    const mid = compositionAt(p, params, starts[2] + 100);
    expect(mid.fluid.flocBy).toBe('al');
    expect(mid.fluid.flocculation).toBeGreaterThan(0.9);
    const tl = compileBulkTimeline(p, params);
    const per = (si: number) => tl.between(starts[si], starts[si] + p.stages[si].durationYears).sediment / p.stages[si].durationYears;
    // the wall stage makes no sol of its own: only the last burst of the rim stage washes out and settles in its first years
    const own = tl.between(starts[1] + 40, starts[2]).sediment / (starts[2] - starts[1] - 40);
    expect(own).toBeLessThan(1e-6 * per(2));
    expect(per(1)).toBeLessThan(1e-3 * per(2));
    expect(per(3)).toBeLessThan(1e-3 * per(2));
  });
  it('only the water-level stage opts in to level bands, and the kernel has the sink rule', () => {
    expect(p.stages.map((s) => !!s.levelBands)).toEqual([false, false, true, false, false]);
    for (const id of ['moroccan-agate', 'quartz-geode', 'enhydro-agate', 'septarian-check']) {
      expect(getPreset(id).stages.some((s) => s.levelBands)).toBe(false);
    }
    const wgsl = growthWgsl;
    expect(wgsl).toContain('fn isSink');
    expect(wgsl).toContain('u.levelBands != 0u');
  });

});
