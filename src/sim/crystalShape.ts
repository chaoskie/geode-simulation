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

/** Same shape in WGSL, for kernels and shaders. Include once per module. */
export function crystalShapeWgsl(): string {
  const faces = quartzFaces();
  const n = faces.map((f) => `vec3f(${f.n.map((v) => v.toFixed(7)).join(', ')})`).join(',\n  ');
  const fam = faces.map((f) => `${f.family}u`).join(', ');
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
`;
}
