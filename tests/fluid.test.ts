import { describe, expect, it } from 'vitest';
import {
  FLUID_INPUTS, caCritMM, flatBandWeight, flocculation, fluidStateAt, mgCritMM, naCritN, naFromNaclWtPct, silicaPhFactor, silicicAcidPKa1, solNucleationThreshold, validateFluid,
} from '../src/sim/fluid';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { defaultParams, resolveParams } from '../src/sim/params';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import { PARAMS } from '../src/sim/params';
import { flat, getPreset, validatePreset, type Preset } from '../src/sim/presets';
import { compositionAt, evalTrack, stageStarts } from '../src/sim/timeline';

// Reference values: docs/research/opal-banding-thresholds.md (OBT) sections 1.2, 2.2, 3 and 4.2.
describe('sol nucleation threshold S_crit(T, pH)', () => {
  it('reproduces the OBT 1.2 table (Weres 1980 crossover at 25 kT)', () => {
    const table: [number, number, number][] = [[20, 3.8, 4.7], [50, 2.95, 3.55], [75, 2.5, 2.95], [100, 2.15, 2.55], [150, 1.75, 2.05], [200, 1.5, 1.75]];
    for (const [t, ph7, ph6] of table) {
      expect(solNucleationThreshold(t, 7, 25)).toBeCloseTo(ph7, 1);
      expect(solNucleationThreshold(t, 6, 25)).toBeCloseTo(ph6, 1);
    }
    // the default 23.5 kT raises S_crit by about 3 % (issue 52 decision)
    for (const [t, v] of [[30, 3.62], [50, 3.05], [100, 2.22], [150, 1.78]] as [number, number][]) {
      expect(solNucleationThreshold(t, 7)).toBeCloseTo(v, 2);
      expect(solNucleationThreshold(t, 7, defaultParams().nucleationBarrierKT)).toBe(solNucleationThreshold(t, 7));
    }
  });
  it('separates the Weres Table 3.1 runs: homogeneous above, heterogeneous below', () => {
    // [T, S, pH, homogeneous]
    const runs: [number, number, number, boolean][] = [[50, 3.3, 7.21, true], [50, 2.75, 7.19, false], [75, 2.65, 7.0, true], [75, 1.9, 6.71, false], [100, 2.32, 6.89, true], [100, 2.04, 7.02, false]];
    // At 25 kT (the first value of OBT 1.2) the 50 °C heterogeneous run (S 2.75, pH 7.19) comes out at 23.9 kT, just above S_crit 2.69:
    // it is misplaced by 2 % in S. The homogeneous runs sit at 16.8 to 23.1 kT and the heterogeneous ones at 23.9 to 60.5, so the default
    // 23.5 kT separates all six (issue 52 decision); the gap is only 0.8 kT, so the parameter stays uncertain.
    const at25 = runs.filter(([t, s, ph, hom]) => (s > solNucleationThreshold(t, ph, 25)) === hom);
    expect(at25).toHaveLength(5);
    for (const [t, s, ph, hom] of runs) expect(s > solNucleationThreshold(t, ph)).toBe(hom);
    for (const [t, s, ph, hom] of runs) expect(s > solNucleationThreshold(t, ph, 23.2)).toBe(hom);
    for (const [t, s, ph, hom] of runs) expect(s > solNucleationThreshold(t, ph, 23.8)).toBe(hom);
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
    // pH is required in a fluid block, also when only cations are given
    expect(validateFluid({} as never, 'w').join()).toMatch(/fluid.pH: required/);
    expect(validateFluid({ naMM: flat(10, 'x') } as never, 'w').join()).toMatch(/fluid.pH: required/);
    for (const id of ['parana-amethyst', 'thunderegg']) expect(validatePreset(getPreset(id))).toEqual([]);
  });
  it('every input has a schema row and the defaults are inside the range', () => {
    for (const d of FLUID_INPUTS) {
      expect(d.default).toBeGreaterThanOrEqual(d.min);
      expect(d.default).toBeLessThanOrEqual(d.max);
      expect(d.source.length).toBeGreaterThan(0);
    }
    const s = fluidStateAt(undefined, 0.5, 50, 0, defaultParams(), evalTrack);
    expect(s.sCrit).toBeCloseTo(3.05, 2);
  });
});

describe('flat-band gate (OBT 4.2)', () => {
  const p = defaultParams();
  it('needs a sol above S_crit, flocculation and a dilute sol, and grows with the colloid mass to c_vis', () => {
    expect(flatBandWeight(2.0, 2.1, 1, 300, p)).toBe(0); // no particles
    expect(flatBandWeight(3.0, 2.1, 0, 300, p)).toBe(0); // not flocculated
    expect(flatBandWeight(3.0, 2.1, 1, p.colloidGelGL * 1000 + 1, p)).toBe(0); // gels in place
    expect(flatBandWeight(3.0, 2.1, 1, 0.25 * p.colloidVisibleGL * 1000, p)).toBeCloseTo(0.25, 9);
    expect(flatBandWeight(3.0, 2.1, 0.5, 10 * p.colloidVisibleGL * 1000, p)).toBeCloseTo(0.5, 9);
  });
  it('is shut on each boundary and on invalid numbers', () => {
    expect(flatBandWeight(2.1, 2.1, 1, 300, p)).toBe(0); // S_am exactly at S_crit
    expect(flatBandWeight(3.0, 2.1, 1, p.colloidGelGL * 1000, p)).toBe(0); // exactly at the gel limit
    expect(flatBandWeight(3.0, 2.1, 1, 0, p)).toBe(0); // no colloid
    for (const bad of [NaN, -Infinity]) {
      expect(flatBandWeight(bad, 2.1, 1, 300, p)).toBe(0);
      expect(flatBandWeight(3.0, 2.1, bad, 300, p)).toBe(0);
      expect(flatBandWeight(3.0, 2.1, 1, bad, p)).toBe(0);
    }
    expect(flatBandWeight(3.0, 2.1, 1, Infinity, p)).toBe(0); // above any gel limit
    // the weight never leaves 0..1, also for an F above 1
    expect(flatBandWeight(3.0, 2.1, Infinity, 10 * p.colloidVisibleGL * 1000, p)).toBe(1);
  });
  it('replaces gravityThreshold and gravityRamp: the kernel reads one per-step weight', () => {
    const keys = PARAMS.map((d) => d.key as string);
    expect(keys).not.toContain('gravityThreshold');
    expect(keys).not.toContain('gravityRamp');
    expect(growthWgsl).toContain('let settleW = u.settleW;');
    expect(growthWgsl).not.toContain('gravThr');
    expect(growthWgsl).toContain('1.0 + u.settle * settleW');
  });
  it('Parana: the steady chalcedony supply keeps the gate shut, the silica spikes open it', () => {
    const pr = getPreset('parana-amethyst');
    const params = resolveParams(pr.params);
    const si = pr.stages.findIndex((s) => s.name === 'chalcedony');
    const t0 = stageStarts(pr)[si], dur = pr.stages[si].durationYears;
    const at = (f: number) => compositionAt(pr, params, t0 + f * dur).fluid.settleWeight;
    expect(at(0.01)).toBe(0);
    expect(at(0.5)).toBe(0);
    expect(at(0.033)).toBeGreaterThan(0.5);
    expect(at(0.058)).toBeGreaterThan(0.5);
  });
  it('a preset without a fluid block never opens the gate', () => {
    for (const id of ['moroccan-agate', 'quartz-geode', 'enhydro-agate', 'keokuk', 'celestine', 'septarian']) {
      const pr = getPreset(id);
      const params = resolveParams(pr.params);
      const total = pr.stages.reduce((a, s) => a + s.durationYears, 0);
      for (let k = 0; k < 200; k++) expect(compositionAt(pr, params, ((k + 0.5) / 200) * total).fluid.settleWeight).toBe(0);
    }
  });
});

describe('pH dependence of the amorphous solubility in the gate state (silicic acid dissociation)', () => {
  it('factor: exactly 1 at pH 7, 1.15 at pH 9 and 25 C, 1.8 at 100 C, within 1.8 to 2.4 above 100 C (OBT 1.1, pH bullet)', () => {
    for (const t of [25, 50, 100, 118, 200]) expect(silicaPhFactor(t, 7)).toBe(1);
    expect(silicaPhFactor(25, 9)).toBeCloseTo(1.15, 6);
    expect(silicaPhFactor(100, 9)).toBeCloseTo(1.8, 6);
    expect(silicaPhFactor(250, 9)).toBeCloseTo(2.4, 6);
    for (const t of [101, 118, 150, 200, 250]) {
      expect(silicaPhFactor(t, 9)).toBeGreaterThanOrEqual(1.8);
      expect(silicaPhFactor(t, 9)).toBeLessThanOrEqual(2.4);
    }
    expect(silicaPhFactor(25, 6)).toBeLessThan(1);
    expect(silicaPhFactor(25, 8)).toBeLessThan(1.05); // under 15 % between pH 6 and 8
    expect(silicicAcidPKa1(25)).toBeGreaterThan(silicicAcidPKa1(100));
    expect(silicicAcidPKa1(100)).toBeGreaterThan(silicicAcidPKa1(250));
  });
  it('probe: 118 C, pH 9, 1000 ppm silica, 10 mM Ca keeps the gate shut; the same fluid at pH 7 does not change', () => {
    const p = defaultParams();
    const st = (pH: number) => fluidStateAt({ pH: flat(pH, 'x'), caMM: flat(10, 'x') }, 0.5, 118, 1000, p, evalTrack);
    const a = st(9);
    expect(1000 / (amorphousSilicaSolubilityPpm(118) * silicaPhFactor(118, 9))).toBeLessThan(a.sCrit);
    expect(a.settleWeight).toBe(0);
    expect(a.colloidPpm).toBeLessThan(526); // the neutral-pH figure
    const n = st(7);
    expect(n.colloidPpm).toBe(Math.max(0, 1000 - amorphousSilicaSolubilityPpm(118)));
  });
  it('Parana spikes still open the gate at pH 7.5', () => {
    const pr = getPreset('parana-amethyst');
    const params = resolveParams(pr.params);
    const si = pr.stages.findIndex((s) => s.name === 'chalcedony');
    const t0 = stageStarts(pr)[si], dur = pr.stages[si].durationYears;
    expect(compositionAt(pr, params, t0 + 0.033 * dur).fluid.settleWeight).toBeGreaterThan(0.5);
    expect(compositionAt(pr, params, t0 + 0.5 * dur).fluid.settleWeight).toBe(0);
  });
});
