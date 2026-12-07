import { describe, expect, it } from 'vitest';
import { cavityIsEnclosed, generateCavity, type CavitySpec } from '../src/sim/cavity';
import { PRESETS, getPreset, validatePreset } from '../src/sim/presets';
import { septarianBlocksCavity } from './cavityFixtures';

const same = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('septarian preset', () => {
  const p = getPreset('septarian');
  it('is listed, validates, and runs cementation, fringe, white calcite, yellow spar (wall calcite) at body temperatures', () => {
    expect(Object.keys(PRESETS)).toContain('septarian');
    expect(validatePreset(p)).toEqual([]);
    expect(p.stages.map((s) => s.phases[0])).toEqual([undefined, 'calciteFringe', 'calcite', 'calcite']);
    expect(p.stages[0].idle).toBe(true);
    expect(p.stages.slice(2).map((s) => s.calciteSubstrate)).toEqual(['wall', 'wall']);
    // issue 41 / ref-38: a low-Fe white generation, then a higher-Fe yellow one
    expect(Math.max(...p.stages[2].fePpm!.pts.map(([, v]) => v))).toBeLessThan(Math.min(...p.stages[3].fePpm!.pts.map(([, v]) => v)));
    for (const s of p.stages) for (const [, t] of s.temperatureC!.pts) { expect(t).toBeGreaterThanOrEqual(9); expect(t).toBeLessThanOrEqual(43); }
  });
  it('opens its crack cavity at the start of the fringe stage (issue 55, Pratt 2001), not at t = 0', () => {
    expect(p.stages.map((s) => s.rupture?.open)).toEqual([undefined, 'cavity', undefined, undefined]);
    expect(p.stages[1].rupture!.atFrac ?? 0).toBe(0);
  });
  it('uses the fixture cavity', () => {
    expect(p.cavity.cavity.crack).toEqual(septarianBlocksCavity.cavity.crack);
  });
});

describe('block network (septarian preset)', { timeout: 60_000 }, () => {
  const spec = septarianBlocksCavity;
  const { blocks, ...noBlocks } = spec.cavity.crack!;
  const without: CavitySpec = { ...spec, cavity: { ...spec.cavity, crack: noBlocks } };
  it('is deterministic, enclosed, and opens more cavity than without blocks', () => {
    expect(blocks).toBeDefined();
    const a = generateCavity(spec, 64, 2), b = generateCavity(spec, 64, 2);
    expect(same(a.cell, b.cell)).toBe(true);
    expect(cavityIsEnclosed(a)).toBe(true);
    expect(a.counts.cavity).toBeGreaterThan(generateCavity(without, 64, 2).counts.cavity);
  });
  it('keeps the crack fraction in the 10 to 35 % band (targets.json, Hendry2006) on seeds 1 to 4 and varies with the seed', () => {
    const fr = [1, 2, 3, 4].map((s) => {
      const g = generateCavity(spec, 64, s);
      return g.counts.cavity / (g.counts.cavity + g.counts.host);
    });
    for (const f of fr) { expect(f).toBeGreaterThan(0.1); expect(f).toBeLessThan(0.35); }
    expect(new Set(fr.map((f) => f.toFixed(4))).size).toBeGreaterThan(1);
  });
});
