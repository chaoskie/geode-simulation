// Preset format: a cavity spec plus a list of stages. Every value that comes from research carries a source key
// (resolving in docs/research/formation.md or docs/research/presets.md) or the marker TODO(presets.md).

import type { CavitySpec } from '../cavity';
import type { ParamOverrides } from '../params';

export type CalciteHabit = 'rhombohedron' | 'scalenohedron';

export type PhaseName = 'celadonite' | 'chalcedony' | 'opal' | 'quartz' | 'calcite';

/** Bit flags handed to the kernels. */
export const PHASE_BIT: Record<PhaseName, number> = { celadonite: 1, chalcedony: 2, opal: 4, quartz: 8, calcite: 16 };

/** A piecewise-linear track over a stage: points are [fraction of stage 0..1, value]. */
export interface Track {
  pts: [number, number][];
  /** Source key, or `TODO(presets.md)`. */
  src: string;
}

/** Periodic supply pulses. During the "off" part of a period the silica supply is multiplied by `low`. */
export interface Pulse {
  periodYears: number;
  /** Fraction of each period that is "on" (full supply). */
  duty: number;
  /** Silica multiplier during the off part, 0..1. */
  low: number;
  /** Fraction of the period used for each smooth edge. */
  edge?: number;
  /** When true the pigment is only present in the "on" part (coloured bands), otherwise always. */
  pigmentOnPulse?: boolean;
  src: string;
}

export interface Stage {
  name: string;
  durationYears: number;
  durationSrc: string;
  phases: PhaseName[];
  temperatureC: Track;
  silicaPpm: Track;
  fePpm: Track;
  mnPpm: Track;
  alPpm: Track;
  /** 0 reducing .. 1 oxidizing */
  redox: Track;
  /** Fe-oxide pigment, 0..1 */
  pigment: Track;
  /** Calcite driving force (relative supersaturation minus one), 0 = no calcite growth. */
  calcite: Track;
  /** Habit of calcite growing in this stage (default rhombohedron). Source: presets.md stage notes. */
  calciteHabit?: CalciteHabit;
  pulse?: Pulse;
}

export type EndMode = 'auto' | 'drain' | 'enhydro';

export interface Preset {
  id: string;
  label: string;
  description: string;
  /** Provisional until docs/research/presets.md is merged. */
  provisional: boolean;
  cavity: CavitySpec;
  stages: Stage[];
  /** What happens to the remaining fluid when the last stage ends. auto = enhydro if sealed, else drain. */
  end: EndMode;
  /** Parameter overrides that belong to this preset (the caller's overrides win). */
  params?: ParamOverrides;
}

export const flat = (value: number, src: string): Track => ({ pts: [[0, value], [1, value]], src });
export const ramp = (from: number, to: number, src: string): Track => ({ pts: [[0, from], [1, to]], src });
export const track = (src: string, ...pts: [number, number][]): Track => ({ pts, src });

/** Stage with defaults: no impurities, no pigment, no calcite. */
export function stage(s: Partial<Stage> & Pick<Stage, 'name' | 'durationYears' | 'durationSrc' | 'phases' | 'temperatureC' | 'silicaPpm'>): Stage {
  const none = flat(0, 'none');
  return { fePpm: none, mnPpm: none, alPpm: none, redox: flat(0.5, 'TODO(presets.md)'), pigment: none, calcite: none, ...s };
}

export const presetDurationYears = (p: Preset) => p.stages.reduce((a, s) => a + s.durationYears, 0);

/** Validation used by tests and at load time. Returns a list of problems, empty when the preset is sound. */
export function validatePreset(p: Preset): string[] {
  const bad: string[] = [];
  if (p.stages.length === 0) bad.push('no stages');
  const tracks = ['temperatureC', 'silicaPpm', 'fePpm', 'mnPpm', 'alPpm', 'redox', 'pigment', 'calcite'] as const;
  p.stages.forEach((s, si) => {
    const where = `${p.id}/${s.name}`;
    if (!(s.durationYears > 0)) bad.push(`${where}: duration must be positive`);
    if (!s.durationSrc) bad.push(`${where}: duration has no source`);
    if (s.phases.length === 0) bad.push(`${where}: no phases`);
    if (si > 0 && p.stages[si - 1].name === s.name) bad.push(`${where}: duplicate stage name`);
    for (const t of tracks) {
      const tr = s[t];
      if (!tr.src) bad.push(`${where}.${t}: no source key`);
      if (tr.pts.length < 1) bad.push(`${where}.${t}: no points`);
      for (let i = 0; i < tr.pts.length; i++) {
        const [x, v] = tr.pts[i];
        if (!(x >= 0 && x <= 1)) bad.push(`${where}.${t}: point ${i} outside 0..1`);
        if (i > 0 && !(x >= tr.pts[i - 1][0])) bad.push(`${where}.${t}: points not sorted`);
        if (!Number.isFinite(v)) bad.push(`${where}.${t}: non-finite value`);
      }
    }
    for (const [, v] of s.temperatureC.pts) if (v < 0 || v > 230) bad.push(`${where}.temperatureC: ${v} outside 0..230 (Gotze2020)`);
    for (const [, v] of s.silicaPpm.pts) if (v < 0 || v > 1000) bad.push(`${where}.silicaPpm: ${v} outside 0..1000`);
    for (const t of ['redox', 'pigment'] as const) for (const [, v] of s[t].pts) if (v < 0 || v > 1) bad.push(`${where}.${t}: ${v} outside 0..1`);
    if (s.pulse) {
      const q = s.pulse;
      if (!(q.periodYears > 0) || !(q.duty > 0 && q.duty < 1) || !(q.low >= 0 && q.low <= 1)) bad.push(`${where}: invalid pulse`);
      if (!q.src) bad.push(`${where}: pulse has no source`);
    }
  });
  if (!p.cavity.boxCm || p.cavity.nodule.radiiCm.some((r) => r * 2 >= p.cavity.boxCm)) bad.push(`${p.id}: nodule does not fit the box`);
  return bad;
}
