import { describe, expect, it } from 'vitest';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { resolveParams } from '../src/sim/params';
import { getPreset, presetDurationYears, validatePreset } from '../src/sim/presets';
import { compositionAt, stageStarts } from '../src/sim/timeline';

describe('thunderegg preset', () => {
  const p = getPreset('thunderegg');
  it('validates, uses the crack cavity and runs opal, chalcedony, white chalcedony, quartz', () => {
    expect(validatePreset(p)).toEqual([]);
    expect(p.cavity.cavity.shape).toBe('crack');
    expect(p.cavity.cavity.crack?.partition).toBe('dodecahedron');
    expect(p.stages.map((s) => s.phases[0])).toEqual(['opal', 'chalcedony', 'chalcedony', 'quartz']);
  });
  it('has a dark wall band (Mn) before the blue-grey bands and a pigment-free white stage before the quartz', () => {
    expect(Math.max(...p.stages[0].mnPpm!.pts.map(([, v]) => v))).toBeGreaterThanOrEqual(50);
    expect(p.stages[1].mnPpm!.pts[0][1]).toBeGreaterThanOrEqual(50);
    expect(p.stages[2].name).toBe('white chalcedony');
    expect(p.stages[2].pigment!.pts.every(([, v]) => v === 0)).toBe(true);
  });
  it('is hot, with a small step and a short run', () => {
    const params = resolveParams(p.params);
    expect(params.yearsPerStep).toBeLessThanOrEqual(100);
    expect(presetDurationYears(p) / params.yearsPerStep).toBeLessThan(5000);
    for (const [, v] of p.stages[1].temperatureC!.pts) expect(v).toBeGreaterThanOrEqual(150);
    for (const [, v] of p.stages[3].temperatureC!.pts) expect(v).toBeLessThanOrEqual(150);
  });
  it('the opal rim is above the opal threshold and gravity can act in the chalcedony stage', () => {
    const params = resolveParams(p.params);
    const starts = stageStarts(p);
    const rim = compositionAt(p, params, starts[0] + 10);
    expect(rim.silicaPpm / amorphousSilicaSolubilityPpm(rim.tempC)).toBeGreaterThan(params.opalThreshold);
    // the supply pulses lower the silica in the off part of each period: gravity acts at the peaks
    let peak = 0;
    for (let y = 0; y < p.stages[1].durationYears; y += 20) {
      const c = compositionAt(p, params, starts[1] + y);
      peak = Math.max(peak, c.silicaPpm / amorphousSilicaSolubilityPpm(c.tempC));
    }
    expect(peak).toBeGreaterThan(params.gravityThreshold + params.gravityRamp * 0.5);
    expect(params.gravityLayering).toBeGreaterThanOrEqual(0.8);
  });
  it('only the chalcedony stage opts in to water-level bands, and the kernel has the sink rule', () => {
    expect(p.stages.map((s) => !!s.levelBands)).toEqual([false, true, false, false]);
    for (const id of ['parana-amethyst', 'moroccan-agate', 'quartz-geode', 'enhydro-agate', 'septarian-check']) {
      expect(getPreset(id).stages.some((s) => s.levelBands)).toBe(false);
    }
    expect(resolveParams().settleStrength).toBeGreaterThan(0);
    expect(() => resolveParams({ settleStrength: 21 })).toThrow(RangeError);
    const wgsl = growthWgsl;
    expect(wgsl).toContain('fn isSink');
    expect(wgsl).toContain('u.levelBands != 0u');
  });
  it('settleWallDamp withholds deposit from non-sink cells only in a levelBands stage', () => {
    expect(resolveParams().settleWallDamp).toBeGreaterThan(0);
    expect(resolveParams(p.params).settleWallDamp).toBeGreaterThanOrEqual(0.8);
    expect(() => resolveParams({ settleWallDamp: 1 })).toThrow(RangeError);
    expect(growthWgsl).toContain('1.0 - u.settleWall');
    // the damping sits inside the levelBands branch, so every other preset is untouched
    expect(growthWgsl.indexOf("if (u.levelBands != 0u) {")).toBeLessThan(growthWgsl.indexOf("1.0 - u.settleWall"));
  });
});
