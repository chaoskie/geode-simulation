import { describe, expect, it } from 'vitest';
import { amorphousSilicaSolubilityPpm, quartzSolubilityPpm } from '../src/sim/chemistry';
import { defaultParams, resolveParams } from '../src/sim/params';
import { PRESETS, getPreset, presetDurationYears, validatePreset } from '../src/sim/presets';
import { compositionAt, evalTrack, pulseWave, stageStarts, timelineColumn } from '../src/sim/timeline';
import { TIMELINE_SAMPLES } from '../src/sim/layout';

describe('presets', () => {
  it('registers the required presets and they validate', () => {
    for (const id of ['parana-amethyst', 'moroccan-agate', 'quartz-geode']) expect(getPreset(id).id).toBe(id);
    expect(() => getPreset('nope')).toThrow();
    for (const p of Object.values(PRESETS)) expect(validatePreset(p), p.id).toEqual([]);
  });
  it('parana goes celadonite, chalcedony, quartz, calcite; calcite is below 45 °C', () => {
    const p = getPreset('parana-amethyst');
    expect(p.stages.map((s) => s.phases[0])).toEqual(['celadonite', 'chalcedony', 'quartz', 'calcite']);
    const calcite = p.stages[3];
    for (const [, t] of calcite.temperatureC!.pts) expect(t).toBeLessThan(45);
    for (const s of p.stages) for (const [, t] of s.temperatureC!.pts) {
      expect(t).toBeGreaterThanOrEqual(15); // presets.md: Parana 15 to 80 °C, pulses to 90 °C
      expect(t).toBeLessThanOrEqual(90);
    }
  });
  it('layer stages start supersaturated in amorphous silica, quartz stages end supersaturated in quartz only', () => {
    const params = defaultParams();
    for (const p of Object.values(PRESETS)) {
      const starts = stageStarts(p);
      p.stages.forEach((s, i) => {
        const layers = s.phases.some((ph) => ph === 'chalcedony' || ph === 'opal' || ph === 'celadonite');
        const quartz = s.phases.includes('quartz');
        for (const f of [0, 0.5, 1]) {
          const c = compositionAt(p, params, starts[i] + f * s.durationYears * 0.999);
          const sAm = (evalTrack(s.silicaPpm, f) * params.silicaScale) / amorphousSilicaSolubilityPpm(c.tempC);
          const where = `${p.id}/${s.name} f=${f}`;
          // a stage that grades from layers into quartz only has to start in the layer regime and end in the quartz regime
          if (layers && (!quartz || f === 0)) expect(sAm, where).toBeGreaterThan(1);
          if (quartz && (!layers || f === 1)) {
            expect(sAm, where).toBeLessThan(1);
            expect(evalTrack(s.silicaPpm, f) / quartzSolubilityPpm(c.tempC), where).toBeGreaterThan(1);
          }
        }
      });
    }
  });
  it('the opal stage of the moroccan preset is above its opal-CT threshold', () => {
    const p = getPreset('moroccan-agate');
    const params = resolveParams(p.params);
    const i = p.stages.findIndex((s) => s.phases.includes('opal'));
    const c = compositionAt(p, params, stageStarts(p)[i] + 1000);
    expect(c.silicaPpm / amorphousSilicaSolubilityPpm(c.tempC)).toBeGreaterThan(params.opalThreshold);
  });
  it('detects broken presets', () => {
    const p = structuredClone(getPreset('quartz-geode'));
    p.stages[0].durationYears = -1;
    p.stages[1].silicaPpm.src = '';
    expect(validatePreset(p).length).toBeGreaterThanOrEqual(2);
  });
});

describe('timeline', () => {
  it('interpolates tracks piecewise linearly and clamps outside', () => {
    const tr = { pts: [[0, 0], [0.5, 10], [1, 0]] as [number, number][], src: 'x' };
    expect(evalTrack(tr, 0.25)).toBeCloseTo(5);
    expect(evalTrack(tr, 0.75)).toBeCloseTo(5);
    expect(evalTrack(tr, -1)).toBe(0);
    expect(evalTrack(tr, 2)).toBe(0);
  });
  it('walks the stages in order and reports the stage index and phases', () => {
    const p = getPreset('parana-amethyst');
    const params = defaultParams();
    const starts = stageStarts(p);
    p.stages.forEach((s, i) => {
      const c = compositionAt(p, params, starts[i] + s.durationYears / 2);
      expect(c.stage).toBe(i);
      expect(c.stageName).toBe(s.name);
    });
    expect(compositionAt(p, params, 1e12).stage).toBe(p.stages.length - 1);
  });
  it('applies temperature offset and silica scale', () => {
    const p = getPreset('quartz-geode');
    const a = compositionAt(p, defaultParams(), 500_000);
    const b = compositionAt(p, { ...defaultParams(), temperatureOffsetC: 5, silicaScale: 1.5 }, 500_000);
    expect(b.tempC - a.tempC).toBeCloseTo(5);
    expect(b.silicaPpm / a.silicaPpm).toBeCloseTo(1.5);
  });
  it('pulses go between full and low supply with the requested duty', () => {
    const pulse = { periodYears: 100, duty: 0.5, low: 0.4, edge: 0.1, src: 'x' };
    expect(pulseWave(pulse, 25)).toBeCloseTo(1);
    expect(pulseWave(pulse, 75)).toBeCloseTo(0);
    expect(pulseWave(pulse, 125)).toBeCloseTo(1);
    let on = 0;
    for (let i = 0; i < 1000; i++) if (pulseWave(pulse, i * 0.1) > 0.5) on++;
    expect(on / 1000).toBeGreaterThan(0.4);
    expect(on / 1000).toBeLessThan(0.6);
  });
  it('writes timeline columns covering the whole duration', () => {
    const p = getPreset('parana-amethyst');
    const params = defaultParams();
    const first = timelineColumn(p, params, 0);
    const last = timelineColumn(p, params, TIMELINE_SAMPLES - 1);
    expect(first.row1[3]).toBe(0);
    expect(last.row1[3]).toBe(p.stages.length - 1);
    expect(presetDurationYears(p)).toBeGreaterThan(1e6);
  });
});
