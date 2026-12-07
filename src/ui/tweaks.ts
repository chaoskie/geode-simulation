// What the user can change before a geode grows: the main dials and the workshop parameters. Pure functions, no DOM.
//
// Two kinds of change exist. Schema parameters (src/sim/params.ts) go to the simulation as overrides. The pulse count
// and the cavity size are not schema parameters: they edit a copy of the preset (the supply pulse period of each
// pulsed stage, and the cavity radii). Every change except the display ones applies by growing the geode again.

import { PARAMS, paramDef, resolveParams, type ParamDef, type ParamKey, type ParamOverrides, type ParamValues } from '../sim/params';
import { flat, type Preset, type Stage } from '../sim/presets/types';
import { compositionAt, stageStarts } from '../sim/timeline';

// ---------- parameter groups for the workshop ----------

export interface Category { id: string; title: string; blurb: string }

export const CATEGORIES: Category[] = [
  { id: 'fluid', title: 'Fluid and chemistry', blurb: 'What the water carries and how easily silica comes out of it.' },
  { id: 'depth', title: 'Depth, heat and pressure', blurb: 'How deep the fluid sits, what that does to its temperature and pressure. Stages that give a temperature keep it; depth then sets pressure only.' },
  { id: 'crystals', title: 'Crystal habit', blurb: 'How crystals nucleate, point and grow.' },
  { id: 'supply', title: 'Supply, layering and sealing', blurb: 'How the wall passes fluid, and when it closes.' },
  { id: 'colour', title: 'Colour', blurb: 'Iron, aluminium and irradiation behind the violet.' },
  { id: 'numerics', title: 'Numerics', blurb: 'Calibration of the grid model. Not geology.' },
  { id: 'display', title: 'Display', blurb: 'How the simulation is shown.' },
];

const CATEGORY_OF: Record<string, string> = {
  temperatureOffsetC: 'fluid', silicaScale: 'fluid', activationEnergyKJ: 'fluid', samThreshold: 'fluid', opalThreshold: 'fluid',
  rateR: 'crystals', rateZ: 'crystals', caxisAnisotropy: 'crystals', terminationElongation: 'crystals', calciteAnisotropy: 'crystals',
  nucleationDensity: 'crystals', cAxisConeDeg: 'crystals',
  gravityLayering: 'supply', gravityThreshold: 'supply', sealThicknessCm: 'supply', sealExponent: 'supply', sealThreshold: 'supply', rechargePerKyr: 'supply',
  irradiationDose: 'colour', feScale: 'colour', alScale: 'colour', heatTreatmentC: 'colour',
  rateScale: 'numerics', quartzRateFactor: 'numerics', depletionPpm: 'numerics', diffusionAlpha: 'numerics', diffusionIters: 'numerics',
  yearsPerStep: 'numerics', gridN: 'numerics',
  yearsPerSecond: 'display',
  depthScale: 'depth', geothermalGradientCPerKm: 'depth', surfaceTempC: 'depth', fluidPressureRatio: 'depth',
};

/** Category of a parameter. A parameter that is not listed above lands by its scope, so none is ever left out. */
export function categoryOf(def: ParamDef): string {
  return CATEGORY_OF[def.key] ?? (def.scope === 'display' ? 'display' : def.scope === 'numerical' ? 'numerics' : 'fluid');
}

export function groupedParams(): { category: Category; params: ParamDef[] }[] {
  return CATEGORIES.map((category) => ({ category, params: PARAMS.filter((p) => categoryOf(p) === category.id) })).filter((g) => g.params.length > 0);
}

export type ApplyKind = 'regrow' | 'live' | 'inert';

/** `live`: takes effect at once. `inert`: stored but not drawn yet (none now). Everything else needs a new growth run. */
export function applyKind(key: string): ApplyKind {
  if (key === 'yearsPerSecond' || key === 'heatTreatmentC') return 'live';
  return 'regrow';
}

// ---------- tweaks ----------

export interface Tweaks {
  params: ParamOverrides;
  /** Multiplier on the number of fluid pulses in each pulsed stage; 0 removes the pulses. */
  pulseFactor: number;
  /** Multiplier on the cavity radii. */
  cavityScale: number;
  /** Burial depth in metres given to every stage that has no depth track of its own; 0 leaves the preset as it is. */
  burialM: number;
}

export const noTweaks = (): Tweaks => ({ params: {}, pulseFactor: 1, cavityScale: 1, burialM: 0 });
export const cloneTweaks = (t: Tweaks): Tweaks => ({ params: { ...t.params }, pulseFactor: t.pulseFactor, cavityScale: t.cavityScale, burialM: t.burialM });

export const MAX_BURIAL_M = 6000;
/** Stages with a depth track of their own. */
export const hasDepthTrack = (preset: Preset) => preset.stages.some((s) => s.depthM);
/** Stages without a depth track: the ones the burial dial reaches. */
export const hasDepthlessStage = (preset: Preset) => preset.stages.some((s) => !s.depthM);
/** Stages whose temperature comes from depth and the gradient (a depth track and no temperature track). */
export const hasGradientStage = (preset: Preset) => preset.stages.some((s) => s.depthM && !s.temperatureC);

/** Value a parameter has for this preset when nothing is tweaked (the preset's own override, else the schema default). */
export function baselineValue(preset: Preset, key: ParamKey): number {
  return preset.params?.[key] ?? paramDef(key).default;
}

export const valueOf = (preset: Preset, t: Tweaks, key: ParamKey): number => t.params[key] ?? baselineValue(preset, key);

/** Sets a parameter, clamped to its schema range; a value equal to the baseline removes the override. */
export function setParam(preset: Preset, t: Tweaks, key: ParamKey, value: number): Tweaks {
  const d = paramDef(key);
  let v = Math.min(d.max, Math.max(d.min, value));
  if (d.integer) v = Math.round(v);
  const params = { ...t.params };
  if (Math.abs(v - baselineValue(preset, key)) < 1e-12) delete params[key];
  else params[key] = v;
  return { ...t, params };
}

export function resetParam(t: Tweaks, key: ParamKey): Tweaks {
  const params = { ...t.params };
  delete params[key];
  return { ...t, params };
}

/** Number of fluid pulses over the whole run at pulse factor 1 (what the preset's stages describe). */
export function pulseCount(preset: Preset, factor = 1): number {
  let n = 0;
  for (const s of preset.stages) if (s.pulse) n += (s.durationYears / s.pulse.periodYears) * factor;
  return Math.round(n);
}

export const hasPulses = (preset: Preset) => preset.stages.some((s) => s.pulse);

/** Largest cavity scale that keeps a wall of at least 12 percent of the nodule radius. */
export function maxCavityScale(preset: Preset): number {
  const n = preset.cavity.nodule.radiiCm, c = preset.cavity.cavity.radiiCm;
  const fit = Math.min(...[0, 1, 2].map((i) => (n[i] * 0.88) / c[i]));
  return Math.max(1, Math.min(1.3, Math.floor(fit * 20) / 20));
}
export const MIN_CAVITY_SCALE = 0.6;

/** A copy of the preset with the pulse count and the cavity size applied. The source preset is not touched. */
export function buildPreset(base: Preset, t: Tweaks): Preset {
  const scale = Math.min(maxCavityScale(base), Math.max(MIN_CAVITY_SCALE, t.cavityScale));
  const pulseOk = t.pulseFactor === 1 || !hasPulses(base);
  const burial = Math.min(MAX_BURIAL_M, Math.max(0, t.burialM));
  if (pulseOk && scale === 1 && burial === 0) return base;
  return {
    ...base,
    cavity: {
      ...base.cavity,
      cavity: { ...base.cavity.cavity, radiiCm: base.cavity.cavity.radiiCm.map((r) => r * scale) as [number, number, number] },
    },
    stages: base.stages.map((s0) => {
      // burial: a flat depth track on a stage without one. A temperature track still wins, so this sets pressure only there.
      const s: Stage = burial > 0 && !s0.depthM ? { ...s0, depthM: flat(burial, 'burial dial (user)') } : s0;
      if (!s.pulse || t.pulseFactor === 1) return s;
      if (t.pulseFactor <= 0) { const { pulse: _drop, ...rest } = s; void _drop; return rest; }
      return { ...s, pulse: { ...s.pulse, periodYears: s.pulse.periodYears / t.pulseFactor } };
    }),
  };
}

/** The overrides to hand to Simulation.create. Out-of-range values throw there, so everything is clamped here. */
export function overridesFor(t: Tweaks): ParamOverrides {
  const out: ParamOverrides = {};
  for (const [k, v] of Object.entries(t.params)) {
    if (v === undefined) continue;
    const d = paramDef(k);
    out[k as ParamKey] = Math.min(d.max, Math.max(d.min, d.integer ? Math.round(v) : v));
  }
  return out;
}

/** Fully resolved parameter values a run with these tweaks uses. */
export const resolvedParams = (preset: Preset, t: Tweaks): ParamValues => resolveParams(preset.params, overridesFor(t));

/** Keys (parameter keys, `pulses`, `cavity`) that differ between the running geode and the wanted one and need a regrow. */
export function pendingChanges(applied: Tweaks, wanted: Tweaks): string[] {
  const out: string[] = [];
  const keys = new Set<string>([...Object.keys(applied.params), ...Object.keys(wanted.params)]);
  for (const k of keys) {
    if (applyKind(k) !== 'regrow') continue;
    const a = applied.params[k as ParamKey], w = wanted.params[k as ParamKey];
    if (a !== w) out.push(k);
  }
  if (applied.pulseFactor !== wanted.pulseFactor) out.push('pulses');
  if (applied.cavityScale !== wanted.cavityScale) out.push('cavity');
  if (applied.burialM !== wanted.burialM) out.push('burial');
  return out;
}

// ---------- the main dials ----------

export interface DialDef {
  id: string;
  label: string;
  hint: string;
  kind: 'param' | 'pulses' | 'cavity' | 'burial';
  key?: ParamKey;
  unit: string;
  /** Slider position is logarithmic. */
  log?: boolean;
  step: number;
}

export const DIALS: DialDef[] = [
  { id: 'temperature', label: 'Temperature offset', hint: 'Warmer fluid grows faster and dissolves more silica.', kind: 'param', key: 'temperatureOffsetC', unit: '°C', step: 0.5 },
  { id: 'burial', label: 'Burial depth', hint: 'How deep the fluid sits. It raises the pressure, never the temperature of a stage that gives its own.', kind: 'burial', unit: 'm', step: 50 },
  { id: 'depthscale', label: 'Depth scale', hint: 'Stretches or shrinks the depth of every stage that gives one.', kind: 'param', key: 'depthScale', unit: 'x', log: true, step: 0.05 },
  { id: 'gradient', label: 'Geothermal gradient', hint: 'Degrees gained per km of depth, for stages that give a depth and no temperature.', kind: 'param', key: 'geothermalGradientCPerKm', unit: '°C/km', step: 1 },
  { id: 'silica', label: 'Silica supply', hint: 'More silica means more bands and a faster fill.', kind: 'param', key: 'silicaScale', unit: 'x', step: 0.05 },
  { id: 'heat', label: 'Heat treatment', hint: 'Heat the finished stone: amethyst pales near 400 °C, goes green or yellow above 420 °C. Applies at once.', kind: 'param', key: 'heatTreatmentC', unit: '°C', step: 5 },
  { id: 'iron', label: 'Iron', hint: 'Iron in the quartz gives amethyst its violet.', kind: 'param', key: 'feScale', unit: 'x', step: 0.05 },
  { id: 'pulses', label: 'Fluid pulses', hint: 'Each pulse of fresh fluid lays down one band.', kind: 'pulses', unit: 'x', step: 0.25 },
  { id: 'cavity', label: 'Cavity size', hint: 'A bigger hollow leaves a thinner wall.', kind: 'cavity', unit: 'x', step: 0.05 },
  { id: 'seeds', label: 'Crystal seed density', hint: 'More seeds, more and smaller crystals.', kind: 'param', key: 'nucleationDensity', unit: 'per cell', log: true, step: 0.01 },
];

export interface DialRange { min: number; max: number }

export function dialRange(d: DialDef, preset: Preset): DialRange {
  if (d.kind === 'param') { const p = paramDef(d.key!); return { min: p.min, max: p.max }; }
  if (d.kind === 'pulses') return { min: 0, max: 3 };
  if (d.kind === 'burial') return { min: 0, max: MAX_BURIAL_M };
  return { min: MIN_CAVITY_SCALE, max: maxCavityScale(preset) };
}

export function dialValue(d: DialDef, preset: Preset, t: Tweaks): number {
  if (d.kind === 'param') return valueOf(preset, t, d.key!);
  return d.kind === 'pulses' ? t.pulseFactor : d.kind === 'burial' ? t.burialM : t.cavityScale;
}

export function setDial(d: DialDef, preset: Preset, t: Tweaks, value: number): Tweaks {
  if (d.kind === 'param') return setParam(preset, t, d.key!, value);
  const r = dialRange(d, preset);
  const v = Math.min(r.max, Math.max(r.min, value));
  if (d.kind === 'burial') return { ...t, burialM: Math.round(v) };
  return d.kind === 'pulses' ? { ...t, pulseFactor: v } : { ...t, cavityScale: v };
}

export function dialBaseline(d: DialDef, preset: Preset): number {
  return d.kind === 'param' ? baselineValue(preset, d.key!) : d.kind === 'burial' ? 0 : 1;
}

export interface DialUse {
  /** The dial is shown at all. */
  shown: boolean;
  /** Changing it changes the run of this locality. */
  effective: boolean;
  /** Plain words about what it does here, when that differs from the general hint. */
  note: string | null;
}

/** What a depth dial does for this locality, so the interface never promises more than the model does. */
export function dialUse(d: DialDef, preset: Preset): DialUse {
  if (d.id === 'burial') {
    const temps = preset.stages.every((s) => s.depthM || s.temperatureC);
    return { shown: hasDepthlessStage(preset), effective: true,
      note: temps && !hasGradientStage(preset) ? 'Here every stage has its own temperature, so depth changes the pressure only (a few percent more quartz solubility).' : null };
  }
  if (d.id === 'depthscale') return { shown: hasDepthTrack(preset), effective: true, note: null };
  if (d.id === 'gradient') {
    const e = hasGradientStage(preset);
    return { shown: true, effective: e, note: e ? null : 'Not used here: this locality sets its temperatures directly.' };
  }
  return { shown: true, effective: true, note: null };
}

/** Workshop note for a parameter that does nothing, or less than its name suggests, for this locality. */
export function paramNote(key: string, preset: Preset, t: Tweaks = noTweaks()): string | null {
  const buried = t.burialM > 0;
  if (key === 'geothermalGradientCPerKm' && !hasGradientStage(preset)) return 'No stage here takes its temperature from depth, so this changes nothing.';
  if (key === 'surfaceTempC' && !hasGradientStage(preset)) return 'No stage here takes its temperature from depth, so this changes nothing.';
  if (key === 'depthScale' && !hasDepthTrack(preset) && !buried) return 'No stage here has a depth. Give them one with the burial depth above.';
  if (key === 'fluidPressureRatio' && !hasDepthTrack(preset) && !buried) return 'Pressure follows depth, and no stage here has one: set a burial depth above first.';
  return null;
}

// ---------- pressure and temperature per stage ----------

export interface StageReadout {
  name: string;
  tempFromC: number;
  tempToC: number;
  pressureFromBar: number;
  pressureToBar: number;
  /** Depth in metres at the start and end of the stage, null when the stage has no depth. */
  depthFromM: number | null;
  depthToM: number | null;
}

/** Temperature, pressure and depth at the start and end of each stage, from compositionAt (so it shows what the sim uses). */
export function stageReadouts(preset: Preset, params: ParamValues): StageReadout[] {
  const starts = stageStarts(preset);
  return preset.stages.map((s, i) => {
    const a = compositionAt(preset, params, starts[i]);
    const b = compositionAt(preset, params, starts[i] + s.durationYears * (1 - 1e-9));
    const hasDepth = !!s.depthM;
    return {
      name: s.name, tempFromC: a.tempC, tempToC: b.tempC, pressureFromBar: a.pressureBar, pressureToBar: b.pressureBar,
      depthFromM: hasDepth ? a.depthM : null, depthToM: hasDepth ? b.depthM : null,
    };
  });
}

function range(a: number, b: number, fmt: (v: number) => string, unit: string): string {
  const x = fmt(a), y = fmt(b);
  return x === y ? `${x} ${unit}` : `${x} to ${y} ${unit}`;
}
const fmtP = (v: number) => (v < 10 ? String(Number(v.toFixed(2))) : v < 100 ? String(Number(v.toFixed(1))) : Math.round(v).toLocaleString('en-US'));

/** One line for a stage: "90 to 60 °C, 420 bar, depth 4.3 km". Plain words, no em dashes. */
export function readoutText(r: StageReadout): string {
  const parts = [range(r.tempFromC, r.tempToC, (v) => String(Math.round(v)), '°C'), range(r.pressureFromBar, r.pressureToBar, fmtP, 'bar')];
  if (r.depthFromM !== null && r.depthToM !== null) {
    const km = Math.max(r.depthFromM, r.depthToM) >= 1000;
    parts.push(`depth ${km ? range(r.depthFromM / 1000, r.depthToM / 1000, (v) => String(Number(v.toFixed(2))), 'km') : range(r.depthFromM, r.depthToM, (v) => String(Math.round(v)), 'm')}`);
  }
  return parts.join(', ');
}

/** Slider position 0..1 for a value (log dials are logarithmic) and back. */
export function toSlider(value: number, r: DialRange, log?: boolean): number {
  if (log) return (Math.log(value) - Math.log(r.min)) / (Math.log(r.max) - Math.log(r.min));
  return (value - r.min) / (r.max - r.min);
}
export function fromSlider(pos: number, r: DialRange, log?: boolean): number {
  const p = Math.min(1, Math.max(0, pos));
  if (log) return Math.exp(Math.log(r.min) + p * (Math.log(r.max) - Math.log(r.min)));
  return r.min + p * (r.max - r.min);
}
