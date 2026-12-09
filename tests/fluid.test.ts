import { describe, expect, it } from 'vitest';
import {
  FLUID_INPUTS, caCritMM, flocculation, fluidStateAt, mgCritMM, naCritN, naFromNaclWtPct, solNucleationThreshold, validateFluid,
} from '../src/sim/fluid';
import { defaultParams, resolveParams } from '../src/sim/params';
import { flat, getPreset, validatePreset, type Preset } from '../src/sim/presets';
import { compositionAt, evalTrack, stageStarts } from '../src/sim/timeline';

// Reference values: docs/research/opal-banding-thresholds.md (OBT) sections 1.2, 2.2, 3 and 4.2.
describe('sol nucleation threshold S_crit(T, pH)', () => {
  it('reproduces the OBT 1.2 table (Weres 1980 crossover at 25 kT)', () => {
    const table: [number, number, number][] = [[20, 3.8, 4.7], [50, 2.95, 3.55], [75, 2.5, 2.95], [100, 2.15, 2.55], [150, 1.75, 2.05], [200, 1.5, 1.75]];
    for (const [t, ph7, ph6] of table) {
      expect(solNucleationThreshold(t, 7)).toBeCloseTo(ph7, 1);
      expect(solNucleationThreshold(t, 6)).toBeCloseTo(ph6, 1);
    }
  });
  it('separates the Weres Table 3.1 runs: homogeneous above, heterogeneous below', () => {
    // [T, S, pH, homogeneous]
    const runs: [number, number, number, boolean][] = [[50, 3.3, 7.21, true], [50, 2.75, 7.19, false], [75, 2.65, 7.0, true], [75, 1.9, 6.71, false], [100, 2.32, 6.89, true], [100, 2.04, 7.02, false]];
    // At the 25 kT of OBT 1.2 the 50 °C heterogeneous run (S 2.75, pH 7.19) comes out at 23.9 kT, just above S_crit 2.69: the printed fit
    // misplaces it by 2 % in S. The homogeneous runs sit at 16.8 to 23.1 kT and the heterogeneous ones at 23.9 to 60.5, so a crossover at 23.5 kT separates all six; both 23.5 and 25 lie inside the 22 to 30 kT the research gives.
    const at25 = runs.filter(([t, s, ph, hom]) => (s > solNucleationThreshold(t, ph)) === hom);
    expect(at25).toHaveLength(5);
    for (const [t, s, ph, hom] of runs) expect(s > solNucleationThreshold(t, ph, 23.5)).toBe(hom);
  });
  it('falls with a lower barrier and clamps pH to the fitted range', () => {
    expect(solNucleationThreshold(75, 7, 22)).toBeGreaterThan(solNucleationThreshold(75, 7, 30));
    expect(solNucleationThreshold(75, 9)).toBe(solNucleationThreshold(75, 7.3));
    expect(solNucleationThreshold(75, 4)).toBe(solNucleationThreshold(75, 5.5));
  });
});

describe('flocculation limits (Iler 1979, Metin 2010)', () => {
  it('Na limit of p.378: about 0.28 N at 25 °C and 0.13 N at 150 °C for a dilute sol, lower for more silica', () => {
    expect(naCritN(25, 0)).toBeCloseTo(0.278, 3);
    expect(naCritN(150, 0)).toBeCloseTo(0.128, 3);
    expect(naCritN(25, 1)).toBeLessThan(naCritN(25, 0));
    expect(naCritN(300, 0)).toBe(0.02);
  });
  it('Ca limit of Fig. 4.17b: 100 / 35 / 25 mM at pH 8 for 5 / 13 / 24 nm, 1.5 mM at pH 9.5, a few hundred mM at pH 7', () => {
    expect(caCritMM(8, 5)).toBeCloseTo(100, 6);
    expect(caCritMM(8, 13)).toBeCloseTo(35, 6);
    expect(caCritMM(8, 24)).toBeCloseTo(25, 6);
    for (const d of [5, 8, 13, 24]) expect(caCritMM(9.5, d)).toBeCloseTo(1.5, 6);
    expect(caCritMM(10, 13)).toBeCloseTo(1.5, 6);
    expect(caCritMM(7, 13)).toBeGreaterThan(200);
    expect(caCritMM(7, 13)).toBeLessThan(1000);
    // between the figure's sizes the value lies between its neighbours
    expect(caCritMM(8, 8)).toBeLessThan(100);
    expect(caCritMM(8, 8)).toBeGreaterThan(35);
  });
  it('Mg is Ca scaled by Metin 1.3 / 2.3', () => {
    expect(mgCritMM(9, 13) / caCritMM(9, 13)).toBeCloseTo(1.3 / 2.3, 9);
  });
  it('F is the largest ratio, clamped to 1, and names its input', () => {
    const p = defaultParams();
    const none = { pH: 7, naMM: 0, caMM: 0, mgMM: 0, fe3MM: 0, alMM: 0 };
    expect(flocculation(none, 25, 0, p)).toEqual({ F: 0, by: 'none' });
    const half = flocculation({ ...none, naMM: 0.5 * naCritN(25, 0) * 1000 }, 25, 0, p);
    expect(half.F).toBeCloseTo(0.5, 9);
    expect(half.by).toBe('na');
    expect(flocculation({ ...none, naMM: 2000 }, 25, 0, p).F).toBe(1);
    const al = flocculation({ ...none, naMM: 10, alMM: 0.8 }, 25, 0, p);
    expect(al.by).toBe('al');
    expect(al.F).toBeCloseTo(0.8 / p.polyvalentCritMM, 9);
    // Ca flocculates at high pH, not in a neutral fluid
    expect(flocculation({ ...none, pH: 7, caMM: 10 }, 25, 0, p).F).toBeLessThan(0.1);
    expect(flocculation({ ...none, pH: 9.5, caMM: 10 }, 25, 0, p).F).toBe(1);
  });
  it('converts wt% NaCl eq. to Na mmol/L like Metin (1 wt% about 0.17 M)', () => {
    expect(naFromNaclWtPct(1)).toBeCloseTo(171, 0);
  });
});

describe('fluid inputs on stages', () => {
  it('a stage without a fluid block has pH 7 and F = 0', () => {
    for (const id of ['moroccan-agate', 'quartz-geode', 'enhydro-agate', 'keokuk', 'celestine', 'septarian']) {
      const pr = getPreset(id);
      const params = resolveParams(pr.params);
      stageStarts(pr).forEach((t0, si) => {
        const c = compositionAt(pr, params, t0 + pr.stages[si].durationYears / 2);
        expect(c.fluid.flocculation).toBe(0);
        expect(c.fluid.pH).toBe(7);
      });
    }
  });
  it('Parana chalcedony: 1.6 wt% NaCl at 30 °C is at the Na limit, so the sol is flocculated', () => {
    const pr = getPreset('parana-amethyst');
    const params = resolveParams(pr.params);
    const si = pr.stages.findIndex((s) => s.name === 'chalcedony');
    const c = compositionAt(pr, params, stageStarts(pr)[si] + pr.stages[si].durationYears / 2);
    expect(c.fluid.pH).toBe(7.5);
    expect(c.fluid.flocculation).toBeGreaterThan(0.95);
    expect(c.fluid.flocBy).toBe('na');
  });
  it('validates ranges and sources', () => {
    expect(validateFluid({ pH: flat(7, 'x') }, 'w')).toEqual([]);
    expect(validateFluid({ pH: flat(12, 'x') }, 'w').join()).toMatch(/outside 4..10/);
    expect(validateFluid({ pH: flat(7, ''), naMM: flat(-1, 'x') }, 'w')).toHaveLength(3);
    const base = getPreset('thunderegg');
    const pr: Preset = { ...base, stages: [{ ...base.stages[0], fluid: { pH: flat(7, 'x'), alMM: flat(50, 'x') } }, ...base.stages.slice(1)] };
    expect(validatePreset(pr).join()).toMatch(/fluid.alMM: 50 outside/);
    for (const id of ['parana-amethyst', 'thunderegg']) expect(validatePreset(getPreset(id))).toEqual([]);
  });
  it('every input has a schema row and the defaults are inside the range', () => {
    for (const d of FLUID_INPUTS) {
      expect(d.default).toBeGreaterThanOrEqual(d.min);
      expect(d.default).toBeLessThanOrEqual(d.max);
      expect(d.source.length).toBeGreaterThan(0);
    }
    const s = fluidStateAt(undefined, 0.5, 50, 0, defaultParams(), evalTrack);
    expect(s.sCrit).toBeCloseTo(2.95, 1);
  });
});
