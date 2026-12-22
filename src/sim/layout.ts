// The data contract between simulation and renderer. Both sides import from here; change it in one place.
// See docs/design.md, "State".

export const Material = {
  Fluid: 0,
  Host: 1,
  Celadonite: 2,
  Chalcedony: 3,
  OpalCT: 4,
  Quartz: 5,
  Calcite: 6,
  Gas: 7,
  Outside: 8,
  FibrousCalcite: 9,
  /** Reserved by the roadmap (docs/geology-roadmap.md, Data contract) so that Celestine keeps id 11; no behaviour yet. */
  Siderite: 10,
  Celestine: 11,
  /** Reserved by the roadmap so that Dolomite and Pyrite keep ids 13 and 14; no behaviour yet. */
  Barite: 12,
  Dolomite: 13,
  Pyrite: 14,
  /** Amorphous opal as laid down from a sol (issue 59); ages to OpalCT. */
  OpalA: 15,
} as const;
export type MaterialId = (typeof Material)[keyof typeof Material];

/**
 * Material class flags. A material's behaviour in the sim and the renderer is decided by these bits (table MATERIALS below,
 * generated into WGSL by materials.ts), not by id ranges. A new material is one row in MATERIALS.
 *  SOLID    not fluid, gas or outside: blocks fluid, counts as solid in the distance field and in the lining thickness
 *  WALL     porous substrate: fluid is supplied through it and crystals may nucleate on it (host and the layer materials)
 *  CRYSTAL  faceted crystal material: cells carry a crystal id, supply grows with the druse permeability
 *  LAYER    deposited layer (lining, banded or not): counts in the rim thickness
 *  VOID     open space the fluid or a gas occupies (a crystal surface touching it is exposed)
 *  WATER    void filled with water (rendered as water in the cavity)
 *  OUTSIDE  beyond the nodule: not part of the geode at all
 *  BANDED   the colour of the layer is read from the timeline by its born time (agate banding)
 */
export const MatFlag = { SOLID: 1, WALL: 2, CRYSTAL: 4, LAYER: 8, VOID: 16, WATER: 32, OUTSIDE: 64, BANDED: 128 } as const;

/** The table has one 32 bit flag word per material in WGSL and one histogram slot per material (STAT.MAT_WORDS): 32 at most. */
export const MAX_MATERIALS = 32;

export interface MaterialDef {
  id: number;
  /** Key of Material. */
  name: keyof typeof Material;
  /** Coarse class, for readers and the check overlay. */
  cls: 'void' | 'rock' | 'layer' | 'crystal' | 'outside' | 'reserved';
  flags: number;
}
const { SOLID, WALL, CRYSTAL, LAYER, VOID, WATER, OUTSIDE, BANDED } = MatFlag;
/** Ids 0 to 8 never change (exports, test volumes and hashes depend on them); rows are indexed by id. Append new materials from 9. */
export const MATERIALS: readonly MaterialDef[] = [
  { id: Material.Fluid, name: 'Fluid', cls: 'void', flags: VOID | WATER },
  { id: Material.Host, name: 'Host', cls: 'rock', flags: SOLID | WALL },
  { id: Material.Celadonite, name: 'Celadonite', cls: 'layer', flags: SOLID | WALL | LAYER },
  { id: Material.Chalcedony, name: 'Chalcedony', cls: 'layer', flags: SOLID | WALL | LAYER | BANDED },
  { id: Material.OpalCT, name: 'OpalCT', cls: 'layer', flags: SOLID | WALL | LAYER | BANDED },
  { id: Material.Quartz, name: 'Quartz', cls: 'crystal', flags: SOLID | CRYSTAL },
  { id: Material.Calcite, name: 'Calcite', cls: 'crystal', flags: SOLID | CRYSTAL },
  { id: Material.Gas, name: 'Gas', cls: 'void', flags: VOID },
  { id: Material.Outside, name: 'Outside', cls: 'outside', flags: OUTSIDE },
  // Brown fibrous calcite fringe (septarian, docs/sim-model.md "Carbonate layer"). A layer like chalcedony and a wall (fluid is supplied
  // through it, crystals may nucleate on it), but not BANDED: it has one colour of its own, not the agate colours read from the timeline.
  { id: Material.FibrousCalcite, name: 'FibrousCalcite', cls: 'layer', flags: SOLID | WALL | LAYER },
  // Id 10 is kept for Siderite (roadmap) so that rows stay indexed by id and Celestine is 11. No flags: a cell of this material would
  // behave as nothing at all, so no mineral may deposit it until its own issue gives it a class.
  { id: Material.Siderite, name: 'Siderite', cls: 'reserved', flags: 0 },
  // Celestine (SrSO4, issue 48): a faceted crystal material like quartz and calcite.
  { id: Material.Celestine, name: 'Celestine', cls: 'crystal', flags: SOLID | CRYSTAL },
  // Id 12 is kept for Barite (roadmap), like Siderite: no flags, no mineral may deposit it yet.
  { id: Material.Barite, name: 'Barite', cls: 'reserved', flags: 0 },
  // Dolomite (rhombohedral carbonate crust) and pyrite (opaque metal cubes): faceted crystal materials like celestine.
  { id: Material.Dolomite, name: 'Dolomite', cls: 'crystal', flags: SOLID | CRYSTAL },
  { id: Material.Pyrite, name: 'Pyrite', cls: 'crystal', flags: SOLID | CRYSTAL },
  // Opal-A (issue 59, opal.ts): the same class as opal-CT, which it becomes with time at temperature.
  { id: Material.OpalA, name: 'OpalA', cls: 'layer', flags: SOLID | WALL | LAYER | BANDED },
];
/** Flag word of a material id (0 for an id outside the table). */
export const matFlags = (m: number) => MATERIALS[m]?.flags ?? 0;
export const isSolidMat = (m: number) => (matFlags(m) & SOLID) !== 0;
export const isWallMat = (m: number) => (matFlags(m) & WALL) !== 0;
export const isCrystalMat = (m: number) => (matFlags(m) & CRYSTAL) !== 0;
export const isLayerMat = (m: number) => (matFlags(m) & LAYER) !== 0;
export const isVoidMat = (m: number) => (matFlags(m) & VOID) !== 0;
export const isWaterMat = (m: number) => (matFlags(m) & WATER) !== 0;
export const isOutsideMat = (m: number) => (matFlags(m) & OUTSIDE) !== 0;
export const isBandedMat = (m: number) => (matFlags(m) & BANDED) !== 0;
/** Host rock: solid that is neither a layer nor a crystal (the nodule wall the cavity is cut into). */
export const isRockMat = (m: number) => isSolidMat(m) && !isLayerMat(m) && !isCrystalMat(m);

/** cell buffer: u32 per cell, bits 0-7 material, bits 8-31 crystal id (0 = none). */
export const CELL_MATERIAL_MASK = 0xff;
export const CELL_CRYSTAL_SHIFT = 8;
export const packCell = (material: number, crystalId = 0) => ((crystalId << CELL_CRYSTAL_SHIFT) | (material & CELL_MATERIAL_MASK)) >>> 0;
export const cellMaterial = (cell: number) => cell & CELL_MATERIAL_MASK;
export const cellCrystal = (cell: number) => cell >>> CELL_CRYSTAL_SHIFT;

/**
 * Crystal kind (crystals word 3), also the shape id of crystalShape.ts. Quartz: prism plus rhombohedra. Calcite 1: cleavage
 * rhombohedron e{10-14}. Calcite 2: scalenohedron v{21-34} (dog-tooth). Ids 0 to 2 never change (old exports). What a shape is (mineral,
 * material, faces, growth ratios) is the shape table SHAPES of crystalShape.ts, not a range of ids: nothing may test `kind >= 1`.
 */
export const CrystalKind = { Quartz: 0, Calcite: 1, CalciteScalenohedron: 2, Celestine: 3, Pyrite: 4, PyritePyritohedron: 5, Dolomite: 6 } as const;

/**
 * crystals buffer: array of Crystal, 16 f32/u32 words (64 bytes) each, index 0 unused.
 *  0..2  seed position in cell units (vec3f)      3  kind (u32 bitcast)
 *  4..7  orientation quaternion (x, y, z, w), c-axis = rotate(+Z)
 *  8     size of prism family (m) in cells        9  size of termination family (r) in cells
 *  10    size of termination family (z)           11 birth time (years)
 *  12    chemistry packed u32: Fe, Al, Mn, dose (8 bit each, 0..255 scaled)
 *  13    alive (u32 0/1)                          14 iron record (u32, see CRYSTAL_FE_* below)
 *  15    frontier cell count (sim internal)
 */
export const CRYSTAL_WORDS = 16;
export const CRYSTAL_BYTES = CRYSTAL_WORDS * 4;
export const MAX_CRYSTALS = 65536;

/**
 * timeline texture: TIMELINE_SAMPLES x TIMELINE_ROWS rgba32float, rows:
 *  row 0: T (°C), silica in fluid (ppm), Fe (ppm), Mn (ppm)
 *  row 1: Al (ppm), redox (0 reducing .. 1 oxidizing), Fe-oxide pigment (0..1), stage index
 *  row 2: fluid pressure (bar), burial depth (m), steam fraction (0 when the stage does not boil), carbonate (calcite) drive
 *         (added in issue 43; the renderer reads rows 0 and 1 only, exports made before it have 2 rows)
 * Column i covers simulated time i / TIMELINE_SAMPLES * totalYears.
 */
export const TIMELINE_SAMPLES = 4096;
export const TIMELINE_ROWS = 3;
/** Rows of exports and test volumes made before row 2 existed. */
export const TIMELINE_ROWS_V1 = 2;

/** Grid geometry shared by sim and renderer. */
export interface GridSpec {
  n: number; // cells per axis
  sizeCm: number; // edge length of the cubic box
}
export const cellCount = (g: GridSpec) => g.n * g.n * g.n;
export const cellIndex = (g: GridSpec, x: number, y: number, z: number) => x + g.n * (y + g.n * z);

/** GPU handles the simulation hands to the renderer (read-only for the renderer). */
export interface SimGpuState {
  grid: GridSpec;
  cell: GPUBuffer; // u32 per cell
  born: GPUBuffer; // f32 per cell, -1 if never solid
  crystals: GPUBuffer; // MAX_CRYSTALS * CRYSTAL_BYTES
  crystalCount: GPUBuffer; // u32 atomic counter
  timeline: GPUTexture; // TIMELINE_SAMPLES x 2 or 3 rows, rgba32float (imports and test volumes of the first kind have 2)
  /** Simulated years covered by the timeline, for mapping born -> timeline column. */
  totalYears: number;
  /** Bumped every time the solid structure changes, so the renderer knows to rebuild its distance field. */
  version: number;
}

// ---- Additive notes from the simulation core (do not change the contract above) ----

/** The grid's up direction: +Y (gravity is -Y). Cell (x, y, z) has its centre at ((x + 0.5) / n - 0.5) * sizeCm on each axis. */
export const GRID_UP = [0, 1, 0] as const;

/**
 * Crystal seed positions (crystals words 0..2) use cell units with cell centres at integer + 0.5, so the seed of a crystal
 * that started in cell (x, y, z) is (x + 0.5, y + 0.5, z + 0.5). Orientation, sizes and shape are in crystalShape.ts.
 * Word 15 (frontier cell count, u32) is written by the simulation. Word 14 used to hold the mean frontier driving force (f32 ppm,
 * read by nothing); since the zoning work it holds the iron record, an additive change that costs no new word.
 * The per-crystal growth rate factor (`growthDispersion`) is not stored: it is a hash of the crystal id and the seed (growthFactor in common.wgsl).
 * The crystalCount buffer holds the number of crystals in word 0 (ids 1..count); words 1 and 2 are simulation internal.
 */

/** Crystal chemistry word (crystals word 12): bytes Fe, Al, Mn, dose, each scaled 0..255 against these maxima (ppm; dose is 0..1). */
export const CHEM_FE_MAX_PPM = 125;
export const CHEM_AL_MAX_PPM = 3400;
export const CHEM_MN_MAX_PPM = 100;

/**
 * Crystal iron record (crystals word 14, written by nucleate.wgsl and crystal.wgsl, never read by the simulation): what the
 * crystal itself took up while it grew, so the renderer can colour it by its own history instead of by each cell's born time.
 * Two 16 bit fixed point fractions of CHEM_FE_MAX_PPM, each stored as 1 + round(f * 65534) so that 0 means "no record"
 * (test volumes and old data; fall back to the nucleation Fe in word 12):
 *  bits 0..15   front: Fe of the fluid the crystal grew from, weighted towards the newest layers (the tip region). Updated by
 *               front += (Fe - front) * min(2 a, 1) with a = (growth of the prism half width this step) / (half width now).
 *  bits 16..31  mean: the same over the whole growth, a plain running mean over the radius, mean += (Fe - mean) * a.
 * Both start at the nucleation Fe and only change in steps in which the crystal grows (fluid cells touch it with a positive
 * driving force). The record is updated with no atomics (one thread per crystal), so it is deterministic.
 */
export const CRYSTAL_FE_WORD = 14;
export const CRYSTAL_FE_RECORD_MAX = 65535;
export const packFeRecord = (front: number, mean: number): number => {
  const q = (f: number) => 1 + Math.round(Math.min(1, Math.max(0, f)) * 65534);
  return (q(front) | (q(mean) << 16)) >>> 0;
};
/** front and mean as fractions of CHEM_FE_MAX_PPM, or null when the word holds no record. */
export const unpackFeRecord = (word: number): { front: number; mean: number } | null =>
  word === 0 ? null : { front: ((word & 0xffff) - 1) / 65534, mean: ((word >>> 16) - 1) / 65534 };
