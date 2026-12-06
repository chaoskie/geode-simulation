import { describe, expect, it } from 'vitest';
import { CITRINE_SIGMA, HEAT_THRESHOLDS as T, PRASIOLITE_PEAK, heatColour } from '../src/render/heat';
import { applyKind, DIALS } from '../src/ui/tweaks';
import { PARAMS } from '../src/sim/params';

describe('heatColour (thresholds of Cheng and Guo 2020)', () => {
  it('leaves untreated quartz alone at 0 C and for bad input', () => {
    for (const t of [0, -5, NaN]) expect(heatColour(t)).toEqual({ amethyst: 1, smoky: 1, citrine: 0, prasiolite: 0 });
  });
  it('keeps the amethyst up to 360 C, almost bleaches it at 420 C', () => {
    expect(heatColour(250).amethyst).toBe(1);
    expect(heatColour(T.amethystStart).amethyst).toBe(1);
    expect(heatColour(380).amethyst).toBeLessThan(1);
    expect(heatColour(380).amethyst).toBeGreaterThan(0.5);
    expect(heatColour(400).amethyst).toBeLessThan(0.4);
    expect(heatColour(T.amethystGone).amethyst).toBe(0);
    expect(heatColour(600).amethyst).toBe(0);
  });
  it('fades monotonically', () => {
    let prev = 1;
    for (let t = 300; t <= 600; t += 5) { const a = heatColour(t).amethyst; expect(a).toBeLessThanOrEqual(prev + 1e-12); prev = a; }
  });
  it('has the green window at 420 to 440 C and no green outside it', () => {
    expect(heatColour(300).prasiolite).toBe(0);
    expect(heatColour(380).prasiolite).toBeLessThan(0.1 * PRASIOLITE_PEAK);
    expect(heatColour(420).prasiolite).toBeGreaterThan(0.9 * PRASIOLITE_PEAK);
    expect(heatColour(430).prasiolite).toBeGreaterThan(0.9 * PRASIOLITE_PEAK);
    expect(heatColour(500).prasiolite).toBe(0);
    expect(heatColour(560).prasiolite).toBe(0);
  });
  it('turns yellow above 440 C, deepest from about 560 C, and holds it', () => {
    expect(heatColour(400).citrine).toBe(0);
    expect(heatColour(420).citrine).toBe(0);
    expect(heatColour(460).citrine).toBeGreaterThan(0);
    expect(heatColour(500).citrine).toBeGreaterThan(heatColour(460).citrine);
    expect(heatColour(T.citrineBest).citrine).toBe(1);
    expect(heatColour(600).citrine).toBe(1);
    expect(T.alphaBeta).toBe(573);
  });
  it('bleaches smoky quartz at lower temperatures than amethyst', () => {
    expect(heatColour(150).smoky).toBe(1);
    expect(heatColour(250).smoky).toBeLessThan(1);
    expect(heatColour(T.smokyGone).smoky).toBe(0);
    expect(heatColour(250).amethyst).toBe(1);
    expect(T.smokyGone).toBeLessThan(T.amethystStart);
  });
  it('citrine absorbs blue most and red least', () => {
    expect(CITRINE_SIGMA[2]).toBeGreaterThan(CITRINE_SIGMA[1]);
    expect(CITRINE_SIGMA[1]).toBeGreaterThan(CITRINE_SIGMA[0]);
  });
});

describe('heat treatment as a display parameter', () => {
  it('applies live, is a dial, and its range covers the studied temperatures', () => {
    expect(applyKind('heatTreatmentC')).toBe('live');
    expect(DIALS.some((d) => d.key === 'heatTreatmentC')).toBe(true);
    const p = PARAMS.find((x) => x.key === 'heatTreatmentC')!;
    expect(p.scope).toBe('display');
    expect(p.default).toBe(0);
    expect(p.max).toBeGreaterThanOrEqual(600);
  });
});
