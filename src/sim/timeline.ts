// Fluid composition as a function of simulated time, from a preset's stages. Pure and CPU only: the simulation
// evaluates it once per step and uploads the values as uniforms and into the timeline texture.

import { TIMELINE_SAMPLES } from './layout';
import type { ParamValues } from './params';
import { PHASE_BIT, presetDurationYears, type Preset, type Pulse, type Track } from './presets/types';

export interface Composition {
  stage: number;
  stageName: string;
  /** Bit flags from PHASE_BIT. */
  phases: number;
  tempC: number;
  silicaPpm: number;
  fePpm: number;
  mnPpm: number;
  alPpm: number;
  redox: number;
  pigment: number;
  calcite: number;
  /** 0 rhombohedron, 1 scalenohedron (shape id of the calcite crystals nucleated in this stage minus one). */
  calciteHabit: number;
  /** Silica multiplier from the pulse pattern, 0..1 (1 when there is no pulse). */
  pulseWeight: number;
}

export function evalTrack(tr: Track, f: number): number {
  const p = tr.pts;
  if (f <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (f <= p[i][0]) {
      const [x0, v0] = p[i - 1], [x1, v1] = p[i];
      return x1 === x0 ? v1 : v0 + ((v1 - v0) * (f - x0)) / (x1 - x0);
    }
  }
  return p[p.length - 1][1];
}

const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x >= b ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Pulse waveform in 0..1: 1 is the "on" part of the period, with smooth edges. */
export function pulseWave(p: Pulse, tInStage: number): number {
  const phase = (((tInStage / p.periodYears) % 1) + 1) % 1;
  const e = p.edge ?? 0.1;
  return smoothstep(0, e, phase) * (1 - smoothstep(p.duty, p.duty + e, phase));
}

export function stageStarts(preset: Preset): number[] {
  const out: number[] = [];
  let t = 0;
  for (const s of preset.stages) {
    out.push(t);
    t += s.durationYears;
  }
  return out;
}

export function compositionAt(preset: Preset, params: ParamValues, tYears: number): Composition {
  const total = presetDurationYears(preset);
  const t = Math.min(Math.max(tYears, 0), total);
  let si = 0, start = 0;
  for (; si < preset.stages.length - 1; si++) {
    if (t < start + preset.stages[si].durationYears) break;
    start += preset.stages[si].durationYears;
  }
  const s = preset.stages[si];
  const tIn = t - start;
  const f = Math.min(1, tIn / s.durationYears);
  const w = s.pulse ? pulseWave(s.pulse, tIn) : 1;
  const low = s.pulse ? s.pulse.low : 1;
  const pulseWeight = low + (1 - low) * w;
  return {
    stage: si,
    stageName: s.name,
    phases: s.phases.reduce((a, ph) => a | PHASE_BIT[ph], 0),
    tempC: evalTrack(s.temperatureC, f) + params.temperatureOffsetC,
    silicaPpm: evalTrack(s.silicaPpm, f) * params.silicaScale * pulseWeight,
    fePpm: evalTrack(s.fePpm, f) * params.feScale,
    mnPpm: evalTrack(s.mnPpm, f),
    alPpm: evalTrack(s.alPpm, f) * params.alScale,
    redox: evalTrack(s.redox, f),
    pigment: evalTrack(s.pigment, f) * (s.pulse?.pigmentOnPulse ? w : 1),
    calcite: evalTrack(s.calcite, f),
    calciteHabit: s.calciteHabit === 'scalenohedron' ? 1 : 0,
    pulseWeight,
  };
}

/** The 8 floats of timeline column `col` (rows of layout.ts): [T, silica, Fe, Mn] then [Al, redox, pigment, stage]. */
export function timelineColumn(preset: Preset, params: ParamValues, col: number): { row0: number[]; row1: number[] } {
  const total = presetDurationYears(preset);
  const c = compositionAt(preset, params, ((col + 0.5) / TIMELINE_SAMPLES) * total);
  return { row0: [c.tempC, c.silicaPpm, c.fePpm, c.mnPpm], row1: [c.alPpm, c.redox, c.pigment, c.stage] };
}
