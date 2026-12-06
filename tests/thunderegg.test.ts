import { describe, expect, it } from 'vitest';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { resolveParams } from '../src/sim/params';
import { getPreset, presetDurationYears, validatePreset } from '../src/sim/presets';
import { compositionAt, stageStarts } from '../src/sim/timeline';

describe('thunderegg preset', () => {
  const p = getPreset('thunderegg');
  it('validates, uses the crack cavity and runs opal, chalcedony, quartz', () => {
    expect(validatePreset(p)).toEqual([]);
    expect(p.cavity.cavity.shape).toBe('crack');
    expect(p.cavity.cavity.crack?.partition).toBe('dodecahedron');
    expect(p.stages.map((s) => s.phases[0])).toEqual(['opal', 'chalcedony', 'quartz']);
  });
  it('is hot, with a small step and a short run', () => {
    const params = resolveParams(p.params);
    expect(params.yearsPerStep).toBeLessThanOrEqual(100);
    expect(presetDurationYears(p) / params.yearsPerStep).toBeLessThan(5000);
    for (const [, v] of p.stages[1].temperatureC!.pts) expect(v).toBeGreaterThanOrEqual(150);
    for (const [, v] of p.stages[2].temperatureC!.pts) expect(v).toBeLessThanOrEqual(150);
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
});
