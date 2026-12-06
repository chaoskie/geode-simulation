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
} as const;
export type MaterialId = (typeof Material)[keyof typeof Material];

/** cell buffer: u32 per cell, bits 0-7 material, bits 8-31 crystal id (0 = none). */
export const CELL_MATERIAL_MASK = 0xff;
export const CELL_CRYSTAL_SHIFT = 8;
export const packCell = (material: number, crystalId = 0) => ((crystalId << CELL_CRYSTAL_SHIFT) | (material & CELL_MATERIAL_MASK)) >>> 0;
export const cellMaterial = (cell: number) => cell & CELL_MATERIAL_MASK;
export const cellCrystal = (cell: number) => cell >>> CELL_CRYSTAL_SHIFT;

/**
 * Crystal kind (crystals word 3), also the shape id of crystalShape.ts. Quartz: prism plus rhombohedra. Calcite 1: cleavage
 * rhombohedron e{10-14}. Calcite 2: scalenohedron v{21-34} (dog-tooth). Any kind >= 1 is calcite (material Calcite).
 */
export const CrystalKind = { Quartz: 0, Calcite: 1, CalciteScalenohedron: 2 } as const;
export const isCalciteKind = (kind: number) => kind >= CrystalKind.Calcite;

/**
 * crystals buffer: array of Crystal, 16 f32/u32 words (64 bytes) each, index 0 unused.
 *  0..2  seed position in cell units (vec3f)      3  kind (u32 bitcast)
 *  4..7  orientation quaternion (x, y, z, w), c-axis = rotate(+Z)
 *  8     size of prism family (m) in cells        9  size of termination family (r) in cells
 *  10    size of termination family (z)           11 birth time (years)
 *  12    chemistry packed u32: Fe, Al, Mn, dose (8 bit each, 0..255 scaled)
 *  13    alive (u32 0/1)                          14 frontier supersaturation accumulator (sim internal)
 *  15    frontier cell count (sim internal)
 */
export const CRYSTAL_WORDS = 16;
export const CRYSTAL_BYTES = CRYSTAL_WORDS * 4;
export const MAX_CRYSTALS = 65536;

/**
 * timeline texture: TIMELINE_SAMPLES x 2 rgba32float, rows:
 *  row 0: T (°C), silica in fluid (ppm), Fe (ppm), Mn (ppm)
 *  row 1: Al (ppm), redox (0 reducing .. 1 oxidizing), Fe-oxide pigment (0..1), stage index
 * Column i covers simulated time i / TIMELINE_SAMPLES * totalYears.
 */
export const TIMELINE_SAMPLES = 4096;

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
  timeline: GPUTexture; // TIMELINE_SAMPLES x 2, rgba32float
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
 * Words 14 (mean frontier driving force in ppm, f32) and 15 (frontier cell count, u32) are written by the simulation.
 * The crystalCount buffer holds the number of crystals in word 0 (ids 1..count); words 1 and 2 are simulation internal.
 */

/** Crystal chemistry word (crystals word 12): bytes Fe, Al, Mn, dose, each scaled 0..255 against these maxima (ppm; dose is 0..1). */
export const CHEM_FE_MAX_PPM = 125;
export const CHEM_AL_MAX_PPM = 3400;
export const CHEM_MN_MAX_PPM = 100;
