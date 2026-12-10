// Fluid composition as a function of simulated time, from a preset's stages. Pure and CPU only: the simulation
// evaluates it once per step and uploads the values as uniforms and into the timeline texture.

import { amorphousSilicaSolubilityPpm, quartzSolubilityAtPressurePpm } from './chemistry';
import { fluidStateAt, type FluidChemistry, type FluidState } from './fluid';
import { TIMELINE_SAMPLES } from './layout';
import type { ParamValues } from './params';
import { WATER_MAX_C, WATER_MIN_C, boilingPointC, saturationPressureBar, steamFraction } from './water';
import { PHASE_BIT, presetDurationYears, type Oscillator, type Preset, type Pulse, type Track } from './presets/types';

export interface Composition {
  stage: number;
  stageName: string;
  /** Bit flags from PHASE_BIT. */
  phases: number;
  tempC: number;
  /** Burial depth in metres after `depthScale`, 0 for a stage without a depth track. */
  depthM: number;
  /** Fluid pressure in bar: from depth when the stage has a depth track, else the saturation pressure at tempC. */
  pressureBar: number;
  silicaPpm: number;
  fePpm: number;
  mnPpm: number;
  alPpm: number;
  redox: number;
  pigment: number;
  calcite: number;
  /** Drive of every track mineral, by drive key (`calcite`, and the id of each stage mineral entry that has a `drive` track). */
  drives: Record<string, number>;
  /** 0 rhombohedron, 1 scalenohedron (shape id of the calcite crystals nucleated in this stage minus one). */
  calciteHabit: number;
  /** 1 when calcite crystals of this stage also nucleate on wall and fringe surfaces (stage calciteSubstrate 'wall'). */
  calciteWall: number;
  /** Steam mass fraction x of the adiabatic flash when the stage boils (see `Stage.boiling`), 0 when it does not. */
  steamFraction: number;
  /** 1 when the fluid is boiling (pressure below the saturation pressure of the reservoir temperature, stage has `boiling`). */
  boiling: number;
  /** Silica multiplier from the pulse pattern, 0..1 (1 when there is no pulse). */
  pulseWeight: number;
  /** pH, cations, the sol threshold S_crit and the flocculation F (src/sim/fluid.ts; defaults when the stage has no `fluid` block). */
  fluid: FluidState;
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

/** Deterministic value in [0, 1) from three integers (a fixed hash, so the pulse pattern depends on the preset only). */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const signed = (u: number) => 2 * u - 1;

/** Pulse at stage time tIn: waveform w in 0..1 and the off level `low` of that pulse. Irregular when jitter or ampJitter are set. */
export function pulseAt(p: Pulse, tIn: number, salt = 0): { w: number; low: number } {
  const jit = p.jitter ?? 0, aj = p.ampJitter ?? 0;
  let phase: number, low = p.low;
  if (jit === 0 && aj === 0) {
    phase = (((tIn / p.periodYears) % 1) + 1) % 1;
  } else {
    let start = 0, k = 0;
    for (;;) {
      const per = p.periodYears * (1 + jit * signed(hash01(salt, k, 1)));
      if (tIn < start + per || per <= 0) { phase = (tIn - start) / per; break; }
      start += per;
      k++;
    }
    low = Math.min(1, Math.max(0, p.low * (1 + aj * signed(hash01(salt, k, 2)))));
  }
  const e = p.edge ?? 0.1;
  return { w: smoothstep(0, e, phase) * (1 - smoothstep(p.duty, p.duty + e, phase)), low };
}

/** Pulse waveform in 0..1: 1 is the "on" part of the period, with smooth edges. */
export function pulseWave(p: Pulse, tInStage: number, salt = 0): number {
  return pulseAt(p, tInStage, salt).w;
}

/** Period of one burst cycle of an oscillator whose reset level is x0 (years). */
export function oscillatorPeriodYears(o: Oscillator, x0 = o.reset): number {
  return (1000 / o.ratePerKyr) * Math.log((1 - x0) / (1 - o.threshold));
}

/**
 * Threshold-relaxation oscillator at stage time tIn: m = x / threshold in (0, 1] (silica multiplier) and the phase
 * `level` in 0..1 (0 right after a burst, 1 at the threshold). x(tau) = 1 - (1 - x0) exp(-rate tau) within each cycle.
 */
export function oscillatorAt(o: Oscillator, tIn: number, salt = 0): { m: number; level: number } {
  let start = 0, k = 0;
  for (;;) {
    const x0 = Math.min(o.threshold - 0.02, Math.max(0.02, o.reset * (1 + o.jitter * signed(hash01(salt, k, 3)))));
    const per = oscillatorPeriodYears(o, x0);
    if (tIn < start + per) {
      const x = 1 - (1 - x0) * Math.exp((-o.ratePerKyr * (tIn - start)) / 1000);
      return { m: x / o.threshold, level: (x - x0) / (o.threshold - x0) };
    }
    start += per;
    k++;
  }
}

/** Hydrostatic pressure gradient used for depth: rho_w g with rho_w = 1000 kg/m^3 (docs/research/pressure-temperature.md section 6). */
export const HYDROSTATIC_BAR_PER_M = (1000 * 9.80665) / 1e5;

/** Fluid pressure in bar at depth z metres: (1 bar + rho_w g z) times the fluid pressure ratio, at least Psat(T). */
export function fluidPressureBar(depthM: number, tempC: number, fluidPressureRatio: number): number {
  const psat = saturationPressureBar(Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, tempC)));
  return Math.max((1 + HYDROSTATIC_BAR_PER_M * depthM) * fluidPressureRatio, psat);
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

/** End of each stage in simulated years (the last one is the preset duration). */
export function stageEnds(preset: Preset): number[] {
  const out: number[] = [];
  let t = 0;
  for (const s of preset.stages) {
    t += s.durationYears;
    out.push(t);
  }
  return out;
}

/**
 * The step at which each stage ends: the first step whose start time is at or past the stage end, capped at the total. Stepping a
 * simulation to exactly this count leaves it at the boundary (src/sim/check.ts and the pause in the interface stop there).
 */
export function stageEndSteps(preset: Preset, yearsPerStep: number, totalSteps: number): number[] {
  return stageEnds(preset).map((t) => Math.min(totalSteps, Math.ceil(t / yearsPerStep)));
}

/** Index of the stage that holds simulated time t (the last stage for t at or past the end). */
export function stageIndexAt(preset: Preset, t: number): number {
  const starts = stageStarts(preset);
  let i = 0;
  while (i + 1 < starts.length && t >= starts[i + 1]) i++;
  return i;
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
  // the stage index salts the hash so the stages of one preset do not share an irregular pattern
  const pu = s.pulse ? pulseAt(s.pulse, tIn, si + 1) : { w: 1, low: 1 };
  const osc = s.oscillator ? oscillatorAt(s.oscillator, tIn, si + 101) : { m: 1, level: 1 };
  const w = pu.w;
  const pulseWeight = (pu.low + (1 - pu.low) * w) * osc.m;
  // the fine oscillation is an oscillation of the supersaturation (front depletion), so it scales the excess over the
  // solubility of the phase the stage grows and never takes the fluid below saturation by itself; supply pulses scale the
  // silica itself, as before
  const depthM = s.depthM ? Math.max(0, evalTrack(s.depthM, f) * params.depthScale) : 0;
  // a temperature track wins; without one the temperature follows the geothermal gradient with depth
  const resC = (s.temperatureC ? evalTrack(s.temperatureC, f) : params.surfaceTempC + (params.geothermalGradientCPerKm * depthM) / 1000) + params.temperatureOffsetC;
  // boiling: the track (or gradient) temperature is the reservoir fluid; below its saturation pressure the fluid flashes and
  // sits on the boiling curve of the actual pressure. Stages without the option keep the clamp to Psat(T) exactly as before.
  let tempC = resC, pressureBar: number, steam = 0, boiling = 0;
  if (s.boiling && s.depthM) {
    const hydro = (1 + HYDROSTATIC_BAR_PER_M * depthM) * params.fluidPressureRatio;
    const clampedRes = Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, resC));
    if (hydro < saturationPressureBar(clampedRes)) {
      boiling = 1;
      pressureBar = hydro;
      tempC = Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, boilingPointC(hydro)));
      steam = steamFraction(resC, hydro, hydro);
    } else pressureBar = hydro;
  } else {
    const clampedC = Math.min(WATER_MAX_C, Math.max(WATER_MIN_C, tempC));
    pressureBar = s.depthM ? fluidPressureBar(depthM, tempC, params.fluidPressureRatio) : saturationPressureBar(clampedC);
  }
  const amorphous = s.phases.some((ph) => ph === 'chalcedony' || ph === 'opal' || ph === 'celadonite');
  const ceq = amorphous ? amorphousSilicaSolubilityPpm(tempC) : quartzSolubilityAtPressurePpm(tempC, pressureBar);
  // the liquid left after the steam left carries all the silica: concentration by 1 / (1 - x)
  const cin = (evalTrack(s.silicaPpm, f) * params.silicaScale) / (1 - steam);
  const silica = (cin > ceq ? ceq + (cin - ceq) * osc.m : cin) * (pu.low + (1 - pu.low) * w);
  const oscPigment = s.oscillator?.pigmentOnOscillation ? 0.35 + 0.65 * osc.level : 1;
  const calcite = evalTrack(s.calcite, f) + (s.boiling?.calciteGain ?? 0) * steam;
  const drives: Record<string, number> = { calcite };
  for (const m of s.minerals ?? []) if (m.drive) drives[m.id] = evalTrack(m.drive, f);
  return {
    stage: si,
    stageName: s.name,
    phases: s.phases.reduce((a, ph) => a | PHASE_BIT[ph], 0),
    tempC,
    depthM,
    pressureBar,
    silicaPpm: silica,
    fePpm: evalTrack(s.fePpm, f) * params.feScale,
    mnPpm: evalTrack(s.mnPpm, f),
    alPpm: evalTrack(s.alPpm, f) * params.alScale,
    redox: evalTrack(s.redox, f),
    pigment: evalTrack(s.pigment, f) * (s.pulse?.pigmentOnPulse ? w : 1) * oscPigment,
    calcite,
    drives,
    calciteHabit: s.calciteHabit === 'scalenohedron' ? 1 : 0,
    calciteWall: s.calciteSubstrate === 'wall' ? 1 : 0,
    steamFraction: steam,
    boiling,
    pulseWeight,
    fluid: fluidStateAt(steam > 0 ? concentrateFluid(s.fluid, 1 / (1 - steam)) : s.fluid, f, tempC, silica, params, evalTrack),
  };
}

/**
 * The liquid left after flashing carries all non-volatile solutes, like the silica above: the cation tracks are concentrated by
 * `k = 1 / (1 - steam)`. pH is left as given (its change on degassing is not modelled).
 */
function concentrateFluid(fluid: FluidChemistry | undefined, k: number): FluidChemistry | undefined {
  if (!fluid) return fluid;
  const out: FluidChemistry = { ...fluid };
  for (const key of ['naMM', 'caMM', 'mgMM', 'fe3MM', 'alMM'] as const) {
    const tr = fluid[key];
    if (tr) out[key] = { ...tr, pts: tr.pts.map(([x, v]) => [x, v * k] as [number, number]) };
  }
  return out;
}

/**
 * The floats of timeline column `col` (rows of layout.ts): [T, silica, Fe, Mn], [Al, redox, pigment, stage] and
 * [pressure bar, depth m, steam fraction (0 when not boiling), carbonate drive].
 */
export function timelineColumn(preset: Preset, params: ParamValues, col: number): { row0: number[]; row1: number[]; row2: number[] } {
  const total = presetDurationYears(preset);
  const c = compositionAt(preset, params, ((col + 0.5) / TIMELINE_SAMPLES) * total);
  return {
    row0: [c.tempC, c.silicaPpm, c.fePpm, c.mnPpm],
    row1: [c.alPpm, c.redox, c.pigment, c.stage],
    row2: [c.pressureBar, c.depthM, c.steamFraction, c.calcite],
  };
}
