import { describe, expect, it } from 'vitest';
import { TIMELINE_SAMPLES } from '../src/sim/layout';
import { defaultParams } from '../src/sim/params';
import { PRESETS, flat, stage, validatePreset, type Boiling, type PhaseName, type Preset } from '../src/sim/presets';
import { HYDROSTATIC_BAR_PER_M, compositionAt, timelineColumn } from '../src/sim/timeline';
import {
  boilingPointC, latentHeatKJPerKg, liquidEnthalpyKJPerKg, saturationPressureBar, saturationPressureMPa, saturationTemperatureK, steamFraction,
} from '../src/sim/water';

describe('IF97 saturation temperature and liquid enthalpy', () => {
  it('reproduces Table 36 of the release (backward equation 31)', () => {
    expect(saturationTemperatureK(0.1)).toBeCloseTo(0.372755919e3, 5);
    expect(saturationTemperatureK(1)).toBeCloseTo(0.453035632e3, 5);
    expect(saturationTemperatureK(10)).toBeCloseTo(0.584149488e3, 5);
  });
  it('inverts the saturation pressure of equation 29b', () => {
    for (const tK of [280, 330, 373.15, 450, 520, 600]) expect(saturationTemperatureK(saturationPressureMPa(tK))).toBeCloseTo(tK, 5);
    expect(boilingPointC(1.01325)).toBeCloseTo(100, 1);
  });
  it('reproduces the region 1 enthalpy test values of the release (Table 5)', () => {
    expect(liquidEnthalpyKJPerKg(300, 3)).toBeCloseTo(0.115331273e3, 5);
    expect(liquidEnthalpyKJPerKg(300, 80)).toBeCloseTo(0.184142828e3, 5);
    expect(liquidEnthalpyKJPerKg(500, 3)).toBeCloseTo(0.975542239e3, 5);
  });
  it('the Watson latent heat is within 3 percent of steam table values (rounded, quoted from memory, not an opened source)', () => {
    const table: [number, number][] = [[100, 2256.4], [150, 2113.2], [200, 1940.7], [250, 1715.5], [300, 1404.9]];
    for (const [c, h] of table) expect(Math.abs(latentHeatKJPerKg(c + 273.15) / h - 1)).toBeLessThan(0.03);
  });
});

describe('steam fraction of an adiabatic flash', () => {
  it('is zero when the pressure is above saturation and grows with the drop', () => {
    expect(steamFraction(200, 20, 20)).toBe(0);
    const a = steamFraction(250, 40, 20), b = steamFraction(250, 40, 5), c = steamFraction(250, 40, 1.013);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
  it('matches the textbook magnitude: 250 C liquid to 1 atm flashes to about 0.29 steam (hL 1085 to 419 kJ/kg, hfg 2257)', () => {
    expect(steamFraction(250, 40, 1.01325)).toBeGreaterThan(0.27);
    expect(steamFraction(250, 40, 1.01325)).toBeLessThan(0.31);
  });
});

// shallow and hot: 220 C reservoir fluid (Psat 23.2 bar) at 100 m (about 10.8 bar)
const hot = (boiling?: Boiling, phases: PhaseName[] = ['chalcedony', 'calcite'], depthM = 100): Preset => ({
  id: 'boil-test', label: 'boil test', description: 'test', provisional: true, end: 'drain',
  cavity: PRESETS['quartz-geode'].cavity,
  stages: [stage({
    name: 'flash', durationYears: 1000, durationSrc: 'test', phases,
    temperatureC: flat(220, 'test'), depthM: flat(depthM, 'test'), silicaPpm: flat(300, 'test'), calcite: flat(0.2, 'test'),
    ...(boiling ? { boiling } : {}),
  })],
});

describe('a boiling stage', () => {
  const p = defaultParams();
  const base = compositionAt(hot(), p, 500);
  const boil = compositionAt(hot({ src: 'test' }), p, 500);
  const gain = compositionAt(hot({ src: 'test', calciteGain: 2 }), p, 500);
  const pHydro = (1 + HYDROSTATIC_BAR_PER_M * 100) * p.fluidPressureRatio;

  it('validates, and needs a depth track', () => {
    expect(validatePreset(hot({ src: 'test' }))).toEqual([]);
    const noDepth: Preset = { ...hot({ src: 'test' }), stages: [{ ...hot({ src: 'test' }).stages[0], depthM: undefined }] };
    expect(validatePreset(noDepth).join()).toMatch(/boiling needs a depthM/);
  });
  it('without the option the stage is unchanged: T and pressure clamped to Psat(T)', () => {
    expect(base.boiling).toBe(0);
    expect(base.steamFraction).toBe(0);
    expect(base.tempC).toBe(220);
    expect(base.pressureBar).toBeCloseTo(saturationPressureBar(220), 9);
  });
  it('sets the flag, holds T at the boiling point of the pressure and keeps the pressure', () => {
    expect(boil.boiling).toBe(1);
    expect(boil.pressureBar).toBeCloseTo(pHydro, 9);
    expect(boil.tempC).toBeCloseTo(boilingPointC(pHydro), 9);
    expect(boil.tempC).toBeLessThan(220);
    expect(boil.tempC).toBeGreaterThan(170);
    expect(saturationPressureBar(boil.tempC)).toBeCloseTo(pHydro, 4);
  });
  it('concentrates the silica of the liquid by 1 / (1 - x) at the cooler temperature', () => {
    expect(boil.steamFraction).toBeGreaterThan(0.05);
    expect(boil.steamFraction).toBeLessThan(0.5);
    const am = compositionAt(hot({ src: 'test' }, ['opal']), p, 500);
    expect(am.silicaPpm).toBeCloseTo(300 / (1 - am.steamFraction), 6);
    expect(am.silicaPpm).toBeGreaterThan(300);
    expect(compositionAt(hot(undefined, ['opal']), p, 500).silicaPpm).toBeCloseTo(300, 6);
  });
  it('leaves the calcite drive alone by default and raises it by calciteGain * x when set', () => {
    expect(boil.calcite).toBe(base.calcite);
    expect(gain.calcite).toBeCloseTo(0.2 + 2 * gain.steamFraction, 12);
    expect(gain.calcite).toBeGreaterThan(boil.calcite);
  });
  it('does not boil where the pressure is above saturation (deep stage)', () => {
    const c = compositionAt(hot({ src: 'test' }, ['chalcedony', 'calcite'], 1500), p, 500);
    expect(c.boiling).toBe(0);
    expect(c.tempC).toBe(220);
    expect(c.steamFraction).toBe(0);
  });
  it('writes timeline row 2: pressure, depth, steam fraction, carbonate drive', () => {
    const col = timelineColumn(hot({ src: 'test', calciteGain: 2 }), p, TIMELINE_SAMPLES >> 1);
    expect(col.row2).toHaveLength(4);
    expect(col.row2[0]).toBeCloseTo(pHydro, 9);
    expect(col.row2[1]).toBeCloseTo(100, 9);
    expect(col.row2[2]).toBeGreaterThan(0);
    expect(col.row2[3]).toBeGreaterThan(0.2);
    expect(col.row0[0]).toBeLessThan(220);
  });
});

describe('existing presets do not change', () => {
  it('no preset has a boiling stage and none reports steam', () => {
    for (const pr of Object.values(PRESETS)) {
      expect(pr.stages.some((s) => s.boiling)).toBe(false);
      const c = compositionAt(pr, defaultParams(), 1);
      expect(c.boiling).toBe(0);
      expect(c.steamFraction).toBe(0);
    }
  });
});

describe('boiling concentrates the fluid cations like the silica (review of issue 52)', () => {
  const p = defaultParams();
  const withFluid = (boiling?: Boiling): Preset => {
    const pr = hot(boiling);
    return { ...pr, stages: [{ ...pr.stages[0], fluid: { pH: flat(7, 'test'), naMM: flat(100, 'test'), caMM: flat(2, 'test') } }] };
  };
  it('scales Na and Ca by 1 / (1 - steam) and leaves pH as given', () => {
    const still = compositionAt(withFluid(), p, 500);
    const boil = compositionAt(withFluid({ src: 'test' }), p, 500);
    expect(boil.steamFraction).toBeGreaterThan(0.05);
    const k = 1 / (1 - boil.steamFraction);
    expect(still.fluid.naMM).toBe(100);
    expect(boil.fluid.naMM).toBeCloseTo(100 * k, 9);
    expect(boil.fluid.caMM).toBeCloseTo(2 * k, 9);
    expect(boil.fluid.pH).toBe(7);
    expect(validatePreset(withFluid({ src: 'test' }))).toEqual([]);
  });
});
