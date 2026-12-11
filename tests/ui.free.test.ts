import { describe, expect, it } from 'vitest';
import { MAX_FREE_STAGES, defaultFreeSpec, freePreset } from '../src/sim/presets/free';
import { validatePreset } from '../src/sim/presets';
import {
  addStage, canAddStage, canRemoveStage, moveStage, removeStage, setGeode, setShape, setStageField, setStageFluid, setStageMineral,
} from '../src/ui/free';
import { buildPreset, noTweaks, pulseCount } from '../src/ui/tweaks';

describe('free grow editing (issue 71)', () => {
  it('never changes its input', () => {
    const s = defaultFreeSpec();
    const copy = JSON.stringify(s);
    setStageField(s, 0, 'tempFromC', 99);
    setStageFluid(s, 1, 'naMM', 300);
    addStage(s); removeStage(s, 0); moveStage(s, 0, 1); setStageMineral(s, 0, 'opal'); setGeode(s, 'wallCm', 2); setShape(s, 'lens');
    expect(JSON.stringify(s)).toBe(copy);
  });

  it('sets and clamps stage values, fluid values and the cavity', () => {
    let s = setStageField(defaultFreeSpec(), 1, 'tempToC', 500);
    expect(s.stages[1].tempToC).toBe(230);
    s = setStageFluid(s, 0, 'pH', 2);
    expect(s.stages[0].fluid.pH).toBe(4);
    s = setGeode(s, 'cavityRadiusCm', 6.3);
    expect(s.cavityRadiusCm).toBeCloseTo(6.3);
    expect(setStageField(s, 9, 'pulses', 3)).toEqual(s); // no such stage
  });

  it('adds stages that continue where the last one ended, up to the maximum', () => {
    let s = defaultFreeSpec();
    s = addStage(s);
    expect(s.stages.length).toBe(3);
    expect(s.stages[2].mineral).toBe('quartz');
    expect(s.stages[2].tempFromC).toBe(s.stages[1].tempToC);
    expect(s.stages[2].silicaFromPpm).toBe(s.stages[1].silicaToPpm);
    while (canAddStage(s)) s = addStage(s);
    expect(s.stages.length).toBe(MAX_FREE_STAGES);
    expect(addStage(s)).toBe(s);
    expect(validatePreset(freePreset(s))).toEqual([]);
  });

  it('removes stages but keeps one, and reorders them', () => {
    let s = defaultFreeSpec();
    s = moveStage(s, 0, 1);
    expect(s.stages.map((x) => x.mineral)).toEqual(['quartz', 'chalcedony']);
    expect(moveStage(s, 0, -1)).toBe(s);
    expect(moveStage(s, 1, 1)).toBe(s);
    s = removeStage(s, 0);
    expect(s.stages.map((x) => x.mineral)).toEqual(['chalcedony']);
    expect(canRemoveStage(s)).toBe(false);
    expect(removeStage(s, 0)).toBe(s);
    expect(freePreset(s).stages[0].name).toBe('1: chalcedony bands');
  });

  it('works with the workshop edits like any locality', () => {
    let s = setStageField(defaultFreeSpec(), 0, 'pulses', 12);
    s = setStageMineral(s, 1, 'calcite');
    const p = freePreset(s);
    expect(pulseCount(p)).toBe(12);
    const edited = buildPreset(p, { ...noTweaks(), pulseFactor: 2, cavityScale: 0.8, burialM: 1500 });
    expect(pulseCount(edited)).toBe(24);
    expect(edited.cavity.cavity.radiiCm[0]).toBeCloseTo(p.cavity.cavity.radiiCm[0] * 0.8);
    expect(validatePreset(edited)).toEqual([]);
  });
});
