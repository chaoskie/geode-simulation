import { describe, expect, it } from 'vitest';
import { PARAMS, resolveParams } from '../src/sim/params';
import { PRESETS, validatePreset } from '../src/sim/presets';
import {
  CATEGORIES, DIALS, applyKind, buildPreset, categoryOf, dialRange, dialValue, fromSlider, groupedParams, hasPulses, maxCavityScale,
  noTweaks, overridesFor, pendingChanges, pulseCount, resetParam, setDial, setParam, toSlider, valueOf,
} from '../src/ui/tweaks';

const parana = PRESETS['parana-amethyst'];
const moroccan = PRESETS['moroccan-agate'];

describe('workshop groups', () => {
  it('puts every schema parameter into exactly one known category', () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const p of PARAMS) expect(ids.has(categoryOf(p))).toBe(true);
    const listed = groupedParams().flatMap((g) => g.params.map((p) => p.key));
    expect(listed.sort()).toEqual(PARAMS.map((p) => p.key).sort());
  });
  it('knows which parameters need a regrow', () => {
    expect(applyKind('silicaScale')).toBe('regrow');
    expect(applyKind('yearsPerSecond')).toBe('live');
    expect(applyKind('heatTreatmentC')).toBe('live');
  });
});

describe('tweaks', () => {
  it('stores only values that differ from the preset baseline', () => {
    let t = setParam(moroccan, noTweaks(), 'sealThicknessCm', 6); // the preset's own value
    expect(t.params).toEqual({});
    t = setParam(moroccan, t, 'sealThicknessCm', 3);
    expect(t.params.sealThicknessCm).toBe(3);
    expect(valueOf(moroccan, t, 'sealThicknessCm')).toBe(3);
    expect(valueOf(moroccan, noTweaks(), 'sealThicknessCm')).toBe(6);
    expect(resetParam(t, 'sealThicknessCm').params).toEqual({});
  });
  it('clamps to the schema range and rounds integers, so Simulation.create never throws', () => {
    let t = setParam(parana, noTweaks(), 'silicaScale', 99);
    expect(t.params.silicaScale).toBe(2);
    t = setParam(parana, t, 'diffusionIters', 7.6);
    expect(t.params.diffusionIters).toBe(8);
    expect(() => resolveParams(parana.params, overridesFor(t))).not.toThrow();
  });
  it('lists only regrow changes as pending', () => {
    const a = noTweaks();
    let w = setParam(parana, a, 'silicaScale', 1.5);
    w = setParam(parana, w, 'yearsPerSecond', 5e4);
    w = { ...w, pulseFactor: 2, cavityScale: 0.8 };
    expect(pendingChanges(a, w).sort()).toEqual(['cavity', 'pulses', 'silicaScale']);
    expect(pendingChanges(w, w)).toEqual([]);
    expect(pendingChanges(w, a).sort()).toEqual(['cavity', 'pulses', 'silicaScale']);
  });
});

describe('preset tweaks', () => {
  it('does not mutate the source preset and returns it unchanged for default dials', () => {
    expect(buildPreset(parana, noTweaks())).toBe(parana);
    const before = JSON.stringify(parana);
    buildPreset(parana, { ...noTweaks(), pulseFactor: 2, cavityScale: 0.8 });
    expect(JSON.stringify(parana)).toBe(before);
  });
  it('doubles the pulses by halving the period, and removes them at zero', () => {
    const two = buildPreset(moroccan, { ...noTweaks(), pulseFactor: 2 });
    const idx = moroccan.stages.findIndex((s) => s.pulse);
    expect(two.stages[idx].pulse!.periodYears).toBe(moroccan.stages[idx].pulse!.periodYears / 2);
    expect(pulseCount(moroccan, 2)).toBe(pulseCount(moroccan) * 2);
    const none = buildPreset(moroccan, { ...noTweaks(), pulseFactor: 0 });
    expect(none.stages.some((s) => s.pulse)).toBe(false);
    expect(hasPulses(none)).toBe(false);
  });
  it('scales the cavity and keeps every preset valid across the dial range', () => {
    for (const p of Object.values(PRESETS)) {
      const max = maxCavityScale(p);
      expect(max).toBeGreaterThanOrEqual(1);
      for (const s of [0.6, 1, max]) {
        const built = buildPreset(p, { ...noTweaks(), cavityScale: s });
        expect(validatePreset(built)).toEqual([]);
        expect(built.cavity.cavity.radiiCm[0]).toBeCloseTo(p.cavity.cavity.radiiCm[0] * s, 9);
        for (let i = 0; i < 3; i++) expect(built.cavity.cavity.radiiCm[i]).toBeLessThan(p.cavity.nodule.radiiCm[i] * 0.9);
      }
      expect(buildPreset(p, { ...noTweaks(), cavityScale: 10 }).cavity.cavity.radiiCm[0]).toBeCloseTo(p.cavity.cavity.radiiCm[0] * max, 9);
    }
  });
});

describe('dials', () => {
  it('map to the schema ranges and defaults', () => {
    for (const d of DIALS) {
      const r = dialRange(d, parana);
      expect(r.max).toBeGreaterThan(r.min);
      const v = dialValue(d, parana, noTweaks());
      expect(v).toBeGreaterThanOrEqual(r.min);
      expect(v).toBeLessThanOrEqual(r.max);
    }
    expect(dialValue(DIALS.find((d) => d.id === 'seeds')!, parana, noTweaks())).toBe(resolveParams(parana.params).nucleationDensity);
  });
  it('write through to params, pulses and cavity', () => {
    let t = setDial(DIALS.find((d) => d.id === 'iron')!, parana, noTweaks(), 2);
    expect(t.params.feScale).toBe(2);
    t = setDial(DIALS.find((d) => d.id === 'pulses')!, parana, t, 1.5);
    expect(t.pulseFactor).toBe(1.5);
    t = setDial(DIALS.find((d) => d.id === 'cavity')!, parana, t, 5);
    expect(t.cavityScale).toBe(maxCavityScale(parana));
  });
  it('slider positions round-trip, linear and logarithmic', () => {
    const r = { min: 0.005, max: 1 };
    for (const log of [false, true]) {
      for (const v of [0.005, 0.02, 0.3, 1]) expect(fromSlider(toSlider(v, r, log), r, log)).toBeCloseTo(v, 9);
    }
    expect(fromSlider(0.5, r, true)).toBeCloseTo(Math.sqrt(0.005), 9);
  });
});

describe('every workshop slider position gives a value the simulation accepts', () => {
  it('snaps gridN to a multiple of 8 (the "gridN must be a multiple of 8" start error)', () => {
    const keokuk = PRESETS.keokuk;
    expect(setParam(keokuk, noTweaks(), 'gridN', 133).params.gridN).toBe(136);
    expect(setParam(keokuk, noTweaks(), 'gridN', 130).params.gridN).toBeUndefined(); // snapped to 128, the default: no override
    expect(setParam(keokuk, noTweaks(), 'gridN', 191).params.gridN).toBe(192);
    expect(setParam(keokuk, noTweaks(), 'gridN', 97).params.gridN).toBe(96);
    expect(resolveParams(keokuk.params, overridesFor({ ...noTweaks(), params: { gridN: 131 } })).gridN).toBe(128);
  });
  it('moving every parameter to any slider position on every preset still starts', () => {
    for (const preset of Object.values(PRESETS)) {
      for (let k = 0; k <= 40; k++) {
        let t = noTweaks();
        for (const def of PARAMS) t = setParam(preset, t, def.key, fromSlider(k / 40, def, false));
        expect(() => resolveParams(preset.params, overridesFor(t))).not.toThrow();
      }
    }
  });
});
