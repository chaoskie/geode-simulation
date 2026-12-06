import { describe, expect, it } from 'vitest';
import { resolveParams } from '../src/sim/params';
import { PRESETS, validatePreset } from '../src/sim/presets';
import { compositionAt } from '../src/sim/timeline';
import {
  DIALS, applyKind, buildPreset, dialUse, dialValue, groupedParams, noTweaks, paramNote, pendingChanges, readoutText, setDial, stageReadouts,
} from '../src/ui/tweaks';

const parana = PRESETS['parana-amethyst'];
const params = (p = parana, o = {}) => resolveParams(p.params, o);
const dial = (id: string) => DIALS.find((d) => d.id === id)!;

describe('depth dials', () => {
  it('puts the four depth parameters in their own category', () => {
    const keys = groupedParams().find((g) => g.category.id === 'depth')!.params.map((p) => p.key);
    expect(keys.sort()).toEqual(['depthScale', 'fluidPressureRatio', 'geothermalGradientCPerKm', 'surfaceTempC']);
    for (const k of keys) expect(applyKind(k)).toBe('regrow');
  });

  it('leaves a preset untouched at zero burial', () => {
    expect(buildPreset(parana, noTweaks())).toBe(parana);
  });

  it('burial gives a depth to every stage without one and keeps the stage temperatures', () => {
    const p = buildPreset(parana, { ...noTweaks(), burialM: 2000 });
    expect(p.stages.every((s) => s.depthM)).toBe(true);
    expect(validatePreset(p)).toEqual([]);
    const a = compositionAt(parana, params(), 1e5), b = compositionAt(p, params(), 1e5);
    expect(b.tempC).toBe(a.tempC);
    expect(b.depthM).toBeCloseTo(2000, 6);
    expect(b.pressureBar).toBeGreaterThan(190);
    expect(b.pressureBar).toBeGreaterThan(a.pressureBar);
    expect(parana.stages.some((s) => s.depthM)).toBe(false); // the source preset is not edited
  });

  it('clamps burial to the dial range and counts it as a pending regrow', () => {
    expect(setDial(dial('burial'), parana, noTweaks(), 1e9).burialM).toBe(6000);
    expect(setDial(dial('burial'), parana, noTweaks(), -5).burialM).toBe(0);
    const w = setDial(dial('burial'), parana, noTweaks(), 1500);
    expect(pendingChanges(noTweaks(), w)).toEqual(['burial']);
    expect(dialValue(dial('burial'), parana, w)).toBe(1500);
  });

  it('says what each depth dial does for presets without a depth track', () => {
    for (const p of Object.values(PRESETS)) {
      if (p.stages.some((s) => s.depthM)) continue;
      expect(dialUse(dial('burial'), p)).toMatchObject({ shown: true, effective: true });
      expect(dialUse(dial('burial'), p).note).toMatch(/pressure only/);
      expect(dialUse(dial('depthscale'), p).shown).toBe(false);
      expect(dialUse(dial('gradient'), p)).toMatchObject({ shown: true, effective: false });
      expect(paramNote('geothermalGradientCPerKm', p)).not.toBeNull();
      expect(paramNote('fluidPressureRatio', p)).not.toBeNull();
    }
  });

  it('the gradient and pressure ratio act once a stage has a depth and no temperature', () => {
    const stage0 = parana.stages[0];
    const depth = { pts: [[0, 3000], [1, 3000]] as [number, number][], src: 'test' };
    const custom = { ...parana, stages: [{ ...stage0, temperatureC: undefined, depthM: depth }, ...parana.stages.slice(1)] };
    expect(dialUse(dial('gradient'), custom).effective).toBe(true);
    expect(dialUse(dial('depthscale'), custom).shown).toBe(true);
    expect(paramNote('geothermalGradientCPerKm', custom)).toBeNull();
    const warm = compositionAt(custom, params(custom, { geothermalGradientCPerKm: 40 }), 1).tempC;
    const cool = compositionAt(custom, params(custom, { geothermalGradientCPerKm: 20 }), 1).tempC;
    expect(warm - cool).toBeCloseTo(60, 6);
    const p1 = compositionAt(custom, params(custom), 1).pressureBar;
    const p2 = compositionAt(custom, params(custom, { fluidPressureRatio: 2 }), 1).pressureBar;
    expect(p2 / p1).toBeCloseTo(2, 1);
  });
});

describe('P-T readout per stage', () => {
  it('has one entry per stage, matching compositionAt at the stage start', () => {
    const r = stageReadouts(parana, params());
    expect(r.map((x) => x.name)).toEqual(parana.stages.map((s) => s.name));
    const first = compositionAt(parana, params(), 0);
    expect(r[0].tempFromC).toBe(first.tempC);
    expect(r[0].pressureFromBar).toBe(first.pressureBar);
    expect(r[0].depthFromM).toBeNull(); // no depth track: no depth shown
  });
  it('shows depth and a raised pressure once burial is on, and follows the temperature offset', () => {
    const p = buildPreset(parana, { ...noTweaks(), burialM: 1000 });
    const r = stageReadouts(p, params(p, { temperatureOffsetC: 5 }))[0];
    expect(r.depthFromM).toBeCloseTo(1000, 6);
    expect(r.pressureFromBar).toBeGreaterThan(95);
    expect(r.tempFromC).toBe(compositionAt(parana, params(parana, { temperatureOffsetC: 5 }), 0).tempC);
  });
  it('formats ranges and units in plain words', () => {
    const base = { name: 's', tempFromC: 90.4, tempToC: 60.2, pressureFromBar: 420.3, pressureToBar: 420.3, depthFromM: 4300, depthToM: 4300 };
    expect(readoutText(base)).toBe('90 to 60 °C, 420 bar, depth 4.3 km');
    expect(readoutText({ ...base, tempToC: 90.2, pressureFromBar: 1.234, pressureToBar: 3.5, depthFromM: 200, depthToM: 120 })).toBe('90 °C, 1.23 to 3.5 bar, depth 200 to 120 m');
    expect(readoutText({ ...base, depthFromM: null, depthToM: null })).not.toMatch(/depth/);
  });
});
