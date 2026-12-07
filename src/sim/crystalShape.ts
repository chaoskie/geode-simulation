// Crystal shapes shared by the simulation (which cells a crystal owns) and the renderer (exact facets).
// Local frame: c-axis = +Z, seed at the origin on the cavity wall. A crystal is the convex set
// { p : dot(n_f, p) <= d_f for every face f }, with d_f the support distance of the face's family,
// stored per crystal in the crystals buffer (layout.ts words 8, 9, 10).
//
// Quartz: hexagonal prism m{10-10} (normals perpendicular to c) and the two rhombohedra r{10-11}
// and z{01-11}, which sit directly above the prism faces, alternating r and z. Their normals make
// 51.79 degrees with the c-axis (interfacial angle m to r is 38.21 degrees). A basal face closes the
// bottom inside the wall. Face rate ratios m : r : z = 1 : 1.1 : 0.9 (Laudise via Byrappa 2001,
// docs/research/formation.md section 4).

//
// Calcite (R-3c, hexagonal cell a = 4.989, c = 17.062 angstrom, handbook values; not opened for this repo) has two
// polyhedra, both built from Miller-Bravais indices (h k l) with the plane normal g = (h/a, (h + 2k)/(sqrt(3) a), l/c)
// and the point group -3m (3-fold rotations about c, a mirror plane containing c, inversion):
//   rhombohedron e{10-14}, the cleavage rhombohedron: 6 faces, normal 44.64 degrees from c, 74.9 degrees between
//     neighbouring normals (the textbook 74 deg 55 min). Habit of the "small rhombs" of presets.md section 2.
//   scalenohedron v{21-34} (v{21-31} in the old rhombohedral setting), the dog-tooth: 12 faces, normal 69.0 degrees from c,
//     capped by a truncating e{10-14} (6 faces) so the tip is not an infinitely sharp needle.
// Which form a stage grows is a preset choice (presets.md / formation.md: "rhombs/scalenohedra on quartz"). The
// support distances of each form are stored in crystals words 8..10 like quartz: rhombohedron (d, d, d),
// scalenohedron (d_v, d_e, -). The shape id is crystals word 3: CrystalKind in layout.ts.

import { Material } from './layout';
import { materialConst } from './materials';
import { MINERALS, crystalMineralIds, mineralIndex, type MineralDef } from './minerals';

export const QUARTZ_R_ANGLE_DEG = 51.79;
export const QUARTZ_RATE = { m: 1.0, r: 1.1, z: 0.9 } as const;

export type Vec3 = [number, number, number];
export interface Face { n: Vec3; family: 0 | 1 | 2 | 3 } // 0 = m, 1 = r, 2 = z, 3 = base (support = m size)

export function quartzFaces(): Face[] {
  const faces: Face[] = [];
  const phi = (QUARTZ_R_ANGLE_DEG * Math.PI) / 180;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    faces.push({ n: [Math.cos(a), Math.sin(a), 0], family: 0 });
    faces.push({ n: [Math.sin(phi) * Math.cos(a), Math.sin(phi) * Math.sin(a), Math.cos(phi)], family: i % 2 === 0 ? 1 : 2 });
  }
  faces.push({ n: [0, 0, -1], family: 3 });
  return faces;
}

/** Largest dot(n, p) - d over all faces: <= 0 means inside. */
export function quartzSignedGauge(p: Vec3, sizes: { m: number; r: number; z: number }): number {
  let g = -Infinity;
  for (const f of quartzFaces()) {
    const d = f.family === 0 || f.family === 3 ? sizes.m : f.family === 1 ? sizes.r : sizes.z;
    g = Math.max(g, f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - d);
  }
  return g;
}

// ---- calcite ----

export const CALCITE_A = 4.989;
export const CALCITE_C = 17.062;
/** Support of the truncating e{10-14} faces of the scalenohedron relative to its v faces (numerical: 1.8 blunts the tip a little). */
export const CALCITE_SCALENO_CAP = 1.8;
/** Shape ids, equal to CrystalKind in layout.ts (crystals word 3). */
export const SHAPE_QUARTZ = 0, SHAPE_CALCITE_RHOMB = 1, SHAPE_CALCITE_SCALENO = 2, SHAPE_CELESTINE = 3, SHAPE_PYRITE_CUBE = 4, SHAPE_PYRITE_PYRITOHEDRON = 5, SHAPE_DOLOMITE = 6;

function millerBravaisNormal(h: number, k: number, l: number): Vec3 {
  const g: Vec3 = [h / CALCITE_A, (h + 2 * k) / (Math.sqrt(3) * CALCITE_A), l / CALCITE_C];
  const len = Math.hypot(...g);
  return [g[0] / len, g[1] / len, g[2] / len];
}

/** Orbit of a normal under -3m: 3-fold rotations about c, mirror x -> -x, inversion. Duplicates removed, order stable. */
function orbit(n0: Vec3): Vec3[] {
  const out: Vec3[] = [];
  for (const inv of [1, -1])
    for (const mir of [1, -1])
      for (let r = 0; r < 3; r++) {
        const a = (r * 2 * Math.PI) / 3;
        const x = mir * n0[0], y = n0[1], z = n0[2];
        const v: Vec3 = [inv * (x * Math.cos(a) - y * Math.sin(a)), inv * (x * Math.sin(a) + y * Math.cos(a)), inv * z];
        if (!out.some((o) => Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) < 1e-6)) out.push(v);
      }
  return out;
}

/** e{10-14}: 6 faces, family 0 (support = sizes.x). */
export function calciteRhombFaces(): Face[] {
  return orbit(millerBravaisNormal(1, 0, 4)).map((n) => ({ n, family: 0 as const }));
}

/** v{21-34} (family 0, support sizes.x) plus the truncating e{10-14} (family 1, support sizes.y). 18 faces. */
export function calciteScalenoFaces(): Face[] {
  const v = orbit(millerBravaisNormal(2, 1, 4)).map((n) => ({ n, family: 0 as const }));
  const e = orbit(millerBravaisNormal(1, 0, 4)).map((n) => ({ n, family: 1 as const }));
  return [...v, ...e];
}

// ---- celestine ----
// Celestine SrSO4, Pnma, a = 8.359, b = 5.352, c = 6.866 angstrom (Handbook of Mineralogy, opened; docs/research/pressure-temperature.md section 7).
// Local frame: the crystal axes (a, b, c) are the local (x, y, z), so the long axis is c = +Z, pointing away from the wall like the other shapes.
// Normal of a plane (h k l): g = (h/a, k/b, l/c), normalised; the point group mmm gives every sign combination. In Pnma {210} is {021} in the
// old Pbnm setting (the axes are permuted), so the indices below are only right with these axes.
//   {210}  4 faces, zone axis c: the spear prism, normals 38.0 degrees from a, so the two faces (210) and (2-10) have normals 76.0 degrees apart.
//   {101}  4 faces, tilted about b: normal 39.4 degrees from c.
//   {011}  4 faces, tilted about a: normal 52.1 degrees from c.
//   (00-1) one base face inside the wall (the crystal sits on its wall like quartz); {001} is not a termination here.
// The Handbook lists {210} as a large form and {001}, {011}, {101} and {102}, {122} as terminations, and "elongated along [001]", but gives no
// interfacial angles, so the angles above are computed from the cell, not read (tests/shapeTable.test.ts checks the computation).
// Support slots: 0 prism and base, 1 {101}, 2 {011}. The termination supports are CELESTINE_RATIO times the prism one, which fixes the length
// to width ratio (sim choice: a spear of about 3 to 4 widths, ref-14 shows blades and stubby pyramids).
export const CELESTINE_A = 8.359, CELESTINE_B = 5.352, CELESTINE_C = 6.866;
export const CELESTINE_RATIO: Vec3 = [1, 3.6, 2.9];

/** Unit normal of the plane (h k l) of celestine in the Pnma cell, axes as the local frame (x = a, y = b, z = c). */
export function celestineNormal(h: number, k: number, l: number): Vec3 {
  const g: Vec3 = [h / CELESTINE_A, k / CELESTINE_B, l / CELESTINE_C];
  const len = Math.hypot(...g);
  return [g[0] / len, g[1] / len, g[2] / len];
}

/** Every sign combination of the nonzero components (point group mmm), duplicates removed, order stable. */
function mmmOrbit(n0: Vec3): Vec3[] {
  const out: Vec3[] = [];
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const v: Vec3 = [sx * n0[0], sy * n0[1], sz * n0[2]];
    if (!out.some((o) => Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) < 1e-6)) out.push(v);
  }
  return out;
}

/** The faces of the celestine spear: {210} family 0, {101} family 1 (the two upper ones), {011} family 2 (the two upper ones), base family 0. 9 faces. */
export function celestineFaces(): Face[] {
  const prism = mmmOrbit(celestineNormal(2, 1, 0)).map((n) => ({ n, family: 0 as const }));
  const r = mmmOrbit(celestineNormal(1, 0, 1)).filter((n) => n[2] > 0).map((n) => ({ n, family: 1 as const }));
  const d = mmmOrbit(celestineNormal(0, 1, 1)).filter((n) => n[2] > 0).map((n) => ({ n, family: 2 as const }));
  return [...prism, ...r, ...d, { n: [0, 0, -1] as Vec3, family: 0 as const }];
}

// ---- pyrite ----
// Pyrite FeS2, Pa-3, cubic, a = 5.4179 angstrom, point group 2/m-3 (Handbook of Mineralogy, opened 2026: "typically cubic, pyritohedral,
// octahedral"). The cell does not enter the normals: in a cubic crystal the plane normal of (h k l) is (h, k, l) / |(h, k, l)|, exact.
//   cube {100}: 6 faces. Pyritohedron {210}: 12 faces, the cyclic permutations of (2 1 0) with every sign (not (1 2 0): that is the
//   enantiomorphic form, which the point group 2/m-3 does not contain). Here with narrow {100} faces truncating the 6 axial edges
//   (the edges are at 1.118 times the {210} support, PYRITE_CUBE_CAP truncates them just inside).
export const PYRITE_A = 5.4179;
export const PYRITE_CUBE_CAP = 1.06;

function signs3(n0: Vec3): Vec3[] {
  const out: Vec3[] = [];
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const v: Vec3 = [sx * n0[0], sy * n0[1], sz * n0[2]];
    if (!out.some((o) => Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) < 1e-9)) out.push(v);
  }
  return out;
}

/** The six {100} faces of the cube, all on support slot 0. */
export function pyriteCubeFaces(): Face[] {
  return signs3([1, 0, 0]).concat(signs3([0, 1, 0]), signs3([0, 0, 1])).map((n) => ({ n, family: 0 as const }));
}

/** The twelve {210} faces: (2 1 0), (0 2 1), (1 0 2) with all signs, family 0; the six {100} truncations are family 1. 18 faces. */
export function pyritohedronFaces(): Face[] {
  const r = Math.sqrt(5);
  const base: Vec3[] = [[2 / r, 1 / r, 0], [0, 2 / r, 1 / r], [1 / r, 0, 2 / r]];
  const ped = base.flatMap(signs3).map((n) => ({ n, family: 0 as const }));
  const cube = pyriteCubeFaces().map((f) => ({ n: f.n, family: 1 as const }));
  return [...ped, ...cube];
}

// ---- dolomite ----
// Dolomite CaMg(CO3)2, R-3, hexagonal cell a = 4.812, c = 16.020 angstrom (Handbook of Mineralogy, opened 2026). The Handbook writes the
// cleavage and the common rhombohedron as {10-11} (old rhombohedral setting, as it does for calcite). In the hexagonal cell above that
// form is {10-14}: its d spacing is 2.888 angstrom, the strongest powder line (2.886, intensity 100); {10-11} would be 4.03 angstrom,
// not in the pattern. Normal 43.9 degrees from c (calcite 44.6, the cell is a little different) (tests/dolomite.test.ts). The same Miller-Bravais construction as calcite.
//   rhombohedron {10-14}: 6 faces, family 0; basal pinacoid {0001} on top: family 1 (the Handbook says "tabular on {0001}").
// Saddle shaped aggregates have curved faces and are not a convex polyhedron: not built. Plain rhombohedra only.
export const DOLOMITE_A = 4.812, DOLOMITE_C = 16.020;
/** Support of the {0001} cap relative to the rhombohedron (apex at 1 / cos(43.9) = 1.39 of the support; 0.9 gives a clearly tabular blunt crystal; sim choice). */
export const DOLOMITE_CAP = 0.9;

/** Unit normal of the plane (h k l) (i = -h-k implied) of dolomite in the hexagonal cell, c = +Z. */
export function dolomiteNormal(h: number, k: number, l: number): Vec3 {
  const g: Vec3 = [h / DOLOMITE_A, (h + 2 * k) / (Math.sqrt(3) * DOLOMITE_A), l / DOLOMITE_C];
  const len = Math.hypot(...g);
  return [g[0] / len, g[1] / len, g[2] / len];
}

/** The six faces of the rhombohedron {10-14} (family 0) and the top {0001} cap (family 1). 7 faces. */
export function dolomiteFaces(): Face[] {
  const rh = orbit(dolomiteNormal(1, 0, 4)).map((n) => ({ n, family: 0 as const }));
  return [...rh, { n: [0, 0, 1] as Vec3, family: 1 as const }];
}

/** Angle in degrees between two plane normals. */
export const angleDeg = (a: Vec3, b: Vec3) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;

/** The faces of any built-in crystal shape (CrystalKind) as family faces; the table below is what the kernels and the shader use. */
export function crystalFaces(kind: number): Face[] {
  return kind === SHAPE_CALCITE_RHOMB ? calciteRhombFaces() : kind === SHAPE_CALCITE_SCALENO ? calciteScalenoFaces() : quartzFaces();
}

// ---- the shape table ----
// A shape is data: an id (crystals word 3), the mineral that grows it, the material its cells get, its faces and its growth ratios.
// A face is (normal, support slot 0 to 2 of crystals words 8 to 10, multiplier): its plane is dot(n, p) = sizes[slot] * mul. The faces
// of all shapes sit in one flat face table (a shape owns a range of it). Adding a shape is one entry in SHAPES (or a ShapeDef passed to
// crystalShapeWgsl in a test): no new function in the kernels or the scene shader. See docs/sim-model.md, "Shape table".

/** Face table limit per shape (the scene shader loops over the faces of one crystal; more would cost frame time). */
export const MAX_SHAPE_FACES = 24;
/**
 * Minerals a shape can belong to: the crystal rows of the mineral table (minerals.ts). The mineral picks the driving force, the growth
 * velocity (its slot in the per-step mineral block) and the optics; WGSL constants MIN_<ID> are the row indices of the table.
 */
export const SHAPE_MINERALS = crystalMineralIds();
/** Id of a mineral of the table. */
export type ShapeMineral = string;

export interface ShapeFace { n: Vec3; slot: 0 | 1 | 2; mul: number }
export interface ShapeDef {
  /** Shape id: crystals word 3. Equals the index in the table. */
  id: number;
  name: string;
  mineral: ShapeMineral;
  /** Key of Material: the material of the cells the crystal owns. */
  material: keyof typeof Material;
  faces: ShapeFace[];
  /**
   * Support sizes (words 8 to 10) of a crystal whose half width is m, as ratios: (m, m, m) times `ratio`, with the elongation
   * 1 + calciteAnisotropy cos^2 applied to m when `lengthen` is true. Quartz is null: its sizes follow the preset parameters
   * (rateR, rateZ, aniso, termElong) in crystalSizes of the kernels.
   */
  growth: { ratio: Vec3; lengthen: boolean } | null;
}

const slotOfFamily = (f: Face['family']): 0 | 1 | 2 => (f === 1 ? 1 : f === 2 ? 2 : 0);
const toShapeFaces = (faces: Face[]): ShapeFace[] => faces.map((f) => ({ n: f.n, slot: slotOfFamily(f.family), mul: 1 }));

export const SHAPES: readonly ShapeDef[] = [
  { id: SHAPE_QUARTZ, name: 'quartz', mineral: 'quartz', material: 'Quartz', faces: toShapeFaces(quartzFaces()), growth: null },
  { id: SHAPE_CALCITE_RHOMB, name: 'calcite rhombohedron', mineral: 'calcite', material: 'Calcite', faces: toShapeFaces(calciteRhombFaces()), growth: { ratio: [1, 1, 1], lengthen: true } },
  { id: SHAPE_CALCITE_SCALENO, name: 'calcite scalenohedron', mineral: 'calcite', material: 'Calcite', faces: toShapeFaces(calciteScalenoFaces()), growth: { ratio: [1, CALCITE_SCALENO_CAP, 1], lengthen: true } },
  { id: SHAPE_CELESTINE, name: 'celestine spear', mineral: 'celestine', material: 'Celestine', faces: toShapeFaces(celestineFaces()), growth: { ratio: CELESTINE_RATIO, lengthen: false } },
  { id: SHAPE_PYRITE_CUBE, name: 'pyrite cube', mineral: 'pyrite', material: 'Pyrite', faces: toShapeFaces(pyriteCubeFaces()), growth: { ratio: [1, 1, 1], lengthen: false } },
  { id: SHAPE_PYRITE_PYRITOHEDRON, name: 'pyritohedron', mineral: 'pyrite', material: 'Pyrite', faces: toShapeFaces(pyritohedronFaces()), growth: { ratio: [1, PYRITE_CUBE_CAP, 1], lengthen: false } },
  { id: SHAPE_DOLOMITE, name: 'dolomite rhombohedron', mineral: 'dolomite', material: 'Dolomite', faces: toShapeFaces(dolomiteFaces()), growth: { ratio: [1, DOLOMITE_CAP, 1], lengthen: false } },
];

/** Checks a shape list: ids equal indices, 1 to MAX_SHAPE_FACES faces, unit normals, a known material, a crystal mineral of the table, and every habit of the table's minerals a shape of that mineral and material. Throws on the first problem. */
export function validateShapes(shapes: readonly ShapeDef[], minerals: readonly MineralDef[] = MINERALS): void {
  shapes.forEach((s, i) => {
    if (!minerals.some((m) => m.id === s.mineral && m.growth === 'crystal')) throw new Error(`shape ${s.name}: ${s.mineral} is not a crystal mineral of the table`);
    if (s.id !== i) throw new Error(`shape ${s.name}: id ${s.id} is not its index ${i}`);
    if (s.faces.length < 1 || s.faces.length > MAX_SHAPE_FACES) throw new Error(`shape ${s.name}: ${s.faces.length} faces (1 to ${MAX_SHAPE_FACES})`);
    if (!(s.material in Material)) throw new Error(`shape ${s.name}: unknown material ${s.material}`);
    for (const f of s.faces) if (Math.abs(Math.hypot(...f.n) - 1) > 1e-5) throw new Error(`shape ${s.name}: normal is not a unit vector`);
  });
  // minerals to shapes: every habit of a crystal mineral is a shape of that mineral, in the mineral's material
  for (const m of minerals) {
    for (const h of m.habits) {
      const sh = shapes[h];
      if (!sh) throw new Error(`mineral ${m.id}: habit ${h} is not in the shape table`);
      if (sh.mineral !== m.id) throw new Error(`mineral ${m.id}: habit ${h} (${sh.name}) belongs to ${sh.mineral}`);
      if (sh.material !== m.material) throw new Error(`mineral ${m.id}: habit ${h} (${sh.name}) has material ${sh.material}, the mineral has ${m.material}`);
    }
  }
}

/** The shape of an id; an id outside the table reads as the last row (like the WGSL shapeRow). */
export const shapeDef = (id: number, shapes: readonly ShapeDef[] = SHAPES): ShapeDef => shapes[Math.min(id, shapes.length - 1)];

/** Largest dot(n, p) - sizes[slot] * mul over the faces of a shape (<= 0 inside). sizes = (x, y, z) as stored in crystals words 8..10. */
export function shapeSignedGauge(shape: ShapeDef, p: Vec3, sizes: Vec3): number {
  let g = -Infinity;
  for (const f of shape.faces) g = Math.max(g, f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - sizes[f.slot] * f.mul);
  return g;
}

/** Largest dot(n, p) - d over the faces of shape `kind` (<= 0 inside). sizes = (x, y, z) as stored in crystals words 8..10. */
export function crystalSignedGauge(kind: number, p: Vec3, sizes: { m: number; r: number; z: number }, shapes: readonly ShapeDef[] = SHAPES): number {
  return shapeSignedGauge(shapeDef(kind, shapes), p, [sizes.m, sizes.r, sizes.z]);
}

/** cos^2 of the angle between the r and z face normals and the c-axis (COS2_R in common.wgsl). */
export const COS2_R = 0.38254;

/** Support sizes of a non-quartz shape of half width m, as crystalSizes of the kernels computes them (calciteAniso = the stage's calciteAnisotropy). */
export function shapeSizes(shape: ShapeDef, m: number, calciteAniso: number): Vec3 {
  if (!shape.growth) throw new Error(`shape ${shape.name}: sizes follow the preset parameters`);
  const d = shape.growth.lengthen ? m * (1 + calciteAniso * COS2_R) : m;
  return [d * shape.growth.ratio[0], d * shape.growth.ratio[1], d * shape.growth.ratio[2]];
}

/** The flat face table: per shape the first face and the face count, and the faces themselves. */
export function buildShapeTable(shapes: readonly ShapeDef[], minerals: readonly MineralDef[] = MINERALS) {
  validateShapes(shapes, minerals);
  const first: number[] = [], count: number[] = [], faces: ShapeFace[] = [];
  for (const s of shapes) { first.push(faces.length); count.push(s.faces.length); faces.push(...s.faces); }
  return { first, count, faces };
}

const fl = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const v3 = (v: Vec3) => `vec3f(${v.map((x) => x.toFixed(7)).join(', ')})`;
const arr = (type: string, items: string[]) => `array<${type}, ${items.length}>(${items.join(', ')})`;

/** WGSL of the shape table and the functions over it. Include once per module, after materialWgsl() (the material constants M_*). */
export function crystalShapeWgsl(shapes: readonly ShapeDef[] = SHAPES, minerals: readonly MineralDef[] = MINERALS): string {
  const t = buildShapeTable(shapes, minerals);
  const qz = quartzFaces();
  const S = shapes.length;
  const minConsts = minerals.map((m, i) => `const MIN_${m.id.toUpperCase().replace(/-/g, '_')}: u32 = ${i}u;`).join('\n');
  return /* wgsl */ `
${minConsts}

// ---- shape table (generated from SHAPES in crystalShape.ts) ----
// a shape owns faces SHAPE_FIRST .. SHAPE_FIRST + SHAPE_COUNT - 1 of the flat face table; the plane of a face is dot(n, p) = sizes[slot] * mul
const SHAPE_N: u32 = ${S}u;
const SHAPE_FIRST = ${arr('u32', t.first.map((x) => `${x}u`))};
const SHAPE_COUNT = ${arr('u32', t.count.map((x) => `${x}u`))};
const SHAPE_MINERAL = ${arr('u32', shapes.map((s) => `${mineralIndex(s.mineral, minerals)}u`))};
const SHAPE_MATERIAL = ${arr('u32', shapes.map((s) => materialConst(s.material)))};
const SHAPE_RATIO = ${arr('vec3f', shapes.map((s) => v3(s.growth?.ratio ?? [1, 1, 1])))};
const SHAPE_LENGTHEN = ${arr('u32', shapes.map((s) => `${s.growth?.lengthen ? 1 : 0}u`))};
const SF_N = array<vec3f, ${t.faces.length}>(
  ${t.faces.map((f) => v3(f.n)).join(',\n  ')}
);
const SF_SLOT = ${arr('u32', t.faces.map((f) => `${f.slot}u`))};
const SF_MUL = ${arr('f32', t.faces.map((f) => fl(f.mul)))};

// ---- quartz fast path: prism, rhombohedra and base with the three families (shape SHAPE_QUARTZ) ----
const SHAPE_QUARTZ: u32 = ${SHAPE_QUARTZ}u;
const QZ_FACES: u32 = ${qz.length}u;
const QZ_BASE_FACE: u32 = ${qz.findIndex((f) => f.family === 3)}u;
const QZ_N = array<vec3f, ${qz.length}>(
  ${qz.map((f) => v3(f.n)).join(',\n  ')}
);
const QZ_FAMILY = ${arr('u32', qz.map((f) => `${f.family}u`))};

fn quatRotate(q: vec4f, v: vec3f) -> vec3f {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
fn quatRotateInv(q: vec4f, v: vec3f) -> vec3f { return quatRotate(vec4f(-q.xyz, q.w), v); }

fn qzSupport(family: u32, sizes: vec3f) -> f32 {
  if (family == 1u) { return sizes.y; }
  if (family == 2u) { return sizes.z; }
  return sizes.x; // prism and base
}

// Largest dot(n, p) - d over faces (<= 0 inside). sizes = (m, r, z) support distances.
fn qzGauge(p: vec3f, sizes: vec3f) -> f32 {
  var g = -1e30;
  for (var i = 0u; i < QZ_FACES; i++) { g = max(g, dot(QZ_N[i], p) - qzSupport(QZ_FAMILY[i], sizes)); }
  return g;
}

// Outward normal of the face that bounds p (the argmax face).
fn qzNormal(p: vec3f, sizes: vec3f) -> vec3f {
  var g = -1e30; var best = vec3f(0.0, 0.0, 1.0);
  for (var i = 0u; i < QZ_FACES; i++) {
    let v = dot(QZ_N[i], p) - qzSupport(QZ_FAMILY[i], sizes);
    if (v > g) { g = v; best = QZ_N[i]; }
  }
  return best;
}

// Ray against the convex polyhedron in local space: returns (tEnter, tExit), empty if x > y.
fn qzRay(ro: vec3f, rd: vec3f, sizes: vec3f) -> vec2f {
  var t0 = -1e30; var t1 = 1e30;
  for (var i = 0u; i < QZ_FACES; i++) {
    let n = QZ_N[i];
    let d = qzSupport(QZ_FAMILY[i], sizes);
    let dn = dot(n, rd);
    let dist = d - dot(n, ro);
    if (abs(dn) < 1e-8) { if (dist < 0.0) { return vec2f(1.0, -1.0); } continue; }
    let t = dist / dn;
    if (dn < 0.0) { t0 = max(t0, t); } else { t1 = min(t1, t); }
  }
  return vec2f(t0, t1);
}

// ---- the shape table and the kind switch ----
// A shape id (crystals word 3) outside the table reads as the last row.
fn shapeRow(kind: u32) -> u32 { return min(kind, SHAPE_N - 1u); }
fn shapeMineral(kind: u32) -> u32 { return SHAPE_MINERAL[shapeRow(kind)]; }
fn shapeMaterial(kind: u32) -> u32 { return SHAPE_MATERIAL[shapeRow(kind)]; }
fn shapeIsQuartz(kind: u32) -> bool { return shapeMineral(kind) == MIN_QUARTZ; }

// Quartz keeps its fast path here too (constant arrays the driver can unroll, which keeps the old render bit for bit); every other
// shape reads the face table.
fn crystalFaceCount(kind: u32) -> u32 {
  if (kind == SHAPE_QUARTZ) { return QZ_FACES; }
  return SHAPE_COUNT[shapeRow(kind)];
}
fn crystalFaceNormal(kind: u32, i: u32) -> vec3f {
  if (kind == SHAPE_QUARTZ) { return QZ_N[i]; }
  return SF_N[SHAPE_FIRST[shapeRow(kind)] + i];
}
fn crystalFaceSupport(kind: u32, i: u32, sizes: vec3f) -> f32 {
  if (kind == SHAPE_QUARTZ) { return qzSupport(QZ_FAMILY[i], sizes); }
  let f = SHAPE_FIRST[shapeRow(kind)] + i;
  let slot = SF_SLOT[f];
  return select(select(sizes.x, sizes.y, slot == 1u), sizes.z, slot == 2u) * SF_MUL[f];
}

// Largest dot(n, p) - d over the faces of the crystal shape (<= 0 inside).
fn crystalGauge(kind: u32, p: vec3f, sizes: vec3f) -> f32 {
  if (kind == SHAPE_QUARTZ) { return qzGauge(p, sizes); }
  var g = -1e30;
  for (var i = 0u; i < crystalFaceCount(kind); i++) { g = max(g, dot(crystalFaceNormal(kind, i), p) - crystalFaceSupport(kind, i, sizes)); }
  return g;
}

// Outward normal of the face that bounds p (the argmax face).
fn crystalNormal(kind: u32, p: vec3f, sizes: vec3f) -> vec3f {
  var g = -1e30; var best = vec3f(0.0, 0.0, 1.0);
  for (var i = 0u; i < crystalFaceCount(kind); i++) {
    let v = dot(crystalFaceNormal(kind, i), p) - crystalFaceSupport(kind, i, sizes);
    if (v > g) { g = v; best = crystalFaceNormal(kind, i); }
  }
  return best;
}

// Ray against the convex polyhedron in local space: (tEnter, tExit), empty if x > y.
fn crystalRay(kind: u32, ro: vec3f, rd: vec3f, sizes: vec3f) -> vec2f {
  let h = crystalRayN(kind, ro, rd, sizes);
  return h.xy;
}

// Same with the entry and exit face indices in z and w (for crystalFaceNormal): (tEnter, tExit, faceEnter, faceExit).
fn crystalRayN(kind: u32, ro: vec3f, rd: vec3f, sizes: vec3f) -> vec4f {
  var t0 = -1e30; var t1 = 1e30; var f0 = 0.0; var f1 = 0.0;
  for (var i = 0u; i < crystalFaceCount(kind); i++) {
    let n = crystalFaceNormal(kind, i);
    let d = crystalFaceSupport(kind, i, sizes);
    let dn = dot(n, rd);
    let dist = d - dot(n, ro);
    if (abs(dn) < 1e-8) { if (dist < 0.0) { return vec4f(1.0, -1.0, 0.0, 0.0); } continue; }
    let t = dist / dn;
    if (dn < 0.0) { if (t > t0) { t0 = t; f0 = f32(i); } } else { if (t < t1) { t1 = t; f1 = f32(i); } }
  }
  return vec4f(t0, t1, f0, f1);
}
`;
}

/**
 * crystalSizes for the kernels (it reads the uniform struct, so the scene shader does not get it): support sizes (x, y, z) in cells of a
 * crystal of shape `kind` whose prism half width is m. Quartz keeps the face rate ratios m : r : z and the c-axis anisotropy
 * v(theta) = 1 + A cos^2(theta) evaluated at the termination faces (preset parameters, per run); every other shape takes its ratios
 * from SHAPE_RATIO, with the calcite elongation when SHAPE_LENGTHEN is set.
 */
export function crystalSizesWgsl(): string {
  return /* wgsl */ `
fn crystalSizes(m: f32, kind: u32) -> vec3f {
  let row = shapeRow(kind);
  if (SHAPE_MINERAL[row] == MIN_QUARTZ) {
    let f = (1.0 + u.aniso * COS2_R) * u.termElong;
    return vec3f(m, m * u.rateR * f, m * u.rateZ * f);
  }
  // support grows with m (calciteAnisotropy lengthens it, 0 = equant); the ratios give e.g. the truncating faces of the scalenohedron
  let d = m * select(1.0, 1.0 + u.calciteAniso * COS2_R, SHAPE_LENGTHEN[row] != 0u);
  let r = SHAPE_RATIO[row];
  return vec3f(d * r.x, d * r.y, d * r.z);
}
`;
}
