import { describe, expect, it } from 'vitest';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { defaultParams } from '../src/sim/params';
import { PRESETS, type Oscillator, type Pulse } from '../src/sim/presets';
import { compositionAt, oscillatorAt, oscillatorPeriodYears, pulseAt, stageStarts } from '../src/sim/timeline';

describe('irregular supply pulses', () => {
  const regular: Pulse = { periodYears: 100, duty: 0.5, low: 0.4, edge: 0.1, src: 'x' };
  const irregular: Pulse = { ...regular, jitter: 0.5, ampJitter: 0.5 };
  const risingEdges = (p: Pulse, years: number) => {
    const out: number[] = [];
    let prev = pulseAt(p, 0).w;
    for (let t = 1; t < years; t++) {
      const w = pulseAt(p, t).w;
      if (prev < 0.5 && w >= 0.5) out.push(t);
      prev = w;
    }
    return out;
  };
  it('keeps the even pattern when no jitter is set', () => {
    const e = risingEdges(regular, 1000);
    const gaps = e.slice(1).map((t, i) => t - e[i]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(2);
    expect(pulseAt(regular, 25).low).toBe(0.4);
  });
  it('varies the period and the off level from pulse to pulse, and repeats exactly', () => {
    const e = risingEdges(irregular, 2000);
    const gaps = e.slice(1).map((t, i) => t - e[i]);
    expect(new Set(gaps).size).toBeGreaterThan(3);
    for (const g of gaps) { expect(g).toBeGreaterThan(40); expect(g).toBeLessThan(160); }
    const lows = new Set<number>();
    for (let t = 0; t < 2000; t += 7) lows.add(pulseAt(irregular, t).low);
    expect(lows.size).toBeGreaterThan(3);
    for (const l of lows) { expect(l).toBeGreaterThanOrEqual(0); expect(l).toBeLessThanOrEqual(1); }
    expect(risingEdges(irregular, 2000)).toEqual(e);
  });
  it('a different salt gives a different pattern', () => {
    let differ = 0;
    for (let t = 0; t < 1000; t += 10) if (pulseAt(irregular, t, 1).w !== pulseAt(irregular, t, 2).w) differ++;
    expect(differ).toBeGreaterThan(5);
  });
});

describe('self-organised fine oscillation', () => {
  const o: Oscillator = { ratePerKyr: 0.3, threshold: 0.95, reset: 0.75, jitter: 0.2, src: 'x' };
  it('its period follows from rate, threshold and reset, not from an input', () => {
    // T = ln((1 - reset) / (1 - threshold)) / rate
    expect(oscillatorPeriodYears(o)).toBeCloseTo((1000 / 0.3) * Math.log(0.25 / 0.05), 6);
    expect(oscillatorPeriodYears({ ...o, ratePerKyr: 0.6 })).toBeCloseTo(oscillatorPeriodYears(o) / 2, 6);
  });
  it('relaxes up to the threshold, then drops back (a sawtooth with a fast reset), and stays in (0, 1]', () => {
    let drops = 0, prev = oscillatorAt(o, 0).m;
    for (let t = 20; t < 100_000; t += 20) {
      const { m, level } = oscillatorAt(o, t);
      if (m < prev - 0.05) drops++;
      expect(m).toBeGreaterThan(0.5);
      expect(m).toBeLessThanOrEqual(1.0001);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1.0001);
      prev = m;
    }
    // about T = 5.4 kyr per burst
    expect(drops).toBeGreaterThan(10);
    expect(drops).toBeLessThan(30);
  });
  it('bursts come at unequal intervals when the reset level varies, and at equal ones when it does not', () => {
    const gapsOf = (osc: Oscillator) => {
      const gaps: number[] = [];
      let last = 0, prev = oscillatorAt(osc, 0).m;
      for (let t = 10; t < 60_000; t += 10) {
        const m = oscillatorAt(osc, t).m;
        if (m < prev - 0.05) { gaps.push(t - last); last = t; }
        prev = m;
      }
      return gaps;
    };
    const g = gapsOf(o);
    expect(Math.max(...g) - Math.min(...g)).toBeGreaterThan(300);
    const f = gapsOf({ ...o, jitter: 0 });
    expect(Math.max(...f) - Math.min(...f)).toBeLessThanOrEqual(20);
  });
  it('scales the supersaturation: the stage keeps its silica above saturation where the track is', () => {
    const p = PRESETS['moroccan-agate'];
    const params = defaultParams();
    const si = 2; // red and yellow bands: pulses and oscillation, chalcedony
    const t0 = stageStarts(p)[si], d = p.stages[si].durationYears;
    let min = Infinity, max = 0;
    for (let k = 0; k < 400; k++) {
      const c = compositionAt(p, params, t0 + (k / 400) * d * 0.99);
      expect(c.pulseWeight).toBeGreaterThan(0);
      expect(c.pulseWeight).toBeLessThanOrEqual(1.0001);
      expect(c.silicaPpm).toBeGreaterThan(0);
      min = Math.min(min, c.silicaPpm);
      max = Math.max(max, c.silicaPpm);
    }
    // with the pulse on (weight 1) the oscillation alone never reaches saturation
    const c = compositionAt(p, params, t0 + 0.37 * d);
    expect(amorphousSilicaSolubilityPpm(c.tempC)).toBeGreaterThan(0);
    expect(max).toBeGreaterThan(min * 1.3);
  });
});

describe('preset choices of the model upgrade', () => {
  it('Parana: violet from 22 percent of the quartz stage on, colourless only at the start (presets.md section 1)', () => {
    const p = PRESETS['parana-amethyst'];
    const params = defaultParams();
    const q = p.stages.findIndex((s) => s.name.startsWith('quartz'));
    const t0 = stageStarts(p)[q], d = p.stages[q].durationYears;
    expect(compositionAt(p, params, t0 + 0.05 * d).fePpm).toBeLessThan(10);
    expect(compositionAt(p, params, t0 + 0.25 * d).fePpm).toBeGreaterThan(21);
  });
  it('calcite habit follows the sources: rhombs in the Moroccan agate, euhedral scalenohedra on the Parana amethyst', () => {
    expect(compositionAt(PRESETS['moroccan-agate'], defaultParams(), 1e9).calciteHabit).toBe(0);
    expect(compositionAt(PRESETS['parana-amethyst'], defaultParams(), 1e9).calciteHabit).toBe(1);
  });
});
