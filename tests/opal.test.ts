import { describe, expect, it } from 'vitest';
import { amorphousSilicaSolubilityPpm } from '../src/sim/chemistry';
import { Material } from '../src/sim/layout';
import { MINERALS, mineralSlots } from '../src/sim/minerals';
import { OPAL_AGEING_FITS, compileOpalAgeing, opalAgeingRate, opalDeposit, usesOpal } from '../src/sim/opal';
import { PARAMS, resolveParams } from '../src/sim/params';
import { PRESETS, flat, getPreset, presetDurationYears, stage, validatePreset, type Preset, type Stage } from '../src/sim/presets';
import { compileBulkTimeline } from '../src/sim/bulkFluid';
import { compositionAt } from '../src/sim/timeline';

// Issue 59, src/sim/opal.ts. Reference values: docs/research/opal-banding-thresholds.md sections 1.1, 1.2, 1.4 and 4.1.

const opalStage = (tC: number, sAm: number, extra: Partial<Stage> = {}): Stage => stage({
  name: 'opal', durationYears: 10_000, durationSrc: 'test', phases: ['opal'], temperatureC: flat(tC, 'test'), silicaPpm: flat(sAm * amorphousSilicaSolubilityPpm(tC), 'test'), ...extra,
});
const presetOf = (...stages: Stage[]): Preset => ({ ...getPreset('quartz-geode'), id: 'opal-test', params: {}, stages: stages.map((s, i) => ({ ...s, name: `${s.name} ${i}` })) });
const layerSlot = (s: Stage) => {
  const p = presetOf(s), params = resolveParams();
  return mineralSlots({ table: MINERALS, stage: p.stages[0], comp: compositionAt(p, params, 5000), params, cellCm: 0.1, dt: 1000 })[0];
};

describe('what an opal stage lays down', () => {
  it('opal-A above the sol threshold, chalcedony between saturation and the threshold', () => {
    // S_crit is 2.2 at 100 °C and pH 7 (OBT 1.2)
    expect(layerSlot(opalStage(100, 2.4)).form).toBe(Material.OpalA);
    expect(layerSlot(opalStage(100, 2.0)).form).toBe(Material.Chalcedony);
    // the threshold follows temperature: the same S_am makes no sol at 50 °C (S_crit 3.05)
    expect(layerSlot(opalStage(50, 2.4)).form).toBe(Material.Chalcedony);
  });
  it('keeps the plain layer of the stage below the threshold', () => {
    expect(layerSlot(opalStage(100, 1.5, { phases: ['opal', 'celadonite'] })).form).toBe(Material.Celadonite);
    expect(layerSlot(opalStage(100, 2.4, { phases: ['opal', 'celadonite'] })).form).toBe(Material.OpalA);
  });
  it('tests the supply, not the monomer that a burst leaves in the reservoir', () => {
    const p = getPreset('thunderegg'), params = resolveParams(p.params);
    const c = compositionAt(p, params, 100);
    const M = compileBulkTimeline(p, params).between(100, 120).meanM / amorphousSilicaSolubilityPpm(c.tempC);
    expect(M).toBeLessThan(c.fluid.sCrit); // the mean monomer never passes
    expect(c.fluid.sAm).toBeGreaterThan(c.fluid.sCrit); // the supply does
  });
  it('direct opal-CT only with mgNuclei and only for S_am 0.72 to 1, against the lower solubility', () => {
    expect(opalDeposit({ sAm: 0.85, sCrit: 2 }, false)).toBeNull();
    expect(opalDeposit({ sAm: 0.85, sCrit: 2 }, true)).toBe('opal-ct');
    expect(opalDeposit({ sAm: 0.7, sCrit: 2 }, true)).toBeNull();
    expect(opalDeposit({ sAm: 1.1, sCrit: 2 }, true)).toBeNull();
    expect(opalDeposit({ sAm: 2.1, sCrit: 2 }, true)).toBe('opal-a');
    const on = layerSlot(opalStage(100, 0.85, { mgNuclei: true })), off = layerSlot(opalStage(100, 0.85));
    expect(on.form).toBe(Material.OpalCT);
    expect(on.ceq / off.ceq).toBeCloseTo(0.72, 10);
  });
});

describe('ageing of opal-A to opal-CT', () => {
  const params = resolveParams();
  const slow = resolveParams(OPAL_AGEING_FITS.aiello2024);
  it('reproduces the t90 table of OBT 1.4 for both fits', () => {
    const t90 = (tC: number, p = params) => Math.log(10) / opalAgeingRate(tC, p);
    for (const [tC, m, a] of [[25, 5e7, 5e8], [50, 6e6, 6e7], [75, 1.1e6, 9e6], [100, 2.3e5, 1.7e6], [150, 1.8e4, 1.2e5], [200, 2.4e3, 1.5e4]]) {
      expect(t90(tC) / m, `Mizutani ${tC}`).toBeGreaterThan(0.85); expect(t90(tC) / m, `Mizutani ${tC}`).toBeLessThan(1.15);
      expect(t90(tC, slow) / a, `Aiello ${tC}`).toBeGreaterThan(0.85); expect(t90(tC, slow) / a, `Aiello ${tC}`).toBeLessThan(1.15);
    }
    expect({ opalAgeingA: params.opalAgeingA, opalAgeingEaKJ: params.opalAgeingEaKJ }).toEqual(OPAL_AGEING_FITS.mizutani1970);
  });
  it('is exact for a constant temperature, and the cut-off is where half has converted', () => {
    const p = presetOf(opalStage(150, 1.5, { durationYears: 20_000 }));
    const a = compileOpalAgeing(p, params), k = opalAgeingRate(150, params);
    expect(a.converted(2000, 12_000)).toBeCloseTo(1 - Math.exp(-k * 10_000), 9);
    expect(a.bornLimit(20_000)).toBeCloseTo(20_000 - Math.LN2 / k, 3);
    expect(a.converted(a.bornLimit(20_000), 20_000)).toBeCloseTo(0.5, 9);
    expect(a.bornLimit(Math.LN2 / k - 1)).toBe(0); // nothing is half converted yet
  });
  it('sums over stages at different temperatures, and mgNuclei speeds it up in its own stage only', () => {
    const hot = opalStage(150, 1.5), cold = opalStage(60, 1.5);
    const sum = (o: Partial<Stage>) => -Math.log(1 - compileOpalAgeing(presetOf(hot, { ...cold, ...o }), params).converted(0, 20_000));
    const kh = opalAgeingRate(150, params) * 1e4, kc = opalAgeingRate(60, params) * 1e4;
    expect(sum({})).toBeCloseTo(kh + kc, 9);
    expect(sum({ mgNuclei: true })).toBeCloseTo(kh + kc * params.mgAgeingFactor, 6);
  });
  it('postFormationAgeing acts only on the end state', () => {
    const p: Preset = { ...presetOf(opalStage(80, 3)), postFormationAgeing: { years: 2e8, tempC: 25, src: 'test' } };
    const a = compileOpalAgeing(p, params);
    expect(validatePreset(p)).toEqual([]);
    expect(a.bornLimit(10_000)).toBe(0);
    expect(a.bornLimit(10_000, true)).toBe(10_000); // 200 Myr at 25 °C converts all of it
    expect(validatePreset({ ...p, postFormationAgeing: { years: 0, tempC: 25, src: '' } }).length).toBe(2);
  });
  it('mgNuclei is off in every preset, only the Moroccan rim ages after the run, and only two presets have opal', () => {
    for (const p of Object.values(PRESETS)) {
      expect(p.postFormationAgeing !== undefined, p.id).toBe(p.id === 'moroccan-agate');
      for (const s of p.stages) expect(s.mgNuclei, `${p.id}/${s.name}`).toBeUndefined();
    }
    expect(Object.values(PRESETS).filter(usesOpal).map((p) => p.id).sort()).toEqual(['moroccan-agate', 'thunderegg']);
    expect(PARAMS.map((d) => d.key as string)).not.toContain('opalThreshold');
  });
  it('the Moroccan rim is opal-CT today with both rate fits, as measured (DumanskaSlowik2013)', () => {
    const q = getPreset('moroccan-agate');
    const end = presetDurationYears(q);
    const rimEnd = q.stages[0].durationYears + q.stages[1].durationYears;
    for (const fit of Object.values(OPAL_AGEING_FITS)) {
      const a = compileOpalAgeing(q, resolveParams(q.params, fit));
      expect(a.bornLimit(end)).toBeLessThan(q.stages[0].durationYears); // none during the run
      expect(a.bornLimit(end, true)).toBeGreaterThan(rimEnd);
    }
  });
  it('the Moroccan rim is mostly opal-A when the run ends; the oldest thunderegg rim is about two thirds opal-CT', () => {
    const end = (id: string, p = {}) => { const q = getPreset(id); return compileOpalAgeing(q, resolveParams(q.params, p)).converted(0, presetDurationYears(q)); };
    expect(end('moroccan-agate')).toBeGreaterThan(0.25);
    expect(end('moroccan-agate')).toBeLessThan(0.45);
    expect(end('thunderegg')).toBeGreaterThan(0.6);
    expect(end('thunderegg')).toBeLessThan(0.72);
    expect(end('thunderegg', OPAL_AGEING_FITS.aiello2024)).toBeLessThan(0.15);
  });
});
