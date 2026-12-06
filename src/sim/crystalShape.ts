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
export const SHAPE_QUARTZ = 0, SHAPE_CALCITE_RHOMB = 1, SHAPE_CALCITE_SCALENO = 2;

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

/** The faces of any crystal shape (CrystalKind). */
export function crystalFaces(kind: number): Face[] {
  return kind === SHAPE_CALCITE_RHOMB ? calciteRhombFaces() : kind === SHAPE_CALCITE_SCALENO ? calciteScalenoFaces() : quartzFaces();
}

/** Largest dot(n, p) - d over the faces of shape `kind` (<= 0 inside). sizes = (x, y, z) as stored in crystals words 8..10. */
export function crystalSignedGauge(kind: number, p: Vec3, sizes: { m: number; r: number; z: number }): number {
  if (kind === SHAPE_QUARTZ) return quartzSignedGauge(p, sizes);
  let g = -Infinity;
  for (const f of crystalFaces(kind)) {
    const d = f.family === 0 ? sizes.m : sizes.r;
    g = Math.max(g, f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - d);
  }
  return g;
}

/** Same shape in WGSL, for kernels and shaders. Include once per module. */
export function crystalShapeWgsl(): string {
  const faces = quartzFaces();
  const n = faces.map((f) => `vec3f(${f.n.map((v) => v.toFixed(7)).join(', ')})`).join(',\n  ');
  const fam = faces.map((f) => `${f.family}u`).join(', ');
  const cal = [...calciteRhombFaces(), ...calciteScalenoFaces()];
  const calN = cal.map((f) => `vec3f(${f.n.map((v) => v.toFixed(7)).join(', ')})`).join(',\n  ');
  const calS = cal.map((f) => `${f.family}u`).join(', ');
  return /* wgsl */ `
const QZ_FACES: u32 = ${faces.length}u;
const QZ_N = array<vec3f, ${faces.length}>(
  ${n}
);
const QZ_FAMILY = array<u32, ${faces.length}>(${fam});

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

// ---- calcite and the kind switch ----
// Shape ids (crystals word 3): 0 quartz, 1 calcite rhombohedron, 2 calcite scalenohedron.
const CAL_N = array<vec3f, 24>(
  ${calN}
);
// support index of each calcite face: 0 = sizes.x, 1 = sizes.y (rhombohedron faces 0..5, scalenohedron faces 6..23)
const CAL_S = array<u32, 24>(${calS});

fn crystalFaceCount(kind: u32) -> u32 {
  if (kind == 1u) { return 6u; }
  if (kind == 2u) { return 18u; }
  return QZ_FACES;
}
fn crystalFaceNormal(kind: u32, i: u32) -> vec3f {
  if (kind == 0u) { return QZ_N[i]; }
  return CAL_N[select(0u, 6u, kind == 2u) + i];
}
fn crystalFaceSupport(kind: u32, i: u32, sizes: vec3f) -> f32 {
  if (kind == 0u) { return qzSupport(QZ_FAMILY[i], sizes); }
  return select(sizes.x, sizes.y, CAL_S[select(0u, 6u, kind == 2u) + i] == 1u);
}

// Largest dot(n, p) - d over the faces of the crystal shape (<= 0 inside).
fn crystalGauge(kind: u32, p: vec3f, sizes: vec3f) -> f32 {
  if (kind == 0u) { return qzGauge(p, sizes); }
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
