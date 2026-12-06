// What the user can change before a geode grows: the main dials and the workshop parameters. Pure functions, no DOM.
//
// Two kinds of change exist. Schema parameters (src/sim/params.ts) go to the simulation as overrides. The pulse count
// and the cavity size are not schema parameters: they edit a copy of the preset (the supply pulse period of each
// pulsed stage, and the cavity radii). Every change except the display ones applies by growing the geode again.

import { PARAMS, paramDef, resolveParams, type ParamDef, type ParamKey, type ParamOverrides, type ParamValues } from '../sim/params';
import type { Preset } from '../sim/presets/types';

// ---------- parameter groups for the workshop ----------

export interface Category { id: string; title: string; blurb: string }

export const CATEGORIES: Category[] = [
  { id: 'fluid', title: 'Fluid and chemistry', blurb: 'What the water carries and how easily silica comes out of it.' },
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
}

export const noTweaks = (): Tweaks => ({ params: {}, pulseFactor: 1, cavityScale: 1 });
export const cloneTweaks = (t: Tweaks): Tweaks => ({ params: { ...t.params }, pulseFactor: t.pulseFactor, cavityScale: t.cavityScale });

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
  if (pulseOk && scale === 1) return base;
  return {
    ...base,
    cavity: {
      ...base.cavity,
      cavity: { ...base.cavity.cavity, radiiCm: base.cavity.cavity.radiiCm.map((r) => r * scale) as [number, number, number] },
    },
    stages: base.stages.map((s) => {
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
  return out;
}

// ---------- the main dials ----------

export interface DialDef {
  id: string;
  label: string;
  hint: string;
  kind: 'param' | 'pulses' | 'cavity';
  key?: ParamKey;
  unit: string;
  /** Slider position is logarithmic. */
  log?: boolean;
  step: number;
}

export const DIALS: DialDef[] = [
  { id: 'temperature', label: 'Temperature offset', hint: 'Warmer fluid grows faster and dissolves more silica.', kind: 'param', key: 'temperatureOffsetC', unit: '°C', step: 0.5 },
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
  return { min: MIN_CAVITY_SCALE, max: maxCavityScale(preset) };
}

export function dialValue(d: DialDef, preset: Preset, t: Tweaks): number {
  if (d.kind === 'param') return valueOf(preset, t, d.key!);
  return d.kind === 'pulses' ? t.pulseFactor : t.cavityScale;
}

export function setDial(d: DialDef, preset: Preset, t: Tweaks, value: number): Tweaks {
  if (d.kind === 'param') return setParam(preset, t, d.key!, value);
  const r = dialRange(d, preset);
  const v = Math.min(r.max, Math.max(r.min, value));
  return d.kind === 'pulses' ? { ...t, pulseFactor: v } : { ...t, cavityScale: v };
}

export function dialBaseline(d: DialDef, preset: Preset): number {
  return d.kind === 'param' ? baselineValue(preset, d.key!) : 1;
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
