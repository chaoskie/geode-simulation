// Shared prelude of every kernel. The uniform struct `U` and its binding are generated from simulation.ts
// (see UNIFORM_FIELDS) and placed in front of this file. Bindings of the storage buffers are declared per kernel.

const REF_DRIVE: f32 = 120.0;          // ppm, the driving force the growth velocity is quoted at
const MAX_CRYSTALS: u32 = 65536u;
const CW: u32 = 16u;                   // crystal record words
const COS2_R: f32 = 0.38254;           // cos^2(51.79 deg), face normal of r and z against the c-axis
const SEED_SIZE: f32 = 0.75;           // initial prism half width of a new crystal in cells
const CAL_CAP: f32 = 1.8;             // CALCITE_SCALENO_CAP of crystalShape.ts
const DRUSE_PATH: f32 = 0.25;          // weight of a path through crystal cells in the lining thickness (druse permeability, numerical)

const M_FLUID: u32 = 0u;
const M_HOST: u32 = 1u;
const M_CEL: u32 = 2u;
const M_CHAL: u32 = 3u;
const M_OPAL: u32 = 4u;
const M_QUARTZ: u32 = 5u;
const M_CALCITE: u32 = 6u;
const M_GAS: u32 = 7u;
const M_OUT: u32 = 8u;

const PH_CEL: u32 = 1u;
const PH_CHAL: u32 = 2u;
const PH_OPAL: u32 = 4u;
const PH_QUARTZ: u32 = 8u;
const PH_CALCITE: u32 = 16u;

const NB6 = array<vec3i, 6>(vec3i(1, 0, 0), vec3i(-1, 0, 0), vec3i(0, 1, 0), vec3i(0, -1, 0), vec3i(0, 0, 1), vec3i(0, 0, -1));

fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn hash3(a: u32, b: u32, c: u32) -> u32 { return pcg(a ^ pcg(b ^ pcg(c + 0x9e3779b9u))); }
fn u01(h: u32) -> f32 { return f32(h >> 8u) * (1.0 / 16777216.0); }

fn ilin(p: vec3i) -> u32 { return u32(p.x) + u.n * (u32(p.y) + u.n * u32(p.z)); }
fn inBounds(p: vec3i) -> bool {
  let n = i32(u.n);
  return all(p >= vec3i(0)) && all(p < vec3i(n));
}
fn coordOf(i: u32) -> vec3i {
  let n = u.n;
  return vec3i(i32(i % n), i32((i / n) % n), i32(i / (n * n)));
}

fn mat(c: u32) -> u32 { return c & 0xffu; }
fn packCell(m: u32, id: u32) -> u32 { return (id << 8u) | m; }
fn isSolid(m: u32) -> bool { return m >= 1u && m <= 6u; }
fn isWall(m: u32) -> bool { return m >= 1u && m <= 4u; }   // host, celadonite, chalcedony, opal-CT: porous substrate
fn isCrystalMat(m: u32) -> bool { return m == 5u || m == 6u; }   // quartz, calcite

fn quatMul(a: vec4f, b: vec4f) -> vec4f {
  return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}

// Support distances (m, r, z) in cells for a crystal whose prism half width is m. Faces keep the rate ratios
// m : r : z and the c-axis anisotropy v(theta) = 1 + A cos^2(theta) evaluated at the termination faces.
fn crystalSizes(m: f32, kind: u32) -> vec3f {
  if (kind >= 1u) {
    // calcite: the support grows with m (calciteAnisotropy lengthens it, 0 = equant). Scalenohedron: truncating e faces at CAL_CAP x the v faces.
    let d = m * (1.0 + u.calciteAniso * COS2_R);
    return vec3f(d, d * select(1.0, CAL_CAP, kind == 2u), d);
  }
  let f = (1.0 + u.aniso * COS2_R) * u.termElong;
  return vec3f(m, m * u.rateR * f, m * u.rateZ * f);
}

// Regime blending: the chalcedony / quartz switch is not a knife edge. Around samThr (a window of +-regimeBlend, relative)
// a fluid cell is a layer cell with a probability that rises smoothly from 0 to 1 (hash of cell, step and seed, so it is
// deterministic), the rest of the cells in the window behave as in the faceted regime.
fn layerWeight(cc: f32) -> f32 {
  let s = cc / u.ceqA;
  if (u.blend <= 0.0) { return select(0.0, 1.0, s > u.samThr); }
  let lo = u.samThr * (1.0 - u.blend);
  let hi = u.samThr * (1.0 + u.blend);
  let t = clamp((s - lo) / (hi - lo), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
fn chooseLayer(i: u32, cc: f32) -> bool {
  let w = layerWeight(cc);
  if (w <= 0.0) { return false; }
  if (w >= 1.0) { return true; }
  return u01(hash3(i, u.step ^ 0x1b873593u, u.seed)) < w;
}

// Wall permeability for a lining of `th` cells: 1 at the host, falling as the lining thickens (sealing).
fn perm(th: f32) -> f32 {
  let t = th * u.hCm / u.sealT0;
  return 1.0 / (1.0 + pow(t, u.sealExp));
}

// Growth rate dispersion: crystals of the same size and in the same fluid grow at different rates (dislocation density, strain,
// surface defects). Each quartz crystal draws a log-normal rate factor from a hash of (crystal id, seed): z is a standard normal
// (Box-Muller, truncated at +-2.5) and the factor is exp(sigma z - sigma^2 / 2), whose mean is 1, so the mean rate is unchanged.
// Nothing is stored: the factor is a pure function of the id, so the crystal record keeps its 16 words.
fn growthFactor(id: u32) -> f32 {
  if (u.grd <= 0.0) { return 1.0; }
  let h = hash3(id, 0x2c1b3c6du, u.seed);
  let a = max(u01(h), 1e-6);
  let b = u01(pcg(h ^ 0x297a2d39u));
  let z = clamp(sqrt(-2.0 * log(a)) * cos(6.2831853 * b), -2.5, 2.5);
  return exp(u.grd * z - 0.5 * u.grd * u.grd);
}
