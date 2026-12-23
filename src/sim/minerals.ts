// The mineral table: what the simulation grows, as data. One row per mineral (a crystal or a deposited layer) with its solubility, rate law,
// habits (shape ids of crystalShape.ts), nucleation rules and source. The CPU turns the rows that are active in the current stage into a
// block of MINERAL_SLOTS slots in the per-step uniform (`mineralSlots`, `packSlots`); the kernels loop over those slots or index them by
// the mineral of a crystal's shape, so a new mineral is one row here plus a shape, not a new WGSL function.
// See docs/sim-model.md "Mineral table" and docs/geology-roadmap.md "Data contract".

import { cellsPerStep } from './calibration';
import { amorphousSilicaSolubilityPpm, arrheniusFactor, quartzSolubilityAtPressurePpm } from './chemistry';
import { OPAL_CT_REL_SOLUBILITY, opalDeposit, supplyOf } from './opal';
import { CrystalKind, MATERIALS, Material, MatFlag } from './layout';
import { materialConst } from './materials';
import type { ParamKey, ParamValues } from './params';
import type { Composition } from './timeline';
import type { Stage, StageMineral } from './presets/types';

/** Slots of the per-step mineral block. A stage may have at most this many active mineral groups (see `mineralSlots`). */
export const MINERAL_SLOTS = 4;
/** Slot `mineral` word of an empty slot. */
export const MIN_NONE = 255;

/** What drives growth: the silica in the fluid against the quartz (or another crystal's) solubility, against the amorphous silica solubility, or a stage track. */
export type Solute = 'silica-quartz' | 'silica-amorphous' | 'track';
export const SOLUTE_CODE: Record<Solute, number> = { 'silica-quartz': 0, 'silica-amorphous': 1, track: 2 };

/**
 * Growth rate law, in cells per step for a driving force of REF_DRIVE (silica) or of 1 (track).
 *  'silica'     the calibrated Rimstidt and Barnes rate (calibration.ts, `cellsPerStep`) with `scaleParam` and `eaParam`, times `factorParam`
 *  'arrhenius'  `scaleParam` (cm per 1000 yr at 25 degrees C) times the Arrhenius factor for `eaParam` (kJ/mol), per step, in cells
 */
export interface RateSpec {
  kind: 'silica' | 'arrhenius';
  eaParam: ParamKey;
  scaleParam: ParamKey;
  /** Optional multiplier parameter (quartz: the faceted rate relative to the fibrous one). */
  factorParam?: ParamKey;
  /**
   * Rate used instead when the stage entry does not set `wall`. Late calcite on quartz keeps growing at the silica rate times
   * `quartzRateFactor` (its original behaviour, kept so presets stay bit-identical); a 'wall' stage is a carbonate stage and uses `rate`.
   */
  unlessWall?: RateSpec;
  src: string;
}

/** Where a seed may sit: neighbour cells of the wall class ('wall'), of the mineral's own crystal material ('self') or of a named material. */
export type Substrate = 'wall' | 'self' | keyof typeof Material;

export interface NucleationChannel {
  substrate: Substrate[];
  /** Seeds only on bare wall: no crystal among the neighbours, and the seed normal is estimated from wall cells only. */
  bare?: boolean;
  /** Probability coefficient (parameter), per cell and cell of growth. */
  densityParam: ParamKey;
  /** Cone half angle (parameter, degrees) of the c-axis around the surface normal. */
  coneParam: ParamKey;
  /** Secondary channel only: S ratio above which it acts (parameter), and the late channel that acts at any S above 1 (parameter). */
  sqzParam?: ParamKey;
  lateParam?: ParamKey;
}

/** Colour models of the crystal shader (WGSL OPT_<MODEL>; the order is the model id uploaded to the renderer). */
export const OPTICS_MODELS = ['clear', 'amethyst', 'calcite', 'opaque-metal', 'earthy'] as const;
export type OpticsModel = (typeof OPTICS_MODELS)[number];

/**
 * Optics of a crystal mineral, rendered by the scene shader (docs/renderer.md, "Optics table"). The look knobs of quartz and calcite
 * (look.ts crystalMilk, calciteSigma, calciteIor, calciteMilk) override these defaults for the rows `quartz` and `calcite`.
 */
export interface Optics {
  /** Mean refractive index used for refraction (opaque-metal: unused by the metal branch). */
  ior: number;
  /** Extraordinary index of a birefringent mineral. Stored for later: the renderer refracts with the mean `ior` and skips the doubled image. */
  iorE?: number;
  /** Absorption per cm (rgb). 'amethyst' takes its colour from the crystal's iron and aluminium records and the look, so this is 0 there; 'calcite' varies it 0.7 to 1.3 per crystal. */
  sigma: [number, number, number];
  /** Diffuse scatter of flaws inside the body (milky), same scale as look.ts crystalMilk. */
  milk: number;
  model: OpticsModel;
  /** 'amethyst' model: factor the milk falls to where the absorption is strong (coloured zones are clearer). Default 1 (no bleaching). */
  bleachC?: number;
  /**
   * Heat dial (display only, `Renderer.setHeat`): the absorption `sigma` fades from full at `from` to nothing at `to` degrees C (smoothstep),
   * as colour centres are annealed (celestine, Bernstein1979: bleaches at about 200 degrees C). Absent: the mineral does not change with heat
   * here (quartz has its own model in heat.ts).
   */
  heatBleachC?: [from: number, to: number];
  /** 'opaque-metal' model: reflectance at normal incidence (rgb), the tint of the metal. Default (0.5, 0.5, 0.5). */
  f0?: [number, number, number];
  src: string;
}

export interface MineralDef {
  id: string;
  label: string;
  /** Key of Material. For a crystal this is the material of its habits; the shape table names the material of each shape. */
  material: keyof typeof Material;
  /** 'layer': deposited like the lining (no shape, no nucleation). 'crystal': faceted, nucleates and grows by shape. */
  growth: 'layer' | 'crystal';
  solute: Solute;
  /** Solubility in ppm SiO2 at temperature (degrees C) and fluid pressure (bar). Silica solutes only; a 'track' mineral has none. */
  solubility?: (tC: number, pBar: number) => number;
  /** Key of Composition.drives that drives a 'track' mineral (relative supersaturation). `calcite` is the stage's calcite track. */
  driveTrack?: string;
  rate: RateSpec;
  /** Shape ids (crystalShape.ts SHAPES) the mineral can grow as; a stage entry picks one by index (default 0). Crystals only. */
  habits: number[];
  nucleation?: {
    primary?: NucleationChannel;
    secondary?: NucleationChannel;
    /** Minimum distance between crystals of this mineral (parameter, cm). */
    spacingParam?: ParamKey;
    /** Growth rate dispersion (parameter, log-normal sigma) of the per-crystal rate factor. */
    dispersionParam?: ParamKey;
    /** When the stage entry sets `wall`, 'wall' is added to the primary substrate. */
    wallOption?: boolean;
  };
  /**
   * Layer minerals: this one is opal, laid down only while the supply makes a sol (opal.ts `opalDeposit`); otherwise the stage's plain layer
   * grows, or chalcedony. The value names the parameter behind the sol threshold S_crit.
   */
  solGateParam?: ParamKey;
  /** Optics (issue 47): renderer index, absorption, haze and colour model of a crystal mineral; null for layer minerals (the agate pipeline draws them). */
  optics: Optics | null;
  src: string;
}

const CELESTINE_RATE: RateSpec = {
  kind: 'arrhenius', eaParam: 'celestineEaKJ', scaleParam: 'celestineRateScale',
  src: 'TODO(no source: sim choice, params.ts celestineRateScale and celestineEaKJ; presets.md section 6 gives no growth rate)',
};
const PYRITE_RATE: RateSpec = {
  kind: 'arrhenius', eaParam: 'pyriteEaKJ', scaleParam: 'pyriteRateScale',
  src: 'TODO(no source: sim choice, params.ts pyriteRateScale and pyriteEaKJ)',
};
const DOLOMITE_RATE: RateSpec = {
  kind: 'arrhenius', eaParam: 'dolomiteEaKJ', scaleParam: 'dolomiteRateScale',
  src: 'TODO(no source: sim choice, params.ts dolomiteRateScale and dolomiteEaKJ)',
};
const SILICA_RATE: RateSpec = { kind: 'silica', eaParam: 'activationEnergyKJ', scaleParam: 'rateScale', src: 'Rimstidt1980, docs/sim-model.md' };
const QUARTZ_RATE: RateSpec = { ...SILICA_RATE, factorParam: 'quartzRateFactor', src: 'Rimstidt1980, Sunagawa1999, docs/sim-model.md' };
const CARBONATE_RATE: RateSpec = {
  kind: 'arrhenius', eaParam: 'calciteEaKJ', scaleParam: 'calciteRateScale', src: 'TODO(no source: docs/sim-model.md "Carbonate layer")',
};
const amorphous = (tC: number) => amorphousSilicaSolubilityPpm(tC);

/**
 * The built-in minerals. Order is the mineral index (WGSL MIN_<ID>): quartz 0 and calcite 1 never move. The order of the slots in the
 * block is the order here, which fixes the order of the nucleation probability sum (quartz channels, then calcite), so it matters for hashes.
 */
export const MINERALS: readonly MineralDef[] = [
  {
    id: 'quartz', label: 'Quartz', material: 'Quartz', growth: 'crystal', solute: 'silica-quartz',
    solubility: quartzSolubilityAtPressurePpm, rate: QUARTZ_RATE, habits: [CrystalKind.Quartz],
    nucleation: {
      primary: { substrate: ['wall'], bare: true, densityParam: 'nucleationDensity', coneParam: 'cAxisConeDeg' },
      secondary: { substrate: ['self'], densityParam: 'secondaryNucleation', coneParam: 'secondaryConeDeg', sqzParam: 'secondarySqz', lateParam: 'lateNucleation' },
      dispersionParam: 'growthDispersion',
    },
    optics: {
      ior: 1.546, sigma: [0, 0, 0], milk: 0.15, model: 'amethyst', bleachC: 0.33,
      src: 'quartz ordinary index at 550 nm (docs/research/rendering.md); milk and bleach: look estimates (look.ts crystalMilk)',
    },
    src: 'Rimstidt1997, Fournier and Potter 1982 (pressure ratio), Byrappa2001 (habit)',
  },
  {
    id: 'calcite', label: 'Calcite crystals', material: 'Calcite', growth: 'crystal', solute: 'track', driveTrack: 'calcite',
    rate: { ...CARBONATE_RATE, unlessWall: QUARTZ_RATE }, habits: [CrystalKind.Calcite, CrystalKind.CalciteScalenohedron],
    nucleation: {
      primary: { substrate: ['Quartz'], densityParam: 'calciteNucleation', coneParam: 'secondaryConeDeg' },
      spacingParam: 'calciteSpacingCm', wallOption: true,
    },
    optics: {
      ior: 1.6, iorE: 1.486, sigma: [0.03, 0.09, 0.28], milk: 0.1, model: 'calcite',
      src: 'n_o 1.658, n_e 1.486, mean (2 n_o + n_e) / 3 (docs/research/rendering.md); sigma and milk: look estimates (look.ts calcite knobs)',
    },
    src: 'Gilg2003 (late euhedral crystals, few), Hendry2006 (sparry calcite on the fringe), docs/sim-model.md "Carbonate layer"',
  },
  {
    id: 'calcite-fringe', label: 'Fibrous calcite fringe', material: 'FibrousCalcite', growth: 'layer', solute: 'track', driveTrack: 'calcite',
    rate: CARBONATE_RATE, habits: [], optics: null, src: 'Hendry2006, Pratt2001, docs/sim-model.md "Carbonate layer"',
  },
  {
    id: 'chalcedony', label: 'Chalcedony', material: 'Chalcedony', growth: 'layer', solute: 'silica-amorphous',
    solubility: amorphous, rate: SILICA_RATE, habits: [], optics: null, src: 'Williams1985b, Gunnarsson2000, Fournier and Rowe 1977',
  },
  {
    id: 'celadonite', label: 'Celadonite', material: 'Celadonite', growth: 'layer', solute: 'silica-amorphous',
    solubility: amorphous, rate: SILICA_RATE, habits: [], optics: null, src: 'Williams1985b, presets.md (the green skin of Parana)',
  },
  {
    // Laid down as opal-A; opal-CT is aged opal-A, or a direct deposit on Mg nuclei (issue 59, opal.ts)
    id: 'opal', label: 'Opal', material: 'OpalA', growth: 'layer', solute: 'silica-amorphous', solGateParam: 'nucleationBarrierKT',
    solubility: amorphous, rate: SILICA_RATE, habits: [], optics: null, src: 'Weres1980 (sol threshold), Kastner1977, docs/research/opal-banding-thresholds.md 4.1; Gunnarsson2000, Fournier and Rowe 1977 (solubility)',
  },
  {
    // Celestine SrSO4 (issue 48, presets.md section 6): driven by a stage track (relative supersaturation, 'celestine'), no transport of Sr or SO4.
    // Solubility is not used: the only value found is a 1983 database one (log K = -6.578 at 25 degrees C, dH = +0.228 kcal/mol, docs/research/pressure-temperature.md
    // section 4, flagged), so the preset sets the drive directly. Grows on bare wall (the thin lining), few and far apart.
    id: 'celestine', label: 'Celestine', material: 'Celestine', growth: 'crystal', solute: 'track', driveTrack: 'celestine',
    rate: CELESTINE_RATE, habits: [CrystalKind.Celestine],
    nucleation: {
      primary: { substrate: ['wall', 'Quartz'], densityParam: 'celestineNucleation', coneParam: 'cAxisConeDeg' },
      spacingParam: 'celestineSpacingCm',
    },
    optics: {
      // Handbook of Mineralogy: alpha 1.619-1.622, beta 1.622-1.624, gamma 1.630-1.632 (mean 1.625, gamma 1.631); biaxial, so iorE is gamma.
      // sigma, milk: look estimates for a pale sky blue (ref-14), red absorbed, blue passes; not measurements. The colour comes from SO3-, SO2-
      // and O- centres stabilised by K (Bernstein1979, abstract via snippets, not opened) and bleaches at about 200 degrees C: the range 150 to
      // 250 is a display choice around that single number.
      ior: 1.625, iorE: 1.631, sigma: [0.45, 0.12, 0.0], milk: 0.3, model: 'clear', heatBleachC: [150, 250],
      src: 'Handbook of Mineralogy celestine (opened) for the indices; Bernstein1979 (not opened) for the bleach; sigma and milk: look estimates (ref-14)',
    },
    src: 'Handbook of Mineralogy celestine (habit, cell), presets.md section 6 (Wilson2010 not opened), sim-model.md "Mineral table"; rate and nucleation are sim choices',
  },
  {
    // Pyrite FeS2 (presets.md section 5, Mahaffey2022: pyrite in the Keokuk geodes, goethite after pyrite): driven by a stage track (the
    // 'pyrite' drive, relative supersaturation; reducing stages only, the stage's redox track says so), no transport of Fe or S. Cubes and
    // pyritohedra, small, few: seeds on quartz and bare wall. Solubility is not used (no value opened).
    id: 'pyrite', label: 'Pyrite', material: 'Pyrite', growth: 'crystal', solute: 'track', driveTrack: 'pyrite',
    rate: PYRITE_RATE, habits: [CrystalKind.Pyrite, CrystalKind.PyritePyritohedron],
    nucleation: {
      primary: { substrate: ['Quartz', 'wall'], densityParam: 'pyriteNucleation', coneParam: 'secondaryConeDeg' },
      spacingParam: 'pyriteSpacingCm',
    },
    optics: {
      // Opaque metal. f0 from the measured reflectance of polished pyrite in air (Handbook of Mineralogy, opened 2026): R (460 nm) 45.5,
      // (550) about 54.2 (540: 53.8, 560: 54.6), (610) about 55.3 per cent for blue, green, red. The pale brass-yellow of a natural face
      // (Handbook "Color") is this spectrum, falling toward blue, seen without the tarnish; the polished section looks creamy white.
      ior: 1.5, sigma: [0, 0, 0], milk: 0, model: 'opaque-metal', f0: [0.553, 0.542, 0.455],
      src: 'Handbook of Mineralogy pyrite (opened), reflectance table R(lambda); the metal branch uses f0 only (ior unused)',
    },
    src: 'Handbook of Mineralogy pyrite (habit, cell), Mahaffey2022 and presets.md section 5 (pyrite in Keokuk geodes); rate and nucleation are sim choices',
  },
  {
    // Dolomite CaMg(CO3)2 (presets.md section 5: dolomite and calcite as late cements, ref-16 brown blocky crystals): track driven rhombohedra
    // (the Handbook habit {10-11} old setting = {10-14} in the hexagonal cell), seeded on quartz and wall, a thin crust.
    id: 'dolomite', label: 'Dolomite', material: 'Dolomite', growth: 'crystal', solute: 'track', driveTrack: 'dolomite',
    rate: DOLOMITE_RATE, habits: [CrystalKind.Dolomite],
    nucleation: {
      primary: { substrate: ['Quartz', 'wall'], densityParam: 'dolomiteNucleation', coneParam: 'secondaryConeDeg' },
      spacingParam: 'dolomiteSpacingCm',
    },
    optics: {
      // Handbook of Mineralogy: omega 1.679, epsilon 1.500; mean (2 omega + epsilon) / 3 = 1.619. Colour colourless, white, pale pink, yellow, brown
      // (Handbook): the faint pink-tan absorption and the milk are look estimates, not measurements.
      ior: 1.619, iorE: 1.5, sigma: [0.05, 0.11, 0.2], milk: 0.45, model: 'calcite',
      src: 'Handbook of Mineralogy dolomite (opened) for the indices; sigma and milk: look estimates (pale pink-tan, ref-16)',
    },
    src: 'Handbook of Mineralogy dolomite (habit, cell), presets.md section 5 (late cements, Mahaffey2022); rate and nucleation are sim choices',
  },
];

export const mineralIndex = (id: string, table: readonly MineralDef[] = MINERALS) => table.findIndex((m) => m.id === id);

/** Ids of the crystal minerals: the ones a shape (crystalShape.ts SHAPES) can name. */
export const crystalMineralIds = (table: readonly MineralDef[] = MINERALS) => table.filter((m) => m.growth === 'crystal').map((m) => m.id);

/** Mineral each stage phase switches on (the phases of presets/types.ts stay as they are; `Stage.minerals` adds to them). */
export const PHASE_MINERAL: Record<string, string> = {
  celadonite: 'celadonite', chalcedony: 'chalcedony', opal: 'opal', quartz: 'quartz', calcite: 'calcite', calciteFringe: 'calcite-fringe',
};

/** The minerals a stage has: those its phases imply (carrying the legacy calciteHabit and calciteSubstrate), then `Stage.minerals` merged by id. */
export function stageMinerals(stage: Stage): StageMineral[] {
  const out = new Map<string, StageMineral>();
  for (const ph of stage.phases) {
    const id = PHASE_MINERAL[ph];
    if (!id) continue;
    out.set(id, id === 'calcite' ? { id, habit: stage.calciteHabit === 'scalenohedron' ? 1 : 0, wall: stage.calciteSubstrate === 'wall' } : { id });
  }
  for (const e of stage.minerals ?? []) out.set(e.id, { ...out.get(e.id), ...e });
  return [...out.values()];
}

interface Group { def: MineralDef; index: number; entry: StageMineral; members: { def: MineralDef; entry: StageMineral }[] }

const isSilicaLayer = (d: MineralDef) => d.growth === 'layer' && d.solute === 'silica-amorphous';

/** The entries of a stage grouped into slots in table order: silica layers of one stage share a slot (one solute, one deposit rate), every other mineral has its own. */
function groups(entries: StageMineral[], table: readonly MineralDef[]): Group[] {
  const items = entries
    .map((entry) => ({ entry, index: mineralIndex(entry.id, table) }))
    .filter((x) => x.index >= 0)
    .sort((a, b) => a.index - b.index)
    .map((x) => ({ ...x, def: table[x.index] }));
  const out: Group[] = [];
  for (const it of items) {
    const g = isSilicaLayer(it.def) ? out.find((o) => isSilicaLayer(o.def)) : undefined;
    if (g) g.members.push(it);
    else out.push({ def: it.def, index: it.index, entry: it.entry, members: [it] });
  }
  return out;
}

/** Problems of a mineral table. Empty when sound. */
export function validateMinerals(table: readonly MineralDef[]): string[] {
  const bad: string[] = [];
  table.forEach((m, i) => {
    if (table.findIndex((x) => x.id === m.id) !== i) bad.push(`${m.id}: duplicate id`);
    if (!(m.material in Material)) bad.push(`${m.id}: unknown material ${m.material}`);
    if (!m.src) bad.push(`${m.id}: no source`);
    if (m.solute !== 'track' && !m.solubility) bad.push(`${m.id}: a ${m.solute} mineral needs a solubility`);
    if (m.solute === 'track' && !m.driveTrack) bad.push(`${m.id}: a track mineral needs a driveTrack`);
    if (m.growth === 'crystal' && m.habits.length === 0) bad.push(`${m.id}: a crystal needs at least one habit`);
    if (m.growth === 'layer' && m.nucleation) bad.push(`${m.id}: a layer does not nucleate`);
  });
  return bad;
}

/** Problems of the stages of a preset against a mineral table (unknown ids, habits out of range, too many slots). Empty when sound. */
export function validateStageMinerals(stages: readonly Stage[], table: readonly MineralDef[] = MINERALS): string[] {
  const bad: string[] = [];
  for (const s of stages) {
    const entries = stageMinerals(s);
    let known = true;
    for (const e of entries) {
      const def = table.find((m) => m.id === e.id);
      if (!def) { bad.push(`${s.name}: unknown mineral "${e.id}"`); known = false; continue; }
      // a track mineral reads Composition.drives[driveTrack]; only the calcite track has a legacy source (the stage's calcite track), every other needs its own drive
      if (def.solute === 'track' && def.driveTrack !== 'calcite' && !e.drive) bad.push(`${s.name}: ${e.id} is a track mineral and needs a drive track (it never grows without one)`);
      if (def.growth === 'crystal' && e.habit !== undefined && !(e.habit >= 0 && e.habit < def.habits.length)) bad.push(`${s.name}: ${e.id} habit ${e.habit} outside its ${def.habits.length} habits`);
    }
    if (known && groups(entries, table).length > MINERAL_SLOTS) bad.push(`${s.name}: more than ${MINERAL_SLOTS} active minerals (silica layers share one slot)`);
  }
  return bad;
}

/** One slot of the block, as written to the uniform (WGSL struct MSlot, same field order). */
export interface MineralSlot {
  /** Mineral index in the table, MIN_NONE for an empty slot. */
  mineral: number;
  /** Solubility, ppm (0 for a track mineral). */
  ceq: number;
  /** Growth in cells per step: for a driving force of REF_DRIVE (silica) or of 1 (track). */
  vel: number;
  /** Track drive (relative supersaturation); 0 for silica minerals. */
  drive: number;
  /** Primary nucleation coefficient; secondary, its S ratio threshold and the late channel. */
  nucP: number; nucS: number; sqzS: number; nucL: number;
  /** Cosine of the cone half angle of the primary and the secondary channel. */
  coneP: number; coneS: number;
  /** Substrate masks (bit m set: a neighbour of material m counts) of the primary and the secondary channel. */
  subP: number; subS: number;
  /** Spacing in cells. */
  spacing: number;
  /** Crystals: shape id of new crystals. Silica layers: the material of this step. */
  form: number;
  /** Growth dispersion sigma. */
  disp: number;
  /** Unused: keeps the slot a multiple of 16 bytes (array stride in a uniform). */
  pad: number;
}

/** Word types of MineralSlot in struct order (the WGSL struct and the packing are both generated from this list). */
export const SLOT_FIELDS: [keyof MineralSlot, 'u32' | 'f32'][] = [
  ['mineral', 'u32'], ['ceq', 'f32'], ['vel', 'f32'], ['drive', 'f32'],
  ['nucP', 'f32'], ['nucS', 'f32'], ['sqzS', 'f32'], ['nucL', 'f32'],
  ['coneP', 'f32'], ['coneS', 'f32'], ['subP', 'u32'], ['subS', 'u32'],
  ['spacing', 'u32'], ['form', 'u32'], ['disp', 'f32'], ['pad', 'u32'],
];
export const SLOT_BYTES = SLOT_FIELDS.length * 4;

const EMPTY_SLOT: MineralSlot = {
  mineral: MIN_NONE, ceq: 0, vel: 0, drive: 0, nucP: 0, nucS: 0, sqzS: 0, nucL: 0, coneP: 1, coneS: 1, subP: 0, subS: 0, spacing: 0, form: 0, disp: 0, pad: 0,
};

/** Mask over material ids (bit m) of the materials with a class flag, as the WGSL MASK_* constants. */
const flagMask = (flag: number) => MATERIALS.reduce((a, m) => ((m.flags & flag) !== 0 ? (a | (1 << m.id)) >>> 0 : a), 0);

function substrateMask(subs: Substrate[], ownMaterial: number): number {
  let mask = 0;
  for (const s of subs) {
    if (s === 'wall') mask |= flagMask(MatFlag.WALL);
    else if (s === 'self') mask |= 1 << ownMaterial;
    else mask |= 1 << Material[s];
  }
  return mask >>> 0;
}

/** What `mineralSlots` needs from the step. */
export interface SlotContext {
  table: readonly MineralDef[];
  stage: Stage;
  comp: Composition;
  params: ParamValues;
  cellCm: number;
  /** Simulated years per step. */
  dt: number;
}

/** Growth velocity in cells per step of a rate law (see RateSpec). The arithmetic is the one the uniforms had before the table (bit for bit). */
export function rateCells(rate: RateSpec, p: ParamValues, tempC: number, cellCm: number, dt: number, wall: boolean): number {
  if (rate.unlessWall && !wall) return rateCells(rate.unlessWall, p, tempC, cellCm, dt, wall);
  if (rate.kind === 'arrhenius') return (p[rate.scaleParam] * arrheniusFactor(tempC, p[rate.eaParam]) * (dt / 1000)) / cellCm;
  const v = cellsPerStep({ rateScale: p[rate.scaleParam], activationEnergyKJ: p[rate.eaParam], yearsPerStep: p.yearsPerStep }, tempC, cellCm);
  return rate.factorParam ? v * p[rate.factorParam] : v;
}

const cone = (deg: number) => Math.cos((deg * Math.PI) / 180);

/** The active slots of the current step, in table order (at most MINERAL_SLOTS; throws when a stage has more). */
export function mineralSlots(ctx: SlotContext): MineralSlot[] {
  const { table, comp, params: p } = ctx;
  const gs = groups(stageMinerals(ctx.stage), table);
  if (gs.length > MINERAL_SLOTS) throw new Error(`${ctx.stage.name}: ${gs.length} active minerals, at most ${MINERAL_SLOTS}`);
  return gs.map((g) => {
    const { def, entry } = g;
    const wall = entry.wall === true;
    const slot: MineralSlot = { ...EMPTY_SLOT, mineral: g.index };
    slot.ceq = def.solubility ? def.solubility(comp.tempC, comp.pressureBar) : 0;
    slot.vel = rateCells(def.rate, p, comp.tempC, ctx.cellCm, ctx.dt, wall);
    if (def.solute === 'track') slot.drive = comp.drives[def.driveTrack ?? ''] ?? 0;
    if (def.growth === 'layer') {
      if (def.solute === 'silica-amorphous') {
        // one material per step: opal while the supply makes a sol, else the first plain layer, else chalcedony (opal.ts)
        const plain = g.members.find((m) => !m.def.solGateParam)?.def.material ?? 'Chalcedony';
        const opal = g.members.some((m) => m.def.solGateParam) ? opalDeposit(supplyOf(comp), ctx.stage.mgNuclei === true) : null;
        slot.form = Material[opal === 'opal-a' ? 'OpalA' : opal === 'opal-ct' ? 'OpalCT' : plain];
        if (opal === 'opal-ct') slot.ceq *= OPAL_CT_REL_SOLUBILITY;
      }
      return slot;
    }
    slot.form = def.habits[Math.min(entry.habit ?? 0, def.habits.length - 1)];
    const own = Material[def.material];
    const nuc = def.nucleation;
    if (nuc?.primary) {
      const c = nuc.primary;
      slot.nucP = p[c.densityParam];
      slot.coneP = cone(p[c.coneParam]);
      slot.subP = substrateMask(nuc.wallOption && wall ? [...c.substrate, 'wall'] : c.substrate, own);
    }
    if (nuc?.secondary) {
      const c = nuc.secondary;
      slot.nucS = p[c.densityParam];
      slot.sqzS = c.sqzParam ? p[c.sqzParam] : 0;
      slot.nucL = c.lateParam ? p[c.lateParam] : 0;
      slot.coneS = cone(p[c.coneParam]);
      slot.subS = substrateMask(c.substrate, own);
    }
    if (nuc?.spacingParam) slot.spacing = Math.max(0, Math.round(p[nuc.spacingParam] / ctx.cellCm));
    if (nuc?.dispersionParam) slot.disp = p[nuc.dispersionParam];
    return slot;
  });
}

/** Writes the block (MINERAL_SLOTS slots, empty ones padded) into `dv` at byte `offset`. */
export function packSlots(dv: DataView, offset: number, slots: MineralSlot[]): void {
  for (let s = 0; s < MINERAL_SLOTS; s++) {
    const slot = slots[s] ?? EMPTY_SLOT;
    SLOT_FIELDS.forEach(([name, type], i) => {
      const at = offset + s * SLOT_BYTES + i * 4;
      if (type === 'u32') dv.setUint32(at, slot[name] >>> 0, true);
      else dv.setFloat32(at, slot[name], true);
    });
  }
}

/** WGSL of the slot struct (`MSlot`) and its constants. The uniform U has a field `mn: array<MSlot, MN_SLOTS>` (simulation.ts). */
export function slotStructWgsl(): string {
  return `struct MSlot {\n${SLOT_FIELDS.map(([n, t]) => `  ${n}: ${t},`).join('\n')}\n};\nconst MN_SLOTS: u32 = ${MINERAL_SLOTS}u;\nconst MN_CHANNELS: u32 = ${2 * MINERAL_SLOTS}u;\nconst MIN_NONE: u32 = ${MIN_NONE}u;\n`;
}

const arr = (type: string, items: (string | number)[], suffix = '') => `array<${type}, ${items.length}>(${items.map((x) => `${x}${suffix}`).join(', ')})`;

/**
 * WGSL of the static side of the table (what does not change per step): solute kind, layer flag, material and bare-seeding flag per
 * mineral index, and `slotOf`. Needs materialWgsl() before it and the uniform `u` with `mn`.
 */
export function mineralWgsl(table: readonly MineralDef[] = MINERALS): string {
  return /* wgsl */ `// mineral table (generated from minerals.ts MINERALS)
const SOL_QUARTZ: u32 = ${SOLUTE_CODE['silica-quartz']}u;
const SOL_AMORPHOUS: u32 = ${SOLUTE_CODE['silica-amorphous']}u;
const SOL_TRACK: u32 = ${SOLUTE_CODE.track}u;
const MINERAL_N: u32 = ${table.length}u;
const MINERAL_SOLUTE = ${arr('u32', table.map((m) => SOLUTE_CODE[m.solute]), 'u')};
const MINERAL_LAYER = ${arr('u32', table.map((m) => (m.growth === 'layer' ? 1 : 0)), 'u')};
const MINERAL_MATERIAL = ${arr('u32', table.map((m) => materialConst(m.material)))};
const MINERAL_BARE = ${arr('u32', table.map((m) => (m.nucleation?.primary?.bare ? 1 : 0)), 'u')};

// slot of the active block that holds mineral index m, MN_SLOTS when the stage does not have it
fn slotOf(m: u32) -> u32 {
  for (var s = 0u; s < MN_SLOTS; s++) { if (u.mn[s].mineral == m) { return s; } }
  return MN_SLOTS;
}
`;
}
