// Free grow (issue 71, the forward route of issue 66): a geode built from conditions the user picks, without a locality. A FreeSpec is
// a short list of open stage dials; freePreset turns it into an ordinary Preset, so the simulation, the workshop and the dials treat it
// like any other. It is not registered in PRESETS: sim-check and the preset hashes never see it.
//
// Every dial has a range and the reason for that range, the way PARAMS does in src/sim/params.ts. The ranges lie inside the bounds that
// validatePreset and FLUID_INPUTS enforce (temperature, silica, pigment and the fluid use those bounds; cavity, wall, duration, pulses
// and the calcite drive are sim choices that span the presets), so any value the editor can produce gives a valid preset. Inside those ranges nothing
// claims the result exists in nature: a free geode is labelled as having no known natural analogue.

import { FLUID_INPUTS, type FluidChemistry, type FluidKey } from '../fluid';
import { TIMELINE_SAMPLES } from '../layout';
import { flat, ramp, stage, type PhaseName, type Preset, type Stage } from './types';

export const FREE_ID = 'free';
/** Source key on every track a free stage sets: the value is the user's, not from research. */
export const FREE_SRC = 'free grow (user)';
export const MAX_FREE_STAGES = 6;

export type FreeMineral = 'chalcedony' | 'opal' | 'quartz' | 'calcite';

export const FREE_MINERALS: { id: FreeMineral; label: string; phase: PhaseName }[] = [
  { id: 'chalcedony', label: 'Chalcedony bands', phase: 'chalcedony' },
  { id: 'opal', label: 'Opal', phase: 'opal' },
  { id: 'quartz', label: 'Quartz crystals', phase: 'quartz' },
  { id: 'calcite', label: 'Calcite crystals', phase: 'calcite' },
];

export type FreeShape = 'round' | 'lens';

export interface FreeStage {
  mineral: FreeMineral;
  durationKyr: number;
  tempFromC: number;
  tempToC: number;
  silicaFromPpm: number;
  silicaToPpm: number;
  /** Fluid pulses over the stage, 0 for a steady supply. Each pulse lays down one band. */
  pulses: number;
  /** Iron for the colour of crystals and bands (the fePpm track, not the dissolved Fe3+ of the fluid block). */
  fePpm: number;
  /** Fe-oxide pigment of the bands, 0..1. */
  pigment: number;
  /** Calcite driving force; used by calcite stages only. */
  calciteDrive: number;
  /** pH and cations (FLUID_INPUTS keys), flat over the stage. */
  fluid: Record<FluidKey, number>;
}

export interface FreeSpec {
  shape: FreeShape;
  cavityRadiusCm: number;
  wallCm: number;
  stages: FreeStage[];
}

export type FreeStageKey = Exclude<keyof FreeStage, 'mineral' | 'fluid'>;
export type FreeGeodeKey = 'cavityRadiusCm' | 'wallCm';

export interface FreeFieldDef<K extends string> {
  key: K;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Why the range is what it is. */
  source: string;
}

export const FREE_STAGE_FIELDS: readonly FreeFieldDef<FreeStageKey>[] = [
  { key: 'durationKyr', label: 'Duration', unit: 'kyr', min: 10, max: 2000, step: 10, source: 'durations are relative (presets.md); at the default 1000 yr per step a 2 Myr stage is 2000 steps, so six of them take a few minutes of GPU time' },
  { key: 'tempFromC', label: 'Temperature at the start', unit: '°C', min: 5, max: 230, step: 1, source: 'Gotze2020 (agate and geode fluids up to about 230 °C, the bound validatePreset checks)' },
  { key: 'tempToC', label: 'Temperature at the end', unit: '°C', min: 5, max: 230, step: 1, source: 'as the start temperature' },
  { key: 'silicaFromPpm', label: 'Silica at the start', unit: 'ppm', min: 10, max: 1000, step: 5, source: 'validatePreset bound (0 to 1000 ppm); Gunnarsson2000 and Rimstidt1997 for the solubilities the stage is compared with' },
  { key: 'silicaToPpm', label: 'Silica at the end', unit: 'ppm', min: 10, max: 1000, step: 5, source: 'as the start silica' },
  { key: 'pulses', label: 'Fluid pulses', unit: 'pulses', min: 0, max: 60, step: 1, source: 'sim choice: the presets lay 4 to 60 pulse bands per stage; capped so a pulse lasts at least MIN_PULSE_STEPS steps and timeline samples (maxPulses)' },
  { key: 'fePpm', label: 'Iron (colour)', unit: 'ppm', min: 0, max: 100, step: 1, source: 'the presets use 0 to 90 ppm (RPC2013, Hendry2006)' },
  { key: 'pigment', label: 'Fe-oxide pigment', unit: '0..1', min: 0, max: 1, step: 0.05, source: 'validatePreset bound' },
  { key: 'calciteDrive', label: 'Calcite drive (calcite stages)', unit: 'S - 1', min: 0.05, max: 1.5, step: 0.05, source: 'the presets use 0.5 to 0.7 (Hendry2006, DumanskaSlowik2013, sim choice drives)' },
];

export const FREE_GEODE_FIELDS: readonly FreeFieldDef<FreeGeodeKey>[] = [
  { key: 'cavityRadiusCm', label: 'Cavity radius', unit: 'cm', min: 2, max: 7, step: 0.1, source: 'the presets have cavities of 3.4 to 7.1 cm radius' },
  { key: 'wallCm', label: 'Host rock wall', unit: 'cm', min: 0.3, max: 3, step: 0.1, source: 'sim choice: the presets keep 0.6 to 1.4 cm of host outside the cavity' },
];

const fluidDefaults = (): Record<FluidKey, number> => Object.fromEntries(FLUID_INPUTS.map((d) => [d.key, d.default])) as Record<FluidKey, number>;

/**
 * One new stage: plain values that grow a visible layer at the schema-default parameters. The quartz stage is short (150 kyr): at the
 * default nucleation settings a longer one fills the cavity (400 kyr left 8 % open in a sim-check run, 150 kyr leaves about 40 %).
 */
export function defaultFreeStage(mineral: FreeMineral = 'quartz'): FreeStage {
  const base = { pulses: 0, fePpm: 0, pigment: 0, calciteDrive: 0.5, fluid: fluidDefaults() };
  switch (mineral) {
    case 'chalcedony': return { ...base, mineral, durationKyr: 150, tempFromC: 40, tempToC: 40, silicaFromPpm: 260, silicaToPpm: 260 };
    case 'opal': return { ...base, mineral, durationKyr: 60, tempFromC: 40, tempToC: 40, silicaFromPpm: 400, silicaToPpm: 400 };
    case 'quartz': return { ...base, mineral, durationKyr: 150, tempFromC: 70, tempToC: 45, silicaFromPpm: 60, silicaToPpm: 45, fePpm: 3 };
    case 'calcite': return { ...base, mineral, durationKyr: 100, tempFromC: 40, tempToC: 30, silicaFromPpm: 20, silicaToPpm: 20, calciteDrive: 0.6 };
  }
}

/** The neutral template a free geode starts from: a chalcedony skin, then a quartz lining, in a round cavity. */
export function defaultFreeSpec(): FreeSpec {
  return { shape: 'round', cavityRadiusCm: 5, wallCm: 0.8, stages: [defaultFreeStage('chalcedony'), defaultFreeStage('quartz')] };
}

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

function snapField<K extends string>(d: FreeFieldDef<K>, v: number): number {
  const c = clamp(v, d.min, d.max);
  return d.step >= 1 ? Math.round(c) : c;
}

/** Steps of the default 1000 yr, and columns of the 4096-sample timeline texture, one pulse period spans at least. */
export const MIN_PULSE_STEPS = 4;
const DEFAULT_YEARS_PER_STEP = 1000;

/**
 * Most pulses a stage of `durationKyr` can hold in a run of `totalKyr`. A shorter period aliases: the simulation reads the supply once
 * per step and the renderer once per timeline column, so pulses faster than a few of either would land as noise, not bands.
 */
export function maxPulses(durationKyr: number, totalKyr: number): number {
  const minPeriodYears = MIN_PULSE_STEPS * Math.max(DEFAULT_YEARS_PER_STEP, (totalKyr * 1000) / TIMELINE_SAMPLES);
  return Math.floor((durationKyr * 1000) / minPeriodYears);
}

/** A copy with every value moved inside its range, the pulses inside maxPulses, and the stage count inside 1..MAX_FREE_STAGES. */
export function snapFreeSpec(spec: FreeSpec): FreeSpec {
  const geo = Object.fromEntries(FREE_GEODE_FIELDS.map((d) => [d.key, snapField(d, spec[d.key])])) as Record<FreeGeodeKey, number>;
  const stages = (spec.stages.length ? spec.stages : [defaultFreeStage()]).slice(0, MAX_FREE_STAGES).map((s) => {
    const out = { ...s, fluid: { ...fluidDefaults() } } as FreeStage;
    if (!FREE_MINERALS.some((m) => m.id === s.mineral)) out.mineral = 'quartz';
    for (const d of FREE_STAGE_FIELDS) out[d.key] = snapField(d, s[d.key]);
    for (const d of FLUID_INPUTS) out.fluid[d.key] = clamp(s.fluid?.[d.key] ?? d.default, d.min, d.max);
    return out;
  });
  const totalKyr = stages.reduce((a, s) => a + s.durationKyr, 0);
  for (const s of stages) s.pulses = Math.min(s.pulses, maxPulses(s.durationKyr, totalKyr));
  return { shape: spec.shape === 'lens' ? 'lens' : 'round', ...geo, stages };
}

const LENS_THICKNESS = 0.65;

/** Box edge and radii of the nodule and cavity for a spec. */
function freeCavity(spec: FreeSpec): Preset['cavity'] {
  const r = spec.cavityRadiusCm, w = spec.wallCm;
  const cav: [number, number, number] = spec.shape === 'lens' ? [r, r * LENS_THICKNESS, r] : [r, r * 0.94, r];
  const nod = cav.map((c) => c + w) as [number, number, number];
  // the box leaves room around the nodule (the presets keep 12 to 30 percent), rounded to half a centimetre
  const boxCm = Math.ceil(nod[0] * 2 * 1.15 * 2) / 2;
  return {
    boxCm,
    nodule: { radiiCm: nod, bumpAmp: 0.05, bumpFreq: 2.5 },
    cavity: { shape: spec.shape === 'lens' ? 'lens' : 'ellipsoid', radiiCm: cav, floorLevel: -1, noiseAmp: 0.04, noiseFreq: 3 },
  };
}

function freeStage(s: FreeStage, i: number): Stage {
  const m = FREE_MINERALS.find((x) => x.id === s.mineral)!;
  const years = s.durationKyr * 1000;
  const fluid: FluidChemistry = { pH: flat(s.fluid.pH, FREE_SRC) };
  for (const d of FLUID_INPUTS) if (d.key !== 'pH') fluid[d.key] = flat(s.fluid[d.key], FREE_SRC);
  return stage({
    name: `${i + 1}: ${m.label.toLowerCase()}`,
    durationYears: years,
    durationSrc: FREE_SRC,
    phases: [m.phase],
    temperatureC: ramp(s.tempFromC, s.tempToC, FREE_SRC),
    silicaPpm: ramp(s.silicaFromPpm, s.silicaToPpm, FREE_SRC),
    fePpm: flat(s.fePpm, FREE_SRC),
    alPpm: flat(s.mineral === 'quartz' ? 20 : 0, 'Rezaee (the quartz-geode lining value)'),
    redox: flat(0.6, 'sim choice (as quartz-geode)'),
    pigment: flat(s.pigment, FREE_SRC),
    calcite: flat(s.mineral === 'calcite' ? s.calciteDrive : 0, FREE_SRC),
    fluid,
    ...(s.pulses > 0
      ? { pulse: { periodYears: years / s.pulses, duty: 0.6, low: 0.5, edge: 0.15, jitter: 0.4, ampJitter: 0.3, pigmentOnPulse: true, src: `${FREE_SRC}; pulse shape as the enhydro agate (Golobradovo2026, sim choice)` } }
      : {}),
  });
}

/** The Preset of a free spec. Values outside their range are snapped first, so the result always passes validatePreset. */
export function freePreset(spec: FreeSpec): Preset {
  const s = snapFreeSpec(spec);
  return {
    id: FREE_ID,
    label: 'Free geode',
    description: 'Grown from conditions you set, not from a locality. No known natural analogue is claimed.',
    provisional: true,
    end: 'auto',
    cavity: freeCavity(s),
    stages: s.stages.map(freeStage),
  };
}
