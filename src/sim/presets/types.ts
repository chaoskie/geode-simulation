// Preset format: a cavity spec plus a list of stages. Every value that comes from research carries a source key
// (resolving in docs/research/formation.md or docs/research/presets.md) or the marker TODO(presets.md).

import type { CavitySpec, CrackSpec } from '../cavity';
import { validateFluid, type FluidChemistry } from '../fluid';
import type { ParamOverrides } from '../params';

export type { CrackSpec } from '../cavity';

export type CalciteHabit = 'rhombohedron' | 'scalenohedron';

/** Where calcite crystals may nucleate: only on quartz (today's behaviour), or also on wall and fringe surfaces. */
export type CalciteSubstrate = 'quartz' | 'wall';

export type PhaseName = 'celadonite' | 'chalcedony' | 'opal' | 'quartz' | 'calcite' | 'calciteFringe';

/** Bit flags handed to the kernels. */
export const PHASE_BIT: Record<PhaseName, number> = { celadonite: 1, chalcedony: 2, opal: 4, quartz: 8, calcite: 16, calciteFringe: 32 };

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
  /** Irregular pulses (0 to 1): each period is `periodYears * (1 + jitter * u)` with u in [-1, 1] drawn per pulse from a fixed hash. */
  jitter?: number;
  /** Irregular amplitude (0 to 1): each pulse's off level is `low * (1 + ampJitter * u)`, clamped to 0..1. */
  ampJitter?: number;
  src: string;
}

/**
 * Self-organised fine oscillation of the silica supply at the growth front, a threshold-relaxation oscillator after the
 * mechanism of Wang and Merino 1990 (autocatalytic crystallisation coupled to diffusion) and Heaney and Davis 1995
 * (depletion at the fibre tips switches growth off until the front fluid recovers). The silica at the front, as a
 * fraction x of the inflow, relaxes towards 1 at `ratePerKyr`; when it reaches `threshold` a burst of crystallisation
 * drops it to `reset` and the cycle starts again. The period T = ln((1 - reset) / (1 - threshold)) / rate comes out of
 * the three numbers, it is not an input. The reset level varies from burst to burst (`jitter`), so the spacing of the
 * bands is irregular. The silica supply of the stage is multiplied by x / threshold (1 at the peak). This is a lumped
 * (0-D) version of the mechanism: all of the front oscillates in step, which gives wall-parallel bands.
 */
export interface Oscillator {
  /** Recharge rate of the front fluid, per 1000 yr. */
  ratePerKyr: number;
  /** Fraction of the inflow concentration at which a burst starts (0..1). */
  threshold: number;
  /** Fraction of the inflow concentration right after a burst (0..threshold). */
  reset: number;
  /** Relative variation of the reset level between bursts (0..1). */
  jitter: number;
  /** When true the pigment follows the oscillation (dark and light fine bands). */
  pigmentOnOscillation?: boolean;
  src: string;
}

export interface Boiling {
  /**
   * Calcite drive added per unit steam fraction (default 0: boiling does not touch calcite). PROXY, UNSOURCED: CO2 is lost to the
   * steam and drives calcite (Simmons and Christenson 1994, not obtained), but there is no CO2 track and no partition law behind this
   * number. It scales the visible calcite flush only.
   */
  calciteGain?: number;
  src: string;
}

/**
 * A mineral of a stage, by id in the mineral table (src/sim/minerals.ts). The phases of a stage already switch on their minerals
 * (`PHASE_MINERAL`); an entry here adds a mineral that has no phase, or sets options of one that has.
 */
export interface StageMineral {
  id: string;
  /** Drive track of a 'track' mineral (relative supersaturation, like `calcite`); read as `Composition.drives[id]`. */
  drive?: Track;
  /** Index into the mineral's habits (default 0). */
  habit?: number;
  /** The mineral's crystals also seed on wall surfaces and grow at their own rate (as `calciteSubstrate: 'wall'`). */
  wall?: boolean;
}

/**
 * Cavity event (issue 55, docs/sim-model.md "Cavity events"): at a time inside a stage, a crack generator opens gaps in the solid body
 * in one step (Pratt 2001 p.201: the septarian cracks open near-instantaneously relative to cementation). Opened cells become fluid at
 * the stage's silica, and the following growth fills them. The set of cells is a pure function of position and seed.
 */
export interface Rupture {
  /** Fraction of the stage at which the event happens (default 0, the stage start). It fires at the first step that starts at or after it. */
  atFrac?: number;
  /**
   * What opens. 'cavity': the preset's own cavity (cavity.cavity), which then starts as host rock and opens here (at most one event may
   * open it). Otherwise a crack network of its own, centred on the cavity centre: `scaleCm` is its radiiCm[0] (reach = reachFrac * scaleCm).
   */
  open: 'cavity' | { crack: CrackSpec; scaleCm: number; noiseAmp?: number; noiseFreq?: number };
  /**
   * When true the event also cuts earlier deposits (layers and crystals), as a later septarian rupture cuts the first lining (Pratt 2001
   * p.197 to 201). Default false: only host rock opens.
   */
  cutsDeposits?: boolean;
  src: string;
}

export interface Stage {
  name: string;
  durationYears: number;
  durationSrc: string;
  phases: PhaseName[];
  /** Further minerals of the stage, or options of the ones the phases imply (optional, see StageMineral). A stage needs a phase or a mineral. */
  minerals?: StageMineral[];
  /** Fluid temperature. Optional when `depthM` is given: then T = surfaceTempC + gradient * depth (docs/sim-model.md). */
  temperatureC?: Track;
  /** Burial depth in metres. Sets the fluid pressure, and the temperature of a stage without `temperatureC`. */
  depthM?: Track;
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
  /**
   * Substrate of the calcite crystals of this stage (default 'quartz': late calcite on quartz only). With 'wall' they also seed on
   * host, lining and fibrous calcite surfaces, and grow at the carbonate rate (calciteRateScale, calciteEaKJ) instead of the quartz rate.
   * Source: Hendry2006 (sparry calcite fills the crack on the fringe), presets.md section 8.
   */
  calciteSubstrate?: CalciteSubstrate;
  /**
   * Boiling (issue 43, docs/sim-model.md). When set, the stage's fluid pressure is not raised to Psat(T): where the
   * hydrostatic pressure is below the saturation pressure of the stage temperature the fluid boils, T is held at the boiling
   * point for that pressure, the steam fraction comes from an enthalpy balance and the silica of the liquid rises by 1 / (1 - x).
   * Needs a `depthM` track (pressure comes from depth).
   */
  boiling?: Boiling;
  pulse?: Pulse;
  /**
   * Flat water-level bands: the sol that the bulk reservoir settles (issue 79, bulkFluid.ts) collects only in sinks, pits and the flat top
   * of earlier deposit, so each settling episode lays a layer with a horizontal top. Without it the sediment lands on every floor cell.
   * Source: docs/research/formation.md, "Horizontal layering".
   */
  levelBands?: boolean;
  /**
   * Fluid chemistry beyond silica: pH and the cations that flocculate a silica sol (src/sim/fluid.ts, issue 52). Without it the stage has
   * pH 7 and no flocculating cations (flocculation F = 0).
   */
  fluid?: FluidChemistry;
  /**
   * The fluid carries Mg and alkalinity (pH about 8 or more, no clay sink), so Mg-hydroxide nuclei exist (Kastner 1977, issue 59, opal.ts):
   * an `opal` stage may lay down opal-CT directly at S_am 0.72 to 1, and opal-A ages `mgAgeingFactor` times faster. Off by default.
   */
  mgNuclei?: boolean;
  /** Fine self-organised oscillation on top of the pulses (see Oscillator). */
  oscillator?: Oscillator;
  /** Cavity event of this stage (see Rupture). */
  rupture?: Rupture;
  /**
   * A stage in which nothing deposits on purpose (for example the cementation of a concretion before it cracks). Such a stage may have
   * no phases and no minerals.
   */
  idle?: boolean;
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
  /**
   * Ageing of opal-A to opal-CT after the run, at one temperature (issue 59, opal.ts). Off unless
   * the opal phase of the real geode today is measured (only moroccan-agate): how fast silica ages in a sealed geode after the fluid has
   * left is contested (docs/research/opal-banding-thresholds.md 1.4, tension 2).
   */
  postFormationAgeing?: { years: number; tempC: number; src: string };
  /** Parameter overrides that belong to this preset (the caller's overrides win). */
  params?: ParamOverrides;
}

export const flat = (value: number, src: string): Track => ({ pts: [[0, value], [1, value]], src });
export const ramp = (from: number, to: number, src: string): Track => ({ pts: [[0, from], [1, to]], src });
export const track = (src: string, ...pts: [number, number][]): Track => ({ pts, src });

/** Stage with defaults: no impurities, no pigment, no calcite. */
export function stage(s: Partial<Stage> & Pick<Stage, 'name' | 'durationYears' | 'durationSrc' | 'phases' | 'silicaPpm'>): Stage {
  const none = flat(0, 'none');
  return { fePpm: none, mnPpm: none, alPpm: none, redox: flat(0.5, 'TODO(presets.md)'), pigment: none, calcite: none, ...s };
}

export const presetDurationYears = (p: Preset) => p.stages.reduce((a, s) => a + s.durationYears, 0);

/** Validation used by tests and at load time. Returns a list of problems, empty when the preset is sound. */
export function validatePreset(p: Preset): string[] {
  const bad: string[] = [];
  if (p.stages.length === 0) bad.push('no stages');
  if (p.postFormationAgeing) {
    const a = p.postFormationAgeing;
    if (!(a.years > 0) || !(a.tempC >= 0 && a.tempC <= 230)) bad.push(`${p.id}: invalid postFormationAgeing`);
    if (!a.src) bad.push(`${p.id}: postFormationAgeing has no source`);
  }
  const tracks = ['temperatureC', 'depthM', 'silicaPpm', 'fePpm', 'mnPpm', 'alPpm', 'redox', 'pigment', 'calcite'] as const;
  p.stages.forEach((s, si) => {
    const where = `${p.id}/${s.name}`;
    if (!(s.durationYears > 0)) bad.push(`${where}: duration must be positive`);
    if (!s.durationSrc) bad.push(`${where}: duration has no source`);
    if (s.phases.length === 0 && !s.minerals?.length && !s.idle) bad.push(`${where}: no phases`);
    if (s.idle && (s.phases.length > 0 || s.minerals?.length)) bad.push(`${where}: an idle stage deposits nothing, so it has no phases or minerals`);
    if (s.rupture) {
      const r = s.rupture;
      if (!r.src) bad.push(`${where}: rupture has no source`);
      if (r.atFrac !== undefined && !(r.atFrac >= 0 && r.atFrac < 1)) bad.push(`${where}: rupture atFrac outside 0..1`);
      if (r.open !== 'cavity') {
        if ((r.open.noiseAmp ?? 0) > 0 && !((r.open.noiseFreq ?? 0) > 0)) bad.push(`${where}: rupture noiseAmp needs a positive noiseFreq`);
        const c = r.open.crack;
        if (!(r.open.scaleCm > 0 && c.widthCm > 0 && c.taperExp > 0 && c.reachFrac > 0 && c.reachFrac <= 1 && c.coreRadiusCm >= 0)) bad.push(`${where}: invalid rupture crack spec`);
      }
    }
    if (si > 0 && p.stages[si - 1].name === s.name) bad.push(`${where}: duplicate stage name`);
    if (!s.temperatureC && !s.depthM) bad.push(`${where}: needs a temperatureC or a depthM track`);
    for (const t of tracks) {
      const tr = s[t];
      if (!tr) continue;
      if (!tr.src) bad.push(`${where}.${t}: no source key`);
      if (tr.pts.length < 1) bad.push(`${where}.${t}: no points`);
      for (let i = 0; i < tr.pts.length; i++) {
        const [x, v] = tr.pts[i];
        if (!(x >= 0 && x <= 1)) bad.push(`${where}.${t}: point ${i} outside 0..1`);
        if (i > 0 && !(x >= tr.pts[i - 1][0])) bad.push(`${where}.${t}: points not sorted`);
        if (!Number.isFinite(v)) bad.push(`${where}.${t}: non-finite value`);
      }
    }
    for (const [, v] of s.temperatureC?.pts ?? []) if (v < 0 || v > 230) bad.push(`${where}.temperatureC: ${v} outside 0..230 (Gotze2020)`);
    for (const [, v] of s.depthM?.pts ?? []) if (v < 0 || v > 15000) bad.push(`${where}.depthM: ${v} outside 0..15000 m`);
    for (const [, v] of s.silicaPpm.pts) if (v < 0 || v > 1000) bad.push(`${where}.silicaPpm: ${v} outside 0..1000`);
    for (const t of ['redox', 'pigment'] as const) for (const [, v] of s[t].pts) if (v < 0 || v > 1) bad.push(`${where}.${t}: ${v} outside 0..1`);
    if (s.boiling) {
      if (!s.depthM) bad.push(`${where}: boiling needs a depthM track`);
      if (!s.boiling.src) bad.push(`${where}: boiling has no source`);
      if (!(s.boiling.calciteGain === undefined || s.boiling.calciteGain >= 0)) bad.push(`${where}: boiling calciteGain must be >= 0`);
    }
    if (s.fluid) bad.push(...validateFluid(s.fluid, where));
    if (s.pulse) {
      const q = s.pulse;
      if (!(q.periodYears > 0) || !(q.duty > 0 && q.duty < 1) || !(q.low >= 0 && q.low <= 1)) bad.push(`${where}: invalid pulse`);
      if (!q.src) bad.push(`${where}: pulse has no source`);
      for (const j of [q.jitter, q.ampJitter]) if (j !== undefined && !(j >= 0 && j <= 1)) bad.push(`${where}: pulse jitter outside 0..1`);
    }
    if (s.oscillator) {
      const o = s.oscillator;
      if (!(o.ratePerKyr > 0) || !(o.threshold > 0 && o.threshold < 1) || !(o.reset > 0 && o.reset < o.threshold) || !(o.jitter >= 0 && o.jitter <= 1)) bad.push(`${where}: invalid oscillator`);
      if (!o.src) bad.push(`${where}: oscillator has no source`);
    }
  });
  if (p.stages.filter((s) => s.rupture?.open === 'cavity').length > 1) bad.push(`${p.id}: more than one rupture opens the cavity`);
  {
    // the event that opens the cavity comes first: an earlier crack event would open part of a cavity that does not exist yet
    const starts: number[] = [];
    p.stages.reduce((t, s) => { starts.push(t); return t + s.durationYears; }, 0);
    const times = p.stages.map((s, i) => (s.rupture ? { t: starts[i] + (s.rupture.atFrac ?? 0) * s.durationYears, cavity: s.rupture.open === 'cavity' } : undefined)).filter((x) => x !== undefined);
    const cav = times.find((x) => x.cavity);
    if (cav && times.some((x) => !x.cavity && x.t < cav.t)) bad.push(`${p.id}: a crack event comes before the event that opens the cavity`);
  }
  if (p.stages.filter((s) => s.rupture).length > 32) bad.push(`${p.id}: more than 32 cavity events`);
  if (p.cavity.cavity.shape === 'crack') {
    const c = p.cavity.cavity.crack;
    if (!c) bad.push(`${p.id}: crack cavity without a crack spec`);
    else if (!(c.widthCm > 0 && c.taperExp > 0 && c.reachFrac > 0 && c.reachFrac <= 1 && c.coreRadiusCm >= 0)) bad.push(`${p.id}: invalid crack spec`);
  }
  if (!p.cavity.boxCm || p.cavity.nodule.radiiCm.some((r) => r * 2 >= p.cavity.boxCm)) bad.push(`${p.id}: nodule does not fit the box`);
  return bad;
}
