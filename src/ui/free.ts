// Edits of a free grow spec (issue 71) from the start screen editor. Pure: every function returns a new, snapped spec and never touches
// its input. The spec itself and freePreset live in src/sim/presets/free.ts.

import type { FluidKey } from '../sim/fluid';
import {
  MAX_FREE_STAGES, defaultFreeStage, snapFreeSpec, type FreeGeodeKey, type FreeMineral, type FreeShape, type FreeSpec, type FreeStageKey,
} from '../sim/presets/free';

const withStages = (spec: FreeSpec, f: (stages: FreeSpec['stages']) => FreeSpec['stages']) =>
  snapFreeSpec({ ...spec, stages: f(spec.stages.map((s) => ({ ...s, fluid: { ...s.fluid } }))) });

export const setGeode = (spec: FreeSpec, key: FreeGeodeKey, value: number): FreeSpec => snapFreeSpec({ ...spec, [key]: value });
export const setShape = (spec: FreeSpec, shape: FreeShape): FreeSpec => snapFreeSpec({ ...spec, shape });

export const setStageField = (spec: FreeSpec, i: number, key: FreeStageKey, value: number): FreeSpec =>
  withStages(spec, (st) => { if (st[i]) st[i][key] = value; return st; });

export const setStageFluid = (spec: FreeSpec, i: number, key: FluidKey, value: number): FreeSpec =>
  withStages(spec, (st) => { if (st[i]) st[i].fluid[key] = value; return st; });

/** Changes what a stage grows. Its duration, temperatures, silica and fluid stay as they are. */
export const setStageMineral = (spec: FreeSpec, i: number, mineral: FreeMineral): FreeSpec =>
  withStages(spec, (st) => { if (st[i]) st[i].mineral = mineral; return st; });

export const canAddStage = (spec: FreeSpec) => spec.stages.length < MAX_FREE_STAGES;
export const canRemoveStage = (spec: FreeSpec) => spec.stages.length > 1;

/** Adds a stage after the last one: a copy of it, so a new stage continues the conditions the last one ended in. */
export const addStage = (spec: FreeSpec): FreeSpec => {
  if (!canAddStage(spec)) return spec;
  return withStages(spec, (st) => {
    const last = st[st.length - 1];
    const next = last ? { ...last, fluid: { ...last.fluid }, tempFromC: last.tempToC, silicaFromPpm: last.silicaToPpm } : defaultFreeStage();
    return [...st, next];
  });
};

export const removeStage = (spec: FreeSpec, i: number): FreeSpec =>
  canRemoveStage(spec) && spec.stages[i] ? withStages(spec, (st) => st.filter((_, j) => j !== i)) : spec;

/** Moves stage i by `by` places (-1 earlier, +1 later); a move past either end does nothing. */
export const moveStage = (spec: FreeSpec, i: number, by: -1 | 1): FreeSpec => {
  const j = i + by;
  if (!spec.stages[i] || j < 0 || j >= spec.stages.length) return spec;
  return withStages(spec, (st) => { [st[i], st[j]] = [st[j], st[i]]; return st; });
};
