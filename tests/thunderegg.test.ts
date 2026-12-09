import { describe, expect, it } from 'vitest';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { resolveParams } from '../src/sim/params';
import { getPreset, presetDurationYears, validatePreset } from '../src/sim/presets';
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
  it('the flat-band gate is shut in the wall stage and opens only on the pulses of the water-level stage', () => {
    const params = resolveParams(p.params);
    const starts = stageStarts(p);
    const rim = compositionAt(p, params, starts[0] + 10);
    expect(rim.silicaPpm / amorphousSilicaSolubilityPpm(rim.tempC)).toBeGreaterThan(params.opalThreshold);
    const share = (si: number) => {
      let open = 0, n = 0;
      for (let y = 10; y < p.stages[si].durationYears; y += 20, n++) if (compositionAt(p, params, starts[si] + y).fluid.settleWeight > 0) open++;
      return open / n;
    };
    // steady supply under S_crit: wall bands only
    expect(share(1)).toBe(0);
    expect(share(3)).toBe(0);
    // pulsed supply above S_crit: open on part of the stage, closed between pulses
    expect(share(2)).toBeGreaterThan(0.2);
    expect(share(2)).toBeLessThan(0.8);
    const mid = compositionAt(p, params, starts[2] + 100);
    expect(mid.fluid.flocBy).toBe('al');
    expect(mid.fluid.settleWeight).toBeGreaterThan(0.9);
    expect(params.gravityLayering).toBeGreaterThanOrEqual(0.8);
  });
  it('only the water-level stage opts in to level bands, and the kernel has the sink rule', () => {
    expect(p.stages.map((s) => !!s.levelBands)).toEqual([false, false, true, false, false]);
    for (const id of ['moroccan-agate', 'quartz-geode', 'enhydro-agate', 'septarian-check']) {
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
