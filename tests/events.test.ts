import { describe, expect, it } from 'vitest';
import { generateCavity } from '../src/sim/cavity';
import { planEvents } from '../src/sim/events';
import { Material } from '../src/sim/layout';
import { PRESETS, getPreset, validatePreset } from '../src/sim/presets';
import type { Preset } from '../src/sim/presets/types';
import { eventPreset } from './eventPreset';

const N = 48;
const plan = (p: Preset, seed = 1, dt = 1000) => planEvents(p, generateCavity(p.cavity, N, seed), seed, dt);
const fluid = (c: Uint32Array) => c.reduce((a, v) => a + ((v & 0xff) === Material.Fluid ? 1 : 0), 0);

describe('cavity events (issue 55)', { timeout: 60_000 }, () => {
  it('presets without a rupture keep their generated grid and get no mask', () => {
    for (const p of Object.values(PRESETS).filter((q) => !q.stages.some((s) => s.rupture))) {
      const g = generateCavity(p.cavity, N, 1);
      const e = planEvents(p, g, 1, 1000);
      expect(e.events).toEqual([]);
      expect(e.mask.length).toBe(0);
      expect(e.cell).toEqual(g.cell);
    }
  });

  it('septarian: the crack cavity starts as host and opens at the fringe stage start, every cavity cell in the mask', () => {
    const p = getPreset('septarian');
    const g = generateCavity(p.cavity, N, 1);
    const e = plan(p);
    expect(fluid(e.cell)).toBe(0);
    expect(e.initialFluid).toBe(0);
    expect(e.events).toHaveLength(1);
    const ev = e.events[0];
    expect(ev.stageName).toBe('fibrous fringe');
    expect(ev.timeYears).toBe(p.stages[0].durationYears);
    expect(ev.step).toBe(p.stages[0].durationYears / 1000);
    expect(ev.cells).toBe(g.counts.cavity);
    for (let i = 0; i < g.cell.length; i++) {
      const wasFluid = (g.cell[i] & 0xff) === Material.Fluid;
      expect(e.mask[i] === ev.bit).toBe(wasFluid);
      if (wasFluid) expect(e.cell[i] & 0xff).toBe(Material.Host);
      else expect(e.cell[i]).toBe(g.cell[i]);
    }
  });

  it('is a pure function of preset, grid and seed', () => {
    const p = getPreset('septarian');
    expect(plan(p, 3).mask).toEqual(plan(p, 3).mask);
    expect(plan(p, 3).mask).not.toEqual(plan(p, 4).mask);
  });

  it('a second event with its own narrow crack network gets its own bit, step, and never touches outside cells', () => {
    const second = eventPreset(true);
    expect(validatePreset(second)).toEqual([]);
    const g = generateCavity(second.cavity, N, 1);
    const e = planEvents(second, g, 1, 1000);
    expect(e.events.map((x) => x.bit)).toEqual([1, 2]);
    const t2 = second.stages[0].durationYears + second.stages[1].durationYears + 0.5 * second.stages[2].durationYears;
    expect(e.events[1].timeYears).toBe(t2);
    expect(e.events[1].step).toBe(Math.ceil(t2 / 1000));
    expect(e.events[1].cutsDeposits).toBe(true);
    expect(e.events[1].cells).toBeGreaterThan(0);
    for (let i = 0; i < e.mask.length; i++) if (e.mask[i] & 2) expect(e.cell[i] & 0xff).not.toBe(Material.Outside);
    // the deferred cavity is unchanged by the second event
    expect(e.events[0].cells).toBe(g.counts.cavity);
  });

  it('the event step rounds up to the first step that starts at or after the event', () => {
    const p = getPreset('septarian');
    const q: Preset = { ...p, stages: p.stages.map((s, i) => (i === 1 ? { ...s, rupture: { ...s.rupture!, atFrac: 0.01 } } : s)) };
    const ev = plan(q, 1, 1000).events[0];
    expect(ev.timeYears).toBeCloseTo(10_000 + 450);
    expect(ev.step).toBe(11);
  });

  it('flags an event that never fires and a crack that breaches the nodule; counts the run cavity once per cell', () => {
    const p = getPreset('septarian');
    const last = p.stages.length - 1;
    const late: Preset = { ...p, stages: p.stages.map((s, i) => (i === 1 ? { ...s, rupture: undefined } : i === last ? { ...s, rupture: { open: 'cavity' as const, src: 'x', atFrac: 0.999 } } : s)) };
    expect(plan(late).problems.join()).toMatch(/never fires/);
    expect(plan(p).problems).toEqual([]);
    const big = eventPreset(true);
    big.stages[2] = { ...big.stages[2], rupture: { ...big.stages[2].rupture!, open: { scaleCm: 12, crack: { partition: { random: 8 }, widthCm: 0.3, taperExp: 0.2, reachFrac: 1, coreRadiusCm: 0, openFrac: 0.5 } } } };
    const b = plan(big);
    expect(b.breaches).toBeGreaterThan(0);
    expect(b.problems.join()).toMatch(/touch the outside/);
    const g = generateCavity(p.cavity, N, 1);
    expect(plan(p).cavityCells).toBe(g.counts.cavity);
    const two = plan(eventPreset(true));
    expect(two.cavityCells).toBeGreaterThan(g.counts.cavity);
    expect(two.cavityCells).toBeLessThanOrEqual(g.counts.cavity + two.events[1].cells);
  });

  it('validation: a crack event before the cavity event, and noise without a frequency, are refused', () => {
    const p = eventPreset(true);
    const early: Preset = { ...p, stages: p.stages.map((s, i) => (i === 0 ? { ...s, rupture: { ...p.stages[2].rupture!, atFrac: 0.5 } } : i === 2 ? { ...s, rupture: undefined } : s)) };
    expect(validatePreset(early).join()).toMatch(/before the event that opens the cavity/);
    const o = p.stages[2].rupture!.open as Exclude<NonNullable<Preset['stages'][number]['rupture']>['open'], 'cavity'>;
    const noisy: Preset = { ...p, stages: p.stages.map((s, i) => (i === 2 ? { ...s, rupture: { ...s.rupture!, open: { ...o, noiseAmp: 0.1 } } } : s)) };
    expect(validatePreset(noisy).join()).toMatch(/noiseAmp needs a positive noiseFreq/);
  });

  it('validation: idle stages deposit nothing, ruptures need a source, one cavity opening at most', () => {
    const p = getPreset('septarian');
    const withPhase: Preset = { ...p, stages: p.stages.map((s, i) => (i === 0 ? { ...s, phases: ['calcite'] } : s)) };
    expect(validatePreset(withPhase).join()).toMatch(/idle stage deposits nothing/);
    const noIdle: Preset = { ...p, stages: p.stages.map((s, i) => (i === 0 ? { ...s, idle: undefined } : s)) };
    expect(validatePreset(noIdle).join()).toMatch(/no phases/);
    const noSrc: Preset = { ...p, stages: p.stages.map((s, i) => (i === 1 ? { ...s, rupture: { open: 'cavity' as const, src: '' } } : s)) };
    expect(validatePreset(noSrc).join()).toMatch(/rupture has no source/);
    const twice: Preset = { ...p, stages: p.stages.map((s, i) => (i === 2 ? { ...s, rupture: { open: 'cavity' as const, src: 'x' } } : s)) };
    expect(validatePreset(twice).join()).toMatch(/more than one rupture opens the cavity/);
    const badFrac: Preset = { ...p, stages: p.stages.map((s, i) => (i === 1 ? { ...s, rupture: { ...s.rupture!, atFrac: 1 } } : s)) };
    expect(validatePreset(badFrac).join()).toMatch(/atFrac outside/);
  });
});
