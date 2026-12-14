import { describe, expect, it } from 'vitest';
import { FLUID_INPUTS } from '../src/sim/fluid';
import { defaultParams } from '../src/sim/params';
import { HIDDEN_PRESETS, PRESETS, presetDurationYears, validatePreset } from '../src/sim/presets';
import {
  FREE_GEODE_FIELDS, FREE_ID, MIN_PULSE_STEPS, maxPulses, FREE_MINERALS, FREE_SRC, FREE_STAGE_FIELDS, MAX_FREE_STAGES, defaultFreeSpec, defaultFreeStage, freePreset, snapFreeSpec,
  type FreeSpec,
} from '../src/sim/presets/free';
import { compositionAt, stageStarts } from '../src/sim/timeline';
import { hostNote } from '../src/ui/presetInfo';

/** A spec with every value at its minimum (lo) or maximum (hi), six stages, every mineral. */
function extreme(at: 'min' | 'max'): FreeSpec {
  const s = defaultFreeSpec();
  const pick = (d: { min: number; max: number }) => d[at];
  return {
    shape: at === 'min' ? 'round' : 'lens',
    cavityRadiusCm: pick(FREE_GEODE_FIELDS[0]),
    wallCm: pick(FREE_GEODE_FIELDS[1]),
    stages: Array.from({ length: MAX_FREE_STAGES }, (_, i) => {
      const st = { ...defaultFreeStage(FREE_MINERALS[i % FREE_MINERALS.length].id), fluid: { ...s.stages[0].fluid } };
      for (const d of FREE_STAGE_FIELDS) st[d.key] = pick(d);
      for (const d of FLUID_INPUTS) st.fluid[d.key] = pick(d);
      return st;
    }),
  };
}

describe('free grow preset (issue 71)', () => {
  it('is not a registered preset, so sim-check and the preset hashes never see it', () => {
    expect(PRESETS[FREE_ID]).toBeUndefined();
    expect(HIDDEN_PRESETS[FREE_ID]).toBeUndefined();
  });

  it('starts from a neutral two-stage template that validates', () => {
    const p = freePreset(defaultFreeSpec());
    expect(validatePreset(p)).toEqual([]);
    expect(p.id).toBe(FREE_ID);
    expect(p.params).toBeUndefined(); // schema defaults: no locality tuning
    expect(p.stages.map((s) => s.phases)).toEqual([['chalcedony'], ['quartz']]);
    expect(presetDurationYears(p)).toBe(300_000);
  });

  it('validates at both ends of every range, with six stages of every mineral', () => {
    for (const at of ['min', 'max'] as const) {
      const p = freePreset(extreme(at));
      expect(validatePreset(p), at).toEqual([]);
      expect(p.stages.length).toBe(MAX_FREE_STAGES);
      expect(p.cavity.nodule.radiiCm.every((r) => r * 2 < p.cavity.boxCm), at).toBe(true);
      for (let i = 0; i < 3; i++) expect(p.cavity.cavity.radiiCm[i]).toBeLessThan(p.cavity.nodule.radiiCm[i]);
    }
  });

  it('snaps values outside a range, too many stages and an empty list into a valid spec', () => {
    const wild = extreme('max');
    wild.cavityRadiusCm = 99; wild.wallCm = -3;
    wild.stages = [...wild.stages, ...wild.stages];
    wild.stages[0] = { ...wild.stages[0], tempFromC: 900, silicaToPpm: -5, pulses: 7.6, durationKyr: Number.NaN, fluid: { ...wild.stages[0].fluid, pH: 14 } };
    const s = snapFreeSpec(wild);
    expect(s.cavityRadiusCm).toBe(7);
    expect(s.wallCm).toBe(0.3);
    expect(s.stages.length).toBe(MAX_FREE_STAGES);
    // 10 kyr in a 10 Myr run: a pulse must span 4 timeline columns (about 9.8 kyr), so one pulse fits
    expect(s.stages[0]).toMatchObject({ tempFromC: 230, silicaToPpm: 10, pulses: 1, durationKyr: 10 });
    expect(s.stages[0].fluid.pH).toBe(10);
    expect(validatePreset(freePreset(wild))).toEqual([]);
    expect(snapFreeSpec({ ...defaultFreeSpec(), stages: [] }).stages.length).toBe(1);
  });

  it('hands the dials to the simulation: temperature, silica, pulses and the fluid block', () => {
    const spec = defaultFreeSpec();
    spec.stages[1] = { ...spec.stages[1], tempFromC: 120, tempToC: 80, silicaFromPpm: 300, silicaToPpm: 300, pulses: 10, fluid: { ...spec.stages[1].fluid, pH: 8.5, caMM: 20 } };
    const p = freePreset(spec);
    const q = p.stages[1];
    expect(q.pulse?.periodYears).toBeCloseTo(15_000); // 150 kyr over 10 pulses
    expect(q.temperatureC?.src).toBe(FREE_SRC);
    const t0 = stageStarts(p)[1];
    const c = compositionAt(p, defaultParams(), t0);
    expect(c.tempC).toBeCloseTo(120);
    expect(c.fluid.pH).toBeCloseTo(8.5);
    expect(c.fluid.caMM).toBeCloseTo(20);
    // a calcite stage carries its drive, the others none
    spec.stages[0] = defaultFreeStage('calcite');
    const r = freePreset(spec);
    expect(r.stages[0].calcite.pts[0][1]).toBeCloseTo(0.6);
    expect(r.stages[1].calcite.pts[0][1]).toBe(0);
    expect(r.stages[1].pulse).toBeDefined();
    expect(freePreset(defaultFreeSpec()).stages.every((st) => !st.pulse)).toBe(true);
  });

  it('caps the pulses so a period spans several steps and timeline columns (no aliasing)', () => {
    // short run: the 1000 yr step is the limit, 4 steps per pulse
    expect(maxPulses(100, 300)).toBe(25);
    expect(maxPulses(10, 20)).toBe(2);
    // long run: the 4096-column timeline is the limit
    expect(maxPulses(2000, 12_000)).toBe(Math.floor(2_000_000 / (4 * (12_000_000 / 4096))));
    const spec = defaultFreeSpec();
    spec.stages[0] = { ...spec.stages[0], durationKyr: 20, pulses: 60 };
    const p = freePreset(spec);
    expect(p.stages[0].pulse!.periodYears).toBeGreaterThanOrEqual(MIN_PULSE_STEPS * 1000);
    // validity at every duration with the most pulses
    for (const d of [10, 50, 300, 2000]) {
      const q = freePreset({ ...spec, stages: [{ ...spec.stages[0], durationKyr: d, pulses: 60 }] });
      const st = q.stages[0];
      if (st.pulse) expect(st.pulse.periodYears, String(d)).toBeGreaterThanOrEqual(4000);
      expect(validatePreset(q)).toEqual([]);
    }
  });

  it('a lens is flatter than a round cavity', () => {
    const round = freePreset(defaultFreeSpec()).cavity.cavity;
    const lens = freePreset({ ...defaultFreeSpec(), shape: 'lens' }).cavity.cavity;
    expect(lens.shape).toBe('lens');
    expect(lens.radiiCm[1]).toBeLessThan(round.radiiCm[1]);
  });

  it('every dial names the reason for its range', () => {
    for (const d of [...FREE_STAGE_FIELDS, ...FREE_GEODE_FIELDS]) {
      expect(d.source.length, d.key).toBeGreaterThan(10);
      expect(d.min, d.key).toBeLessThan(d.max);
      expect(`${d.label} ${d.source}`, d.key).not.toContain('—');
    }
  });

  it('is labelled as having no known natural analogue', () => {
    expect(hostNote(FREE_ID)).toMatch(/no known natural geode/);
    expect(freePreset(defaultFreeSpec()).description).toMatch(/No known natural analogue/);
  });
});
