import { describe, expect, it } from 'vitest';
import { quartzSolubilityAtPressurePpm, quartzSolubilityPpm } from '../src/sim/chemistry';
import { defaultParams, resolveParams } from '../src/sim/params';
import { PRESETS, flat, ramp, stage, validatePreset, type Preset } from '../src/sim/presets';
import { HYDROSTATIC_BAR_PER_M, compositionAt, fluidPressureBar } from '../src/sim/timeline';
import { liquidVolumeCm3PerG, liquidVolumeM3PerKg, saturationPressureBar, saturationPressureMPa } from '../src/sim/water';

const rel = (a: number, b: number) => Math.abs(a / b - 1);

describe('IAPWS-IF97 region 4 (saturation pressure)', () => {
  it('reproduces the release test values (Table 35) to the printed digits', () => {
    expect(rel(saturationPressureMPa(300), 0.353658941e-2)).toBeLessThan(1e-8);
    expect(rel(saturationPressureMPa(500), 0.263889776e1)).toBeLessThan(1e-8);
    expect(rel(saturationPressureMPa(600), 0.123443146e2)).toBeLessThan(1e-8);
  });
  it('is within 2e-4 of the NIST saturation pressures listed in the research page', () => {
    for (const [tC, bar] of [[25, 0.03169929], [50, 0.1235195], [100, 1.01418], [150, 4.761645], [200, 15.54928]]) {
      expect(rel(saturationPressureBar(tC), bar), `${tC} C`).toBeLessThan(2e-4);
    }
  });
});

describe('IAPWS-IF97 region 1 (liquid volume)', () => {
  it('reproduces the release test values (Table 5) to the printed digits', () => {
    expect(rel(liquidVolumeM3PerKg(300, 3), 0.100215168e-2)).toBeLessThan(1e-8);
    expect(rel(liquidVolumeM3PerKg(300, 80), 0.971180894e-3)).toBeLessThan(1e-8);
    expect(rel(liquidVolumeM3PerKg(500, 3), 0.1202418e-2)).toBeLessThan(1e-8);
  });
  it('is within 0.1 % of the NIST points listed in the research page', () => {
    const pts: [number, number, number][] = [[25, 1, 0.001002962], [50, 100, 0.001007752], [100, 250, 0.001031305], [150, 500, 0.001060787], [200, 500, 0.001114864]];
    for (const [tC, bar, v] of pts) expect(rel(liquidVolumeCm3PerG(tC, bar), v * 1000), `${tC} C ${bar} bar`).toBeLessThan(1e-3);
  });
});

describe('quartz solubility versus pressure', () => {
  it('equals Rimstidt exactly at the saturation pressure, and below it', () => {
    for (const tC of [0, 25, 60, 100, 150, 200, 250]) {
      expect(quartzSolubilityAtPressurePpm(tC, saturationPressureBar(tC))).toBe(quartzSolubilityPpm(tC));
      expect(quartzSolubilityAtPressurePpm(tC, 0.001)).toBe(quartzSolubilityPpm(tC));
    }
  });
  it('reproduces the research table (+1.3 to +9 %) within 0.2 percentage points', () => {
    // docs/research/pressure-temperature.md section 2: increase in percent at 100, 250 and 500 bar
    const table: Record<number, [number, number, number]> = {
      25: [1.41, 3.49, 6.88], 50: [1.29, 3.2, 6.31], 100: [1.29, 3.2, 6.27], 150: [1.45, 3.66, 7.14], 200: [1.72, 4.6, 9.03],
    };
    for (const [t, row] of Object.entries(table)) {
      [100, 250, 500].forEach((bar, i) => {
        const pct = (quartzSolubilityAtPressurePpm(+t, bar) / quartzSolubilityPpm(+t) - 1) * 100;
        expect(Math.abs(pct - row[i]), `${t} C ${bar} bar: ${pct.toFixed(2)} %`).toBeLessThan(0.2);
      });
    }
  });
  it('rises monotonically with pressure', () => {
    let prev = 0;
    for (const bar of [20, 100, 300, 600, 1000]) {
      const c = quartzSolubilityAtPressurePpm(200, bar);
      expect(c).toBeGreaterThan(prev);
      prev = c;
    }
  });
});

describe('depth track', () => {
  const base = PRESETS['quartz-geode'];
  const deep: Preset = {
    ...base,
    id: 'test-deep',
    stages: [stage({ name: 'deep', durationYears: 100000, durationSrc: 'test', phases: ['quartz'], depthM: ramp(1000, 3000, 'test'), silicaPpm: flat(200, 'test') })],
  };
  const params = defaultParams();

  it('validates with a depth track and no temperature track, and fails with neither', () => {
    expect(validatePreset(deep)).toEqual([]);
    const none: Preset = { ...deep, stages: [stage({ name: 'x', durationYears: 1, durationSrc: 'test', phases: ['quartz'], silicaPpm: flat(1, 'test') })] };
    expect(validatePreset(none).join()).toMatch(/temperatureC or a depthM/);
    expect(validatePreset({ ...deep, stages: [{ ...deep.stages[0], depthM: flat(-5, 'test') }] }).join()).toMatch(/depthM/);
  });
  it('takes T from the gradient and the pressure from the hydrostatic column', () => {
    const c0 = compositionAt(deep, params, 0), c1 = compositionAt(deep, params, 100000);
    expect(c0.depthM).toBeCloseTo(1000, 6);
    expect(c0.tempC).toBeCloseTo(params.surfaceTempC + 30, 6);
    expect(c1.tempC).toBeCloseTo(params.surfaceTempC + 90, 6);
    expect(c1.pressureBar).toBeCloseTo(1 + HYDROSTATIC_BAR_PER_M * 3000, 6);
    expect(HYDROSTATIC_BAR_PER_M).toBeCloseTo(0.0980665, 9);
  });
  it('gives a higher quartz solubility at depth than the same temperature at saturation pressure', () => {
    const c = compositionAt(deep, params, 100000);
    expect(quartzSolubilityAtPressurePpm(c.tempC, c.pressureBar)).toBeGreaterThan(quartzSolubilityPpm(c.tempC));
  });
  it('lets a temperature track win, with depth setting only the pressure', () => {
    const p: Preset = { ...deep, stages: [{ ...deep.stages[0], temperatureC: flat(80, 'test'), depthM: flat(2000, 'test') }] };
    const c = compositionAt(p, params, 10);
    expect(c.tempC).toBe(80);
    expect(c.pressureBar).toBeCloseTo(1 + HYDROSTATIC_BAR_PER_M * 2000, 6);
  });
  it('scales with the parameters and keeps the pressure at least at saturation', () => {
    const r = resolveParams({ geothermalGradientCPerKm: 50, surfaceTempC: 0, fluidPressureRatio: 2, depthScale: 2 });
    const c = compositionAt(deep, r, 0);
    expect(c.depthM).toBeCloseTo(2000, 6);
    expect(c.tempC).toBeCloseTo(100, 6);
    expect(c.pressureBar).toBeCloseTo((1 + HYDROSTATIC_BAR_PER_M * 2000) * 2, 6);
    expect(fluidPressureBar(100, 200, 1)).toBeCloseTo(saturationPressureBar(200), 9);
    expect(() => resolveParams({ geothermalGradientCPerKm: 60 })).toThrow(RangeError);
    expect(() => resolveParams({ fluidPressureRatio: 0.5 })).toThrow(RangeError);
  });
  it('leaves presets without depth at Rimstidt and the saturation pressure', () => {
    for (const p of Object.values(PRESETS)) {
      const total = p.stages.reduce((a, s) => a + s.durationYears, 0);
      for (const t of [0, 0.5, 1]) {
        const c = compositionAt(p, params, t * total);
        expect(c.depthM).toBe(0);
        expect(quartzSolubilityAtPressurePpm(c.tempC, c.pressureBar)).toBe(quartzSolubilityPpm(c.tempC));
      }
    }
  });
});
