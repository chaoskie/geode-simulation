// The one ray marcher: fullscreen fragment shader rendering rock, agate, crystals, water and the cut.
// Units: cells, grid centred at the origin ("local" = the frame of one half before it is moved by the book opening).
import { crystalShapeWgsl } from '../sim/crystalShape';
import { materialWgsl } from '../sim/materials';
import { MINERALS, OPTICS_MODELS, type MineralDef } from '../sim/minerals';

/** Uniform vec4s before the optics array. */
export const UNIFORM_VEC4S_BASE = 39;
/** Rows of the optics array (one per mineral of the table, crystal minerals only are filled); 3 vec4s each. */
export const MAX_OPTICS_MINERALS = 16;
export const OPTICS_VEC4S = 3;
export const UNIFORM_VEC4S = UNIFORM_VEC4S_BASE + MAX_OPTICS_MINERALS * OPTICS_VEC4S;

const optAccessors = (n: number) => ['A', 'B', 'C'].map((name, j) => {
  const picks = Array.from({ length: n - 1 }, (_, k) => `  if (m == ${k + 1}u) { r = U.optics[${(k + 1) * OPTICS_VEC4S + j}u]; }`).join('\n');
  return `fn opt${name}(kind: u32) -> vec4f {\n  let m = shapeMineral(kind);\n  var r = U.optics[${j}u];\n${picks}\n  return r;\n}`;
}).join('\n');

// the multiply sits inside each branch, on a constant index: the driver then keeps the rounding of a plain uniform (a dynamic index or a select of
// rows rounded a few pixels of the calcite septarian differently, issue 47)
const sigmaFn = (n: number) => `fn sigmaOfMineral(m: u32, j: f32) -> vec3f {\n${Array.from({ length: n - 1 }, (_, k) => `  if (m == ${k}u) { return U.optics[${k * OPTICS_VEC4S + 1}u].rgb * j; }`).join('\n')}\n  return U.optics[${(n - 1) * OPTICS_VEC4S + 1}u].rgb * j;\n}`;

const modelConsts = () => OPTICS_MODELS.map((m, i) => `const OPT_${m.toUpperCase().replace(/-/g, '_')}: u32 = ${i}u;`).join('\n');

export function sceneWgsl(minerals: readonly MineralDef[] = MINERALS, shapes?: Parameters<typeof crystalShapeWgsl>[0]): string {
  if (minerals.length > MAX_OPTICS_MINERALS) throw new Error(`the optics array holds ${MAX_OPTICS_MINERALS} minerals, the table has ${minerals.length}`);
  return /* wgsl */ `
${materialWgsl()}
${crystalShapeWgsl(shapes, minerals)}
${modelConsts()}

struct Uniforms {
  camPos: vec4f, camR: vec4f, camU: vec4f, camF: vec4f,
  proj: vec4f,    // tanHalfFov * aspect, tanHalfFov, width, height
  grid: vec4f,    // n, cm per cell, total years, timeline samples
  cut: vec4f,     // plane normal (xyz), offset in cells
  cutP: vec4f,    // style (0 none, 1 crack, 2 saw), open, fracture amplitude (cells), water enabled
  hinge: vec4f,   // xyz in cells
  rtA0: vec4f, rtA1: vec4f, rtA2: vec4f,   // rows of the world to local rotation of half A
  rtB0: vec4f, rtB1: vec4f, rtB2: vec4f,
  extA: vec4f, extB: vec4f, rust: vec4f, cela: vec4f, host: vec4f,
  amethyst: vec4f, smoky: vec4f,
  bandClear: vec4f, bandMilky: vec4f,
  misc: vec4f,    // silica clear, silica milky, agate depth cm, exposure
  misc2: vec4f,   // sparkle, exterior roughness, time, crystal milkiness
  bg: vec4f,
  calcA: vec4f,    // calcite absorption per cm (rgb), mean refractive index: now also in the optics table (no longer read by the shader)
  calcB: vec4f,    // calcite milkiness (now the optics table), amethyst iron ramp lo and hi, agate cut face gain
  water: vec4f,    // dynamic water (0 baked in the cells, 1 a horizontal surface), level whole, level half A, level half B (world height, cells)
  tilt0: vec4f, tilt1: vec4f, tilt2: vec4f,   // rows of the world to model rotation of a tilted geode (identity when upright)
  heat0: vec4f,   // heat treatment (src/render/heat.ts): amethyst left, smoky left, citrine, prasiolite
  heat1: vec4f, heat2: vec4f,   // citrine and prasiolite absorption per cm per unit of amethyst absorption (rgb)
  fib0: vec4f,    // fibrous calcite: pale (iron poor) colour (rgb), fibre contrast
  fib1: vec4f,    // fibrous calcite: brown (iron rich) colour (rgb), fibre frequency across the fibres per cm
  hl: vec4u,      // highlight (issue 73): material mask, born lo and hi (years, f32 bits), flags (1 on, 2 born range, 4 cavity)
  // optics table, 3 vec4s per mineral (index = mineral of the table, MIN_<ID>): (ior, iorE, milk, model), (sigma rgb, bleachC), (f0 rgb, iron gain of a ferroan calcite)
  optics: array<vec4f, ${MAX_OPTICS_MINERALS * OPTICS_VEC4S}>,
}
@group(0) @binding(0) var<uniform> U: Uniforms;
@group(0) @binding(1) var<storage, read> cells: array<u32>;
@group(0) @binding(2) var<storage, read> bornBuf: array<f32>;
@group(0) @binding(3) var<storage, read> cr: array<f32>;
@group(0) @binding(4) var timelineTex: texture_2d<f32>;
@group(0) @binding(5) var dfTex: texture_3d<f32>;
@group(0) @binding(6) var dfSamp: sampler;

const PI = 3.14159265;
// quartz ordinary index at 450, 550, 650 nm: 1.5525, 1.5460, 1.5421 (the 550 nm one is the quartz row of the optics table, minerals.ts)
const N_WATER = 1.333;
// Calcite: n_o 1.658, n_e 1.486 (sodium D line, mineralogy handbook values quoted from memory, not opened for this repo). The
// renderer refracts with one mean index (look.ts calciteIor, default 1.60 = (2 n_o + n_e) / 3) and skips the doubled image.
// Path in cm of crystal that the light of the milky body is tinted by (window and facet): it scatters out of the whole crystal
// mass, not out of the first 0.45 cm, and Cycles integrates the absorption along such long paths (issue 29).
const MILK_PATH = 2.45;
// Extra path in cm of the tint of the light a cut window sends back: the camera ray runs through the crystal to its base and out
// again, a longer way than the single step of crystalTransmit (hillclimb/log-look.md "Cycles match 3").
const WINDOW_BACK_CM = 2.0;
const DISP_CAL = vec3f(0.006, 0.0, -0.004);   // dispersion around the mean index at 450, 550, 650 nm (estimate)

var<private> gRt0: vec3f;
var<private> gRt1: vec3f;
var<private> gRt2: vec3f;
var<private> gSide: f32;       // +1 half A, -1 half B, 0 whole geode
var<private> gWater: bool;
var<private> gKeyCav: f32;   // 1 inside the cavity (diffuse key swings toward the viewing axis), 0 on the rind and the cut face
var<private> gFib: f32 = 1.0;   // fibre texture factor of the fibrous calcite at the shaded point (agateMedium multiplies the albedo by it)
var<private> gBornBlur: f32;    // born-time half width the agate bands are averaged over (anti-aliasing of fine bands)
var<private> gHl: f32;          // 1 when the shaded point is in the material part of the highlight (U.hl)
var<private> gHlCav: f32;       // 1 when it is a surface seen inside the cavity and the highlight asks for the hollow

// Highlight membership of a shaded point: its material is in the mask (and its born time in the range, when one is set),
// or it is a surface seen inside the cavity and the cavity flag is set. Display only: never feeds back into the colour.
fn hlMark(mat: u32, born: f32, cavity: bool) {
  let flags = U.hl.w;
  let inMat = mat < MAT_N && ((U.hl.x >> mat) & 1u) != 0u;   // MAT_N <= 32 (MAX_MATERIALS)
  let inBorn = (flags & 2u) == 0u || (born >= bitcast<f32>(U.hl.y) && born <= bitcast<f32>(U.hl.z));
  gHl = select(0.0, 1.0, inMat && inBorn);
  gHlCav = select(0.0, 1.0, cavity && (flags & 4u) != 0u);
}

// the tilt of the whole geode (Renderer.setTilt) sits outside the book opening: world = tilt * (half frame)
fn tiltToModel(d: vec3f) -> vec3f { return vec3f(dot(U.tilt0.xyz, d), dot(U.tilt1.xyz, d), dot(U.tilt2.xyz, d)); }
fn tiltToWorld(d: vec3f) -> vec3f { return U.tilt0.xyz * d.x + U.tilt1.xyz * d.y + U.tilt2.xyz * d.z; }
fn toLocal(d0: vec3f) -> vec3f { let d = tiltToModel(d0); return vec3f(dot(gRt0, d), dot(gRt1, d), dot(gRt2, d)); }
fn toWorld(d: vec3f) -> vec3f { return tiltToWorld(gRt0 * d.x + gRt1 * d.y + gRt2 * d.z); }

// ---------- noise ----------
fn h31(p: vec3f) -> f32 {
  var q = fract(p * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}
fn h33(p: vec3f) -> vec3f {
  var q = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn vnoise(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let a = h31(i); let b = h31(i + vec3f(1, 0, 0)); let c = h31(i + vec3f(0, 1, 0)); let d = h31(i + vec3f(1, 1, 0));
  let e = h31(i + vec3f(0, 0, 1)); let g = h31(i + vec3f(1, 0, 1)); let h = h31(i + vec3f(0, 1, 1)); let k = h31(i + vec3f(1, 1, 1));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}
fn fbm3(p: vec3f) -> f32 { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.2 * vnoise(p * 4.1 + 3.3); }

// ---------- studio light (camera relative, procedural) ----------
fn keyW() -> vec3f { return normalize(-U.camR.xyz * 0.5 + U.camU.xyz * 0.85 - U.camF.xyz * 0.45); }
// Direction the diffuse key and its shadow use. A deep cavity lit from 50 degrees off its axis is black on the floor (the
// opening's rim shadows it); a photographed geode is lit into the bowl, so inside the cavity the key moves toward the camera.
fn keyD() -> vec3f { return normalize(mix(keyW(), -U.camF.xyz, 0.4 * gKeyCav)); }
fn fillW() -> vec3f { return normalize(U.camR.xyz * 0.9 + U.camU.xyz * 0.1 - U.camF.xyz * 0.55); }
fn rimW() -> vec3f { return normalize(U.camU.xyz * 0.35 + U.camF.xyz * 0.9 - U.camR.xyz * 0.25); }
fn softbox(d: vec3f, c: vec3f, rad: f32, soft: f32) -> f32 {
  return smoothstep(cos(rad + soft), cos(max(rad - soft, 0.01)), dot(d, c));
}
fn envW(d: vec3f, rough: f32) -> vec3f {
  let up = dot(d, U.camU.xyz);
  var c = mix(vec3f(0.03, 0.031, 0.036), vec3f(0.2, 0.21, 0.235), smoothstep(-0.8, 0.9, up));
  let s = 0.05 + rough * 0.9;
  let k = 1.0 / (1.0 + rough * 5.0);
  c += vec3f(8.0, 7.7, 7.2) * softbox(d, keyW(), 0.42, s) * k;
  c += vec3f(2.6, 2.9, 3.2) * softbox(d, fillW(), 0.5, s) * k;
  c += vec3f(5.0, 5.2, 5.6) * softbox(d, rimW(), 0.25, s) * k;
  return c;
}
fn irradiance(n: vec3f, keyVis: f32, ao: f32) -> vec3f {
  let up = dot(n, U.camU.xyz);
  let amb = mix(vec3f(0.1, 0.1, 0.115), vec3f(0.27, 0.28, 0.31), 0.5 + 0.5 * up) * ao;
  let key = vec3f(1.0, 0.97, 0.92) * (max(dot(n, keyD()), 0.0) * 4.4) * keyVis;
  let fill = vec3f(0.85, 0.92, 1.0) * (max(dot(n, fillW()) * 0.8 + 0.2, 0.0) * 1.6) * mix(ao, 1.0, 0.3);
  let rim = vec3f(1.0) * (max(dot(n, rimW()), 0.0) * 1.0) * ao;
  return amb + key + fill + rim;
}

fn fresnelDiel(cosI: f32, eta: f32) -> f32 { // eta = n_incident / n_transmitted
  let sinT2 = eta * eta * (1.0 - cosI * cosI);
  if (sinT2 >= 1.0) { return 1.0; }
  let cosT = sqrt(1.0 - sinT2);
  let rs = (eta * cosI - cosT) / (eta * cosI + cosT);
  let rp = (cosI - eta * cosT) / (cosI + eta * cosT);
  return 0.5 * (rs * rs + rp * rp);
}

// ---------- grid access ----------
fn dfS(p: vec3f) -> vec4f {
  return textureSampleLevel(dfTex, dfSamp, (p + U.grid.x * 0.5) / U.grid.x, 0.0);
}
fn cellAt(ip: vec3i) -> u32 {
  let n = i32(U.grid.x);
  if (any(ip < vec3i(0)) || any(ip >= vec3i(n))) { return 8u; }
  return cells[u32(ip.x + n * (ip.y + n * ip.z))];
}
fn cellIdx(ip: vec3i) -> u32 {
  let n = i32(U.grid.x);
  return u32(ip.x + n * (ip.y + n * ip.z));
}

// smooth rounded knobs: a domain warped egg carton (no cell boundaries, so no cliffs), in 0..1
fn knobs(p: vec3f) -> f32 {
  let w = p * 3.0 + 2.4 * vec3f(vnoise(p * 0.9), vnoise(p * 0.9 + 11.0), vnoise(p * 0.9 + 23.0));
  return smoothstep(-0.35, 0.75, sin(w.x) * sin(w.y) * sin(w.z));
}
// displacement of the nominal surface in cells: rounded knobs on the rind, a gentle grain on the cavity wall
fn microDisp(p: vec3f, ext: f32) -> f32 {
  if (ext > 0.5) {
    return U.misc2.y * (0.95 * (knobs(p * 0.14) - 0.45) + 0.4 * (knobs(p * 0.33 + 7.0) - 0.4));
  }
  return 0.12 * (vnoise(p * 0.5) - 0.5);
}

fn fracDisp(p: vec3f) -> f32 {
  let n = U.cut.xyz;
  let pp = p - n * dot(p, n);
  return U.cutP.z * ((vnoise(pp * 0.09) - 0.5) * 1.4 + (vnoise(pp * 0.4 + 5.0) - 0.5) * 0.6 + (vnoise(pp * 1.7 + 9.0) - 0.5) * 0.2);
}
// >= 0 inside the kept half space (the distance to the cut surface is |value| when it is near)
fn clipFn(p: vec3f) -> f32 {
  if (gSide == 0.0) { return 1e4; }
  let dn = dot(p, U.cut.xyz) - U.cut.w;
  var d = dn;
  if (U.cutP.x < 1.5) {
    let m = U.cutP.z * 1.3 + 0.5;
    if (abs(dn) < m + 0.5) { d = dn - fracDisp(p); } else { d = dn - sign(dn) * m; }
  }
  return gSide * d;
}
// flat field for occlusion queries (distance to solids, with the cut half space removed)
fn fieldFlat(p: vec3f) -> f32 {
  let s = dfS(p).x;
  if (gSide == 0.0) { return s; }
  return max(s, -(gSide * (dot(p, U.cut.xyz) - U.cut.w)));
}

// ---------- materials ----------
struct MatS { mat: u32, crystal: u32, born: f32 }
fn gatherMat(p: vec3f) -> MatS {
  let q = p + U.grid.x * 0.5 - 0.5;
  let i0 = vec3i(floor(q));
  let f = q - floor(q);
  var acc = array<f32, MAT_N>();
  var bsum = 0.0; var bw = 0.0; var qw = 0.0; var cid = 0u;
  for (var c = 0; c < 8; c++) {
    let o = vec3i(c & 1, (c >> 1) & 1, (c >> 2) & 1);
    let w = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1) * select(1.0 - f.z, f.z, o.z == 1);
    let ip = i0 + o;
    let cv = cellAt(ip);
    let m = cv & 255u;
    acc[m] += w;
    if (isLayer(m) || isCrystalMat(m)) {
      let b = bornBuf[cellIdx(ip)];
      if (b >= 0.0) { bsum += w * b; bw += w; }
    }
    if (isCrystalMat(m) && w > qw) { qw = w; cid = cv >> 8u; }
  }
  var best = 0u; var bv = -1.0;
  for (var m = 0u; m < MAT_N; m++) { if (acc[m] > bv) { bv = acc[m]; best = m; } }
  var r: MatS;
  r.mat = best; r.crystal = cid; r.born = select(-1.0, bsum / max(bw, 1e-4), bw > 1e-4);
  return r;
}

// Same as gatherMat with cubic B-spline weights over 4x4x4 cells: smooth material boundaries (no stair steps).
fn gatherMatSmooth(p: vec3f, solidOnly: bool) -> MatS {
  let q = p + U.grid.x * 0.5 - 0.5;
  let i0 = vec3i(floor(q)) - vec3i(1);
  let t = q - floor(q);
  let t2 = t * t; let t3 = t2 * t;
  let wx = array<f32, 4>((1.0 - t.x) * (1.0 - t.x) * (1.0 - t.x) / 6.0, (3.0 * t3.x - 6.0 * t2.x + 4.0) / 6.0, (-3.0 * t3.x + 3.0 * t2.x + 3.0 * t.x + 1.0) / 6.0, t3.x / 6.0);
  let wy = array<f32, 4>((1.0 - t.y) * (1.0 - t.y) * (1.0 - t.y) / 6.0, (3.0 * t3.y - 6.0 * t2.y + 4.0) / 6.0, (-3.0 * t3.y + 3.0 * t2.y + 3.0 * t.y + 1.0) / 6.0, t3.y / 6.0);
  let wz = array<f32, 4>((1.0 - t.z) * (1.0 - t.z) * (1.0 - t.z) / 6.0, (3.0 * t3.z - 6.0 * t2.z + 4.0) / 6.0, (-3.0 * t3.z + 3.0 * t2.z + 3.0 * t.z + 1.0) / 6.0, t3.z / 6.0);
  var acc = array<f32, MAT_N>();
  var bsum = 0.0; var bw = 0.0; var qw = 0.0; var cid = 0u;
  for (var z = 0; z < 4; z++) { for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) {
    let w = wx[x] * wy[y] * wz[z];
    let ip = i0 + vec3i(x, y, z);
    let cv = cellAt(ip);
    let m = cv & 255u;
    acc[m] += w;
    if (isLayer(m) || isCrystalMat(m)) {
      let b = bornBuf[cellIdx(ip)];
      if (b >= 0.0) { bsum += w * b; bw += w; }
    }
    if (isCrystalMat(m) && w > qw) { qw = w; cid = cv >> 8u; }
  }}}
  var best = 0u; var bv = -1.0;
  for (var m = 0u; m < MAT_N; m++) { if (solidOnly && !isSolid(m)) { continue; } if (acc[m] > bv) { bv = acc[m]; best = m; } }
  var r: MatS;
  r.mat = best; r.crystal = cid; r.born = select(-1.0, bsum / max(bw, 1e-4), bw > 1e-4);
  return r;
}

struct TL { a: vec4f, b: vec4f }
fn timelineAt(born: f32) -> TL {
  let S = i32(U.grid.w);
  let x = clamp(born / U.grid.z, 0.0, 1.0) * f32(S - 1);
  let i0 = i32(floor(x)); let i1 = min(i0 + 1, S - 1); let f = x - floor(x);
  var r: TL;
  r.a = mix(textureLoad(timelineTex, vec2i(i0, 0), 0), textureLoad(timelineTex, vec2i(i1, 0), 0), f);
  r.b = mix(textureLoad(timelineTex, vec2i(i0, 1), 0), textureLoad(timelineTex, vec2i(i1, 1), 0), f);
  return r;
}

// timeline averaged over a small born interval when the bands are finer than a pixel
fn timelineFiltered(born: f32) -> TL {
  let d = gBornBlur;
  if (d <= 0.0) { return timelineAt(born); }
  let a = timelineAt(born - d); let b = timelineAt(born); let c = timelineAt(born + d);
  var r: TL;
  r.a = 0.25 * a.a + 0.5 * b.a + 0.25 * c.a;
  r.b = 0.25 * a.b + 0.5 * b.b + 0.25 * c.b;
  return r;
}

fn isBandMed(m: u32) -> bool { return isBanded(m) || m == M_FIBROUSCALCITE; }
struct Med { alb: vec3f, ss: f32, sa: vec3f }   // albedo, scattering per cm, absorption per cm
fn agateMedium(born: f32, mat: u32) -> Med {
  let tl = timelineFiltered(born);
  var m: Med;
  if (mat == M_FIBROUSCALCITE) {
    // translucent brown fibrous calcite (septarian septa): the colour goes from pale honey to brown with the iron of the fluid at the
    // born time (row 0 Fe, ppm), the pigment and the Mn channel darken it (organic inclusions), the fibre texture gFib modulates it
    let feS = smoothstep(6.0, 75.0, tl.a.z);
    var fa = mix(U.fib0.rgb, U.fib1.rgb, feS);
    fa = mix(fa, fa * vec3f(0.75, 0.5, 0.35), 0.6 * clamp(tl.b.z, 0.0, 1.0));
    let dk = clamp(tl.a.w / 50.0, 0.0, 1.0);
    m.alb = fa * (1.0 - 0.7 * dk) * gFib;
    m.ss = 7.0 + 9.0 * feS + dk * 8.0;
    m.sa = vec3f(0.35, 0.9, 2.4) * (0.25 + feS) + dk * vec3f(4.0);
    return m;
  }
  let milky = smoothstep(U.misc.x, U.misc.y, tl.a.y);
  var alb = mix(U.bandClear.rgb, U.bandMilky.rgb, milky);
  let pig = tl.b.z;
  // iron pigment colour follows the redox state of the fluid: reduced olive, intermediate yellow-brown, oxidised red
  let rx = tl.b.y;
  var iron = mix(vec3f(0.24, 0.3, 0.1), vec3f(0.78, 0.46, 0.08), smoothstep(0.2, 0.5, rx));
  iron = mix(iron, vec3f(0.62, 0.09, 0.04), smoothstep(0.55, 0.85, rx));
  alb = mix(alb, iron, clamp(pig * 1.3, 0.0, 1.0));
  let dark = clamp(tl.a.w / 50.0, 0.0, 1.0);
  alb *= 1.0 - 0.85 * dark;
  m.alb = alb;
  m.ss = mix(1.6, 20.0, milky) * select(1.0, 1.4, mat == M_OPALCT || mat == M_OPALA) * (1.0 - 0.6 * clamp(pig, 0.0, 1.0)) + pig * 3.0 + dark * 8.0;
  m.sa = vec3f(0.08) + pig * (vec3f(1.0) - iron) * 5.0 + dark * vec3f(4.0);
  return m;
}

// Absorption per cm of a crystal, from the crystal's own record (layout.ts, crystal words 12 and 14), not from the timeline at each
// cell's born time: a cell at the edge of the iron ramp used to come out half violet. The record holds the Fe at nucleation (core)
// and the Fe of the fluid the crystal grew from, weighted towards the newest layers (front) and over the whole growth (mean), as
// fractions of 125 ppm (CHEM_FE_MAX_PPM in layout.ts). Fe at a point is the core at the seed grading to the front at the tip along
// the c-axis (amethyst is often strongest toward the tips, presets.md section 1 step 4); the strength then depends on the growth
// sector of the facet that is seen: the rhombohedral r sectors carry the colour, the z sectors are paler (rendering.md 1.2,
// formation.md section 6, citing Lehmann and Moore 1966 and Vasconcelos 1994 via RPC2013; the factors below are estimates).
// 125 ppm is the iron scale of the chemistry word.
// Iron that colours: quartz stays colourless below about 10 ppm Fe and turns amethyst from about 20 ppm (RPC2013, as in
// presets/parana-amethyst.ts), so the colour-centre share ramps in between (fe is the 0..1 share of 125 ppm).
fn amethystFe(fe: f32) -> f32 { return fe * smoothstep(U.calcB.y, max(U.calcB.z, U.calcB.y + 0.0001), fe); }
// sector strength by facet family of crystalShape.ts (0 m prism, 1 r, 2 z, 3 base); weighted by facet area they average to about 1
fn sectorStrength(family: u32) -> f32 { return select(select(select(1.0, 0.45, family == 2u), 1.5, family == 1u), 1.0, family == 3u); }
// iron record of a crystal: (core, front, mean); a crystal without a record (word 14 = 0) keeps its nucleation Fe
fn feRecord(cid: u32) -> vec3f {
  let chem = bitcast<u32>(cr[cid * 16u + 12u]);
  let core = f32(chem & 255u) / 255.0;
  let rec = bitcast<u32>(cr[cid * 16u + 14u]);
  if (rec == 0u) { return vec3f(core); }
  return vec3f(core, f32((rec & 0xffffu) - 1u) / 65534.0, f32((rec >> 16u) - 1u) / 65534.0);
}
// shape id of a crystal (crystals word 3, the shape table of crystalShape.ts); shapeIsQuartz(kind) decides the quartz geometry (sectors, base facet) and the iron model
fn crKind(id: u32) -> u32 { return bitcast<u32>(cr[id * 16u + 3u]); }
// the optics table (minerals.ts Optics, uploaded by the renderer): row of the mineral a shape belongs to
// (read through unrolled selects over constant indices: a dynamically indexed uniform array compiled to different float rounding at a few pixels)
${optAccessors(minerals.length)}
${sigmaFn(minerals.length)}
fn crModel(kind: u32) -> u32 { return u32(optA(kind).w); }
fn crIor(kind: u32) -> f32 { return optA(kind).x; }
// diffuse body scatter of the flaws of a crystal; the 'amethyst' model bleaches it where the absorption (sigma.g) is strong
fn crMilk(kind: u32, sigmaG: f32) -> f32 {
  return optA(kind).z * select(1.0, mix(1.0, optB(kind).w, smoothstep(0.1, 1.2, sigmaG)), crModel(kind) == OPT_AMETHYST);
}
// path in cm the light of the milky body is tinted by: the calcite and other non-quartz bodies use a shorter one
fn crMilkPath(kind: u32) -> f32 { let m = crModel(kind); return select(2.5, MILK_PATH, m == OPT_AMETHYST || m == OPT_CLEAR); }
// absorption from the table (not the iron driven 'amethyst' model); calcite is a little different per crystal: pale honey, weak absorption of blue
// Ferroan calcite (Hendry 2006: the iron poor spar is white, the ferroan spar yellow): a row with an iron gain g (optics row, third vec4 w,
// look.ts calciteFeGain) scales the table absorption from (1 - g) at no iron to 1 at 0.5 of the Fe scale (62 ppm, smoothstep from 10 ppm),
// by the Fe of the layer at the point (the caller passes the front Fe at the surface and the nucleation Fe deep inside, as quartz does). g = 0 multiplies by exactly 1, so every other look is unchanged.
fn tableSigma(cid: u32, fe: f32) -> vec3f {
  let kind = crKind(cid);
  let g = optC(kind).w;
  let tint = 1.0 - g * (1.0 - smoothstep(0.08, 0.5, fe));
  return sigmaOfMineral(shapeMineral(kind), (0.7 + 0.6 * h33(vec3f(f32(cid), 3.1, 7.7)).x) * tint);
}
fn quartzSigmaFe(cid: u32, fe: f32, sector: f32) -> vec3f {
  let chem = bitcast<u32>(cr[cid * 16u + 12u]);
  let al = f32((chem >> 8u) & 255u) / 255.0; let dose = f32(chem >> 24u) / 255.0;
  // heat treatment (heat.ts): the violet and the smoky fade, and the Fe the amethyst had turns the stone yellow or green
  let am = amethystFe(fe) * sector * dose * U.amethyst.w;
  return U.amethyst.rgb * (am * U.heat0.x) + U.smoky.rgb * (al * dose * U.smoky.w * U.heat0.y)
    + (U.heat1.rgb * U.heat0.z + U.heat2.rgb * U.heat0.w) * am;
}
// family of the facet that bounds a point of a quartz crystal (the face with the highest gauge), for sectorStrength
fn crystalFamilyAt(cid: u32, p: vec3f) -> u32 {
  let ro = quatRotateInv(crQuat(cid), p + U.grid.x * 0.5 - crSeed(cid));
  let sz = crSizes(cid);
  var g = -1e30; var fam = 0u;
  for (var i = 0u; i < QZ_FACES; i++) {
    let v = dot(QZ_N[i], ro) - qzSupport(QZ_FAMILY[i], sz);
    if (v > g) { g = v; fam = QZ_FAMILY[i]; }
  }
  return fam;
}
// absorption at a point p of a crystal seen through a facet of family fam (use 3 for no particular facet). A crystal grows outward
// from its seed, so the layer at a point is the older the deeper the point lies below the crystal surface: the surface shows the
// front Fe, the seed region the Fe at nucleation. The strength is raised at the tip (towards +c) and lowered along the prism.
fn crystalSigma(cid: u32, p: vec3f, fam: u32) -> vec3f {
  let rec = feRecord(cid);
  let sz = crSizes(cid);
  if (!shapeIsQuartz(crKind(cid))) {
    let rc = quatRotateInv(crQuat(cid), p + U.grid.x * 0.5 - crSeed(cid));
    let dp = max(-crystalGauge(crKind(cid), rc, sz), 0.0);
    return tableSigma(cid, mix(rec.y, rec.x, smoothstep(0.0, 0.8 * max(sz.x, 0.5), dp)));
  }
  let ro = quatRotateInv(crQuat(cid), p + U.grid.x * 0.5 - crSeed(cid));
  let depth = max(-qzGauge(ro, sz), 0.0);
  let age = smoothstep(0.0, 0.8 * max(sz.x, 0.5), depth);
  let tip = clamp(ro.z / (1.6 * max(sz.z, 0.5)), 0.0, 1.0);
  return quartzSigmaFe(cid, mix(rec.y, rec.x, age), sectorStrength(fam) * mix(0.8, 1.25, tip));
}
// cell surfaces (crystals too small for an exact polyhedron): the crystal as a whole, tip-weighted, all sectors alike
fn crystalSigmaFlat(cid: u32) -> vec3f {
  let rec = feRecord(cid);
  if (!shapeIsQuartz(crKind(cid))) { return tableSigma(cid, mix(rec.z, rec.y, 0.5)); }
  return quartzSigmaFe(cid, mix(rec.z, rec.y, 0.5), 1.0);
}

// ---------- occlusion ----------
fn ambientOcc(p: vec3f, n: vec3f) -> f32 {
  var occ = 0.0; var wsum = 0.0;
  for (var i = 0; i < 5; i++) {
    let d = 1.0 + 3.2 * f32(i) * f32(i) * 0.5 + 2.0 * f32(i);
    let phi = fieldFlat(p + n * d);
    let w = 1.0 / (1.0 + 0.6 * f32(i));
    occ += w * clamp((d - max(phi, 0.0)) / d, 0.0, 1.0);
    wsum += w;
  }
  return clamp(1.0 - 1.15 * occ / wsum, 0.04, 1.0);
}
fn softShadow(p: vec3f, l: vec3f) -> f32 {
  var res = 1.0; var t = 0.6;
  for (var i = 0; i < 28; i++) {
    let phi = fieldFlat(p + l * t);
    if (phi < 0.02) { return 0.0; }
    res = min(res, 2.4 * phi / t);
    t += clamp(phi * 0.9, 0.4, 7.0);
    if (t > 90.0) { break; }
  }
  return smoothstep(0.0, 1.0, res);
}
// how open the view is in direction d (0 blocked, 1 free)
fn visDir(p: vec3f, d: vec3f) -> f32 {
  var v = 1.0;
  for (var i = 0; i < 4; i++) {
    let t = 1.5 + 3.5 * f32(i * i) * 0.6 + 2.0 * f32(i);
    let phi = fieldFlat(p + d * t);
    v = min(v, clamp(phi / (0.45 * t), 0.0, 1.0));
  }
  return v;
}

// Long range version of visDir for rays that leave a crystal (issue 29): a ray from the inside of a half geode only sees the
// studio when nothing blocks it for the whole 60 cells or so to the opening; visDir stops at about 26 cells, so the wall of a
// cavity 40 cells away counted as open sky.
fn visFar(p: vec3f, d: vec3f) -> f32 {
  var v = 1.0;
  for (var i = 0; i < 4; i++) {
    let t = 4.0 + 7.0 * f32(i) + 3.0 * f32(i * i * i);
    v = min(v, clamp(fieldFlat(p + d * t) / (0.3 * t), 0.0, 1.0));
  }
  return v;
}

// ---------- crystals ----------
fn crSeed(id: u32) -> vec3f { let b = id * 16u; return vec3f(cr[b], cr[b + 1u], cr[b + 2u]); }
fn crQuat(id: u32) -> vec4f { let b = id * 16u; return vec4f(cr[b + 4u], cr[b + 5u], cr[b + 6u], cr[b + 7u]); }
fn crSizes(id: u32) -> vec3f { let b = id * 16u; return vec3f(cr[b + 8u], cr[b + 9u], cr[b + 10u]); }

// exact entry (t, n, cid), the same against polyhedra grown by 0.9 cell (tg, ng, cidg), the deepest crystal the ray starts
// inside (insideId), and for a saw plane the deepest crystal the ray is inside where it crosses the plane (wid, at tw)
struct CT { t: f32, n: vec3f, cid: u32, cnt: i32, inside: bool, insideId: u32, tg: f32, ng: vec3f, cidg: u32, wid: u32, tw: f32 }
// nearest crystal polyhedron entry along the ray, among the crystals owning cells next to p. tp: distance to the saw plane
// ahead (1e30 when there is none).
fn crystalTest(p: vec3f, rd: vec3f, tp: f32) -> CT {
  var r: CT; r.t = 1e30; r.cid = 0u; r.n = vec3f(0.0); r.cnt = 0; r.inside = false; r.insideId = 0u;
  r.tg = 1e30; r.ng = vec3f(0.0); r.cidg = 0u; r.wid = 0u; r.tw = tp;
  let ic = vec3i(floor(p + U.grid.x * 0.5));
  var ids = array<u32, 10>(0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u);
  var cnt = 0;
  for (var dz = -1; dz <= 1; dz++) { for (var dy = -1; dy <= 1; dy++) { for (var dx = -1; dx <= 1; dx++) {
    let cv = cellAt(ic + vec3i(dx, dy, dz));
    let mc = cv & 255u;
    if (!isCrystalMat(mc)) { continue; }
    let id = cv >> 8u;
    if (id == 0u) { continue; }
    var seen = false;
    for (var k = 0; k < cnt; k++) { if (ids[k] == id) { seen = true; } }
    if (!seen && cnt < 10) { ids[cnt] = id; cnt++; }
  }}}
  r.cnt = cnt;
  let pg = p + U.grid.x * 0.5;
  var gIn = 1e30; var gWin = 1e30;
  for (var k = 0; k < cnt; k++) {
    let id = ids[k];
    let q = crQuat(id);
    let ro = quatRotateInv(q, pg - crSeed(id));
    let rdc = quatRotateInv(q, rd);
    let sz = crSizes(id);
    let kind = crKind(id);
    let h = crystalRayN(kind, ro, rdc, sz);
    if (h.x < h.y && h.y > 0.0) {
      // like the simulation, the deepest gauge owns a point two polyhedra share
      if (h.x <= 0.0) { let g = crystalGauge(kind, ro, sz); if (g < gIn) { gIn = g; r.inside = true; r.insideId = id; } }
      if (h.x > -2.5 && h.x < r.t) {
        r.t = h.x; r.cid = id;   // raw entry distance, negative when the ray starts inside
        r.n = quatRotate(q, crystalFaceNormal(kind, u32(h.z)));
      }
      if (tp < 1e29 && h.x < tp && h.y > tp) { let g = crystalGauge(kind, ro + rdc * tp, sz); if (g < gWin) { gWin = g; r.wid = id; } }
    }
    let hg = crystalRayN(kind, ro, rdc, sz + vec3f(0.9));
    if (hg.x < hg.y && hg.y > 0.0 && hg.x > -2.5 && hg.x < r.tg) {
      r.tg = hg.x; r.cidg = id; r.ng = quatRotate(q, crystalFaceNormal(kind, u32(hg.z)));
    }
  }
  return r;
}

// true when the cells around a point on a saw plane (taken a little into the kept half) are all quartz, calcite or void: a
// crystal may claim such a point from its exact polyhedron, but not a point on the chalcedony skin or the rock, which
// the base of a crystal polyhedron reaches into.
fn windowOk(q0: vec3f) -> bool {
  let q = q0 + U.grid.x * 0.5 - 0.5;
  let i0 = vec3i(floor(q));
  for (var c = 0; c < 8; c++) {
    let m = cellAt(i0 + vec3i(c & 1, (c >> 1) & 1, (c >> 2) & 1)) & 255u;
    if (isSolid(m) && !isCrystalMat(m)) { return false; }
  }
  return true;
}

// ---------- marching ----------
struct Hit { kind: u32, t: f32, p: vec3f, n: vec3f, cid: u32 }
// kinds: 0 miss, 1 solid surface (rock, agate, cut face), 2 water surface, 3 crystal facet

fn waterNormal(p: vec3f) -> vec3f {
  let e = 1.0;
  let g = vec3f(
    dfS(p + vec3f(e, 0, 0)).z - dfS(p - vec3f(e, 0, 0)).z,
    dfS(p + vec3f(0, e, 0)).z - dfS(p - vec3f(0, e, 0)).z,
    dfS(p + vec3f(0, 0, e)).z - dfS(p - vec3f(0, 0, e)).z);
  let l = length(g);
  if (l < 1e-3) { return vec3f(0.0, 1.0, 0.0); }
  return -g / l; // points toward the air
}

// World height (cells) of a point of the current half frame.
fn worldHeight(p: vec3f) -> f32 { return tiltToWorld(U.hinge.xyz).y + toWorld(p - U.hinge.xyz).y; }
fn waterLevel() -> f32 { return select(select(U.water.z, U.water.w, gSide < 0.0), U.water.y, gSide == 0.0); }
// 1 when the void sample s at p is water. Mode 0 reads the Fluid cells of the simulation. Mode 1 puts water in the cavity
// below a horizontal world plane (tilt and draining); only the kept side of a cut holds any.
fn waterAt(p: vec3f, s: vec4f) -> u32 {
  if (U.water.x < 0.5) { return select(0u, 1u, s.z > 0.5); }
  if (s.w < 0.5) { return 0u; }
  if (gSide != 0.0 && gSide * (dot(p, U.cut.xyz) - U.cut.w) < 0.0) { return 0u; }
  return select(0u, 1u, worldHeight(p) < waterLevel());
}
// Normal of a water surface point: the field gradient for baked water; the level plane (world up) or the section of the cut
// (a flat window into the water) for dynamic water, whichever the point is closer to.
fn waterNormalAt(p: vec3f) -> vec3f {
  if (U.water.x < 0.5) { return waterNormal(p); }
  if (gSide != 0.0 && abs(dot(p, U.cut.xyz) - U.cut.w) < abs(worldHeight(p) - waterLevel())) { return -gSide * U.cut.xyz; }
  return toLocal(vec3f(0.0, 1.0, 0.0));
}

fn traceHalf(ro: vec3f, rd: vec3f, medium0: u32, tStart: f32) -> Hit {
  var h: Hit; h.kind = 0u; h.t = 1e30; h.cid = 0u; h.n = vec3f(0.0); h.p = ro;
  let hb = U.grid.x * 0.5 - 0.6;
  let rdi = 1.0 / (rd + select(vec3f(0.0), vec3f(1e-9), abs(rd) < vec3f(1e-9)));
  let ta = (vec3f(-hb) - ro) * rdi; let tb = (vec3f(hb) - ro) * rdi;
  let tmn = min(ta, tb); let tmx = max(ta, tb);
  let tEnter = max(max(tmn.x, max(tmn.y, tmn.z)), tStart);
  let tExit = min(tmx.x, min(tmx.y, tmx.z));
  if (tExit <= tEnter) { return h; }
  var t = tEnter; var tPrev = t;
  var wState = medium0;
  var crystT = 1e30; var crystN = vec3f(0.0); var crystId = 0u;
  var nextCheck = t;
  for (var i = 0; i < 220; i++) {
    if (t > tExit) { break; }
    if (t >= crystT) {
      h.t = crystT; h.p = ro + rd * crystT; h.cid = crystId;
      if (dot(crystN, crystN) < 0.5) { h.kind = 1u; return h; }   // the saw plane through a crystal: a window (zero normal)
      h.kind = 3u; h.n = crystN; return h;
    }
    let p = ro + rd * t;
    let s = dfS(p);
    if (gWater) {
      // Only void samples can be water: the flag of a solid cell is that of the nearest void cell, and a long step through
      // the removed half of a cut (or any step ending inside a wall) would read it as a water surface at the wall, drawn
      // with the terraced normal of a 0/1 field (the moire rings and speckle of the growing view). Walls are found below.
      let w = select(wState, waterAt(p, s), s.x > 0.0);
      if (w != wState) {
        var a = tPrev; var b = t;
        for (var k = 0; k < 7; k++) {
          let m = 0.5 * (a + b);
          let sm = dfS(ro + rd * m);
          let wm = select(wState, waterAt(ro + rd * m, sm), sm.x > 0.0);
          if (wm == wState) { a = m; } else { b = m; }
        }
        h.kind = 2u; h.t = b; h.p = ro + rd * b; h.n = waterNormalAt(h.p);
        return h;
      }
    }
    var phi = s.x;
    if (phi < 2.5) { phi -= microDisp(p, s.y); }
    if (phi < 1.5 && t >= nextCheck) {
      // distance to the saw plane ahead, when the ray is about to cross it into the kept half
      var tp = 1e30;
      if (gSide != 0.0 && U.cutP.x > 1.5) {
        let dn = gSide * dot(rd, U.cut.xyz);
        if (dn > 1e-4) { let tt = -gSide * (dot(p, U.cut.xyz) - U.cut.w) / dn; if (tt > 0.0) { tp = tt; } }
      }
      let ct = crystalTest(p, rd, tp);
      if (ct.cid != 0u && ct.t > 0.0 && ct.t + t < crystT) {
        let hp = ro + rd * (t + ct.t);
        if (clipFn(hp) > -0.25) { crystT = t + ct.t; crystN = ct.n; crystId = ct.cid; }
      }
      if (ct.wid != 0u && t + ct.tw < crystT && windowOk(ro + rd * (t + ct.tw) - gSide * 0.3 * U.cut.xyz)) {
        crystT = t + ct.tw; crystN = vec3f(0.0); crystId = ct.wid;
      }
      nextCheck = t + 0.7;
    }
    let c = clipFn(p);
    let F = max(phi, -c);
    if (F < 0.02 + 0.0007 * t) {
      // a surface made of crystal cells: the exact polyhedra have the last word
      let atCut = gSide != 0.0 && (-c) >= phi - 0.1;
      let ct = crystalTest(p, rd, 1e30);
      if (atCut) {
        // a saw or fracture plane: a crystal claims the point from its exact polyhedron when the cells around it are only
        // quartz, calcite or void (windowOk); on other cells the cell majority decides, so the chalcedony skin stays a cut face
        let nOut = -gSide * U.cut.xyz;
        let q = p - nOut * 0.3;
        if (ct.inside && windowOk(q)) { h.kind = 1u; h.t = t; h.p = p; h.cid = ct.insideId; return h; }
        let mq = gatherMat(q).mat;
        if (isCrystalMat(mq)) {
          t += 0.45; nextCheck = t; crystT = 1e30;
          continue;
        }
        h.kind = 1u; h.t = t; h.p = p; return h;
      }
      if (ct.cnt > 0) {
        var tc = crystT; var nc = crystN; var ic = crystId;
        let tcand = t + max(ct.t, 0.0);
        if (ct.cid != 0u && tcand < tc && clipFn(ro + rd * (t + ct.t)) > -0.25) { tc = tcand; nc = ct.n; ic = ct.cid; }
        if (tc < t + 3.0) {
          h.kind = 3u; h.t = tc; h.p = ro + rd * tc; h.n = nc; h.cid = ic; return h;
        }
        // No polyhedron on the ray. The contact is on the voxel surface of the distance field, which is blurred and can sit
        // a little outside the exact crystals (a crystal owns every cell whose centre is inside its polyhedron, so its cells
        // stay inside the polyhedron grown by half a cell diagonal, about 0.87). So: a contact on quartz cells gets a second
        // test against the grown polyhedra, and a contact on any other solid (calcite, agate or rock next to quartz) is a
        // wall. Stepping on into the solid instead (the old rule) ended deep inside it as a wall hit with no light: black holes.
        let nW = gradPhi(p);
        let mw = gatherMat(p - nW * 0.6).mat;
        if (isCrystalMat(mw)) {
          let tg = t + max(ct.tg, 0.0);
          if (ct.cidg != 0u && ct.tg < 2.5 && clipFn(ro + rd * tg) > -0.25) {
            h.kind = 3u; h.t = tg; h.p = ro + rd * tg; h.n = ct.ng; h.cid = ct.cidg; return h;
          }
        }
      }
      h.kind = 1u; h.t = t; h.p = p; return h;
    }
    tPrev = t;
    t += max(F * 0.8, 0.012);
    t = min(t, crystT);
  }
  return h;
}

fn phiDisp(p: vec3f) -> f32 {
  let s = dfS(p);
  return s.x - microDisp(p, s.y);
}
fn gradPhi(p: vec3f) -> vec3f {
  let e = 0.45;
  let k0 = vec3f(1.0, -1.0, -1.0); let k1 = vec3f(-1.0, -1.0, 1.0); let k2 = vec3f(-1.0, 1.0, -1.0); let k3 = vec3f(1.0, 1.0, 1.0);
  return normalize(k0 * phiDisp(p + k0 * e) + k1 * phiDisp(p + k1 * e) + k2 * phiDisp(p + k2 * e) + k3 * phiDisp(p + k3 * e));
}

// ---------- shading ----------
fn exteriorAlbedo(p: vec3f) -> vec3f {
  let n1 = vnoise(p * 0.045);
  let kn = knobs(p * 0.14);
  var c = mix(U.extA.rgb, U.extB.rgb, smoothstep(0.25, 0.75, n1));
  c *= mix(0.55, 1.12, kn);                       // dirt settles between the knobs
  let pit = smoothstep(0.8, 0.97, knobs(p * 0.7 + 3.0) * (1.0 - kn * 0.5));
  c = mix(c, c * 0.35, pit * 0.7);                // small dark pits
  let rustM = smoothstep(0.5, 0.8, vnoise(p * 0.07 + 9.0));
  c = mix(c, U.rust.rgb, rustM * 0.3 * (0.4 + kn));
  let chalk = smoothstep(0.62, 0.85, vnoise(p * 0.09 + 21.0));
  c = mix(c, vec3f(0.62, 0.58, 0.5), chalk * 0.35 * kn);
  return c;
}
fn bumpNormal(p: vec3f, n: vec3f, amt: f32) -> vec3f {
  let e = 0.35;
  let g = vec3f(
    fbm3((p + vec3f(e, 0, 0)) * 0.5) - fbm3((p - vec3f(e, 0, 0)) * 0.5),
    fbm3((p + vec3f(0, e, 0)) * 0.5) - fbm3((p - vec3f(0, e, 0)) * 0.5),
    fbm3((p + vec3f(0, 0, e)) * 0.5) - fbm3((p - vec3f(0, 0, e)) * 0.5));
  let gt = g - n * dot(g, n);
  return normalize(n - gt * amt);
}

// How open the line from a cavity point to the cut opening is, at long range (0 blocked, 1 free). ambientOcc reaches about 35
// cells and sees the blurred field; light reaches the inside of a half geode only through the cut, so a point deep behind the
// crystals of the far wall must be darker than one near the rim (issue 29). Whole geodes (no cut) have no opening: 1.
fn openToCut(p: vec3f) -> f32 {
  if (gSide == 0.0) { return 1.0; }
  let d = -gSide * U.cut.xyz;
  var v = 1.0;
  for (var i = 0; i < 4; i++) {
    let t = 6.0 + 18.0 * f32(i);
    v = min(v, clamp(fieldFlat(p + d * t) / (0.3 * t), 0.0, 1.0));
  }
  return v;
}
struct Lit { E: vec3f, keyVis: f32, ao: f32 }
fn lightAt(p: vec3f, n: vec3f, withShadow: bool) -> Lit {
  var l: Lit;
  let pn = p + n * 1.3;
  l.ao = ambientOcc(pn, n);
  if (gKeyCav > 0.5) { l.ao *= openToCut(pn); }
  l.keyVis = 1.0;
  if (withShadow) { l.keyVis = softShadow(pn, toLocal(keyD())); }
  l.E = irradiance(toWorld(n), l.keyVis, l.ao);
  return l;
}

fn specularTerm(p: vec3f, n: vec3f, rd: vec3f, rough: f32, f0: f32, lit: Lit) -> vec3f {
  let cosI = clamp(-dot(rd, n), 0.0, 1.0);
  let F = f0 + (1.0 - f0) * pow(1.0 - cosI, 5.0);
  let r = reflect(rd, n);
  let vis = visDir(p + n * 0.7, r);
  let occ = vis * mix(lit.ao, 1.0, 0.5 * lit.keyVis);
  return envW(toWorld(r), rough) * F * occ;
}

// Two-flux (Kubelka-Munk) layer of thickness d cm: scattering per cm S, and the absorption that makes a thick layer reflect
// the band colour R_inf (K / S = (1 - R_inf)^2 / (2 R_inf)), so a thick band keeps its look colour and a thin one lets what lies
// under it through, as in Cycles (docs/blender-reference.md item 5). Returns (R, T) per channel packed as two vec3f.
struct KM { r: vec3f, t: vec3f }
fn kmLayer(rInf: vec3f, S: f32, d: f32) -> KM {
  let ri = clamp(rInf, vec3f(0.01), vec3f(0.98));
  let a = 1.0 + (1.0 - ri) * (1.0 - ri) / (2.0 * ri);
  let b = sqrt(a * a - 1.0);
  let x = b * S * d;
  let sh = sinh(x); let ch = cosh(x);
  var k: KM;
  let den = a * sh + b * ch;
  k.r = sh / den;
  k.t = b / den;
  return k;
}

fn shadeCutFace(p: vec3f, nOut: vec3f, rd: vec3f, nMed: f32, cutCrystal0: u32, h_t: f32) -> vec3f {
  let crack = U.cutP.x < 1.5;
  var n = nOut;
  var rough = 0.03;
  if (crack) {
    // conchoidal fracture: slope from the displacement field plus fine grain
    let e = 0.5;
    let g = vec3f(fracDisp(p + vec3f(e, 0, 0)) - fracDisp(p - vec3f(e, 0, 0)), fracDisp(p + vec3f(0, e, 0)) - fracDisp(p - vec3f(0, e, 0)), fracDisp(p + vec3f(0, 0, e)) - fracDisp(p - vec3f(0, 0, e)));
    let gt = g - U.cut.xyz * dot(g, U.cut.xyz);
    n = normalize(nOut - gSide * gt * 0.9);
    n = bumpNormal(p * 1.7, n, 0.55);
    rough = 0.35;
  }
  let sm = gatherMatSmooth(p - nOut * 0.3, false);
  // a gap of the cut plane between crystal windows (void cells under the plane, the march reached the blurred field surface):
  // crystals overlap there, so it is a window of the neighbouring crystal, not host rock (the brown patches of the cavity)
  let inGap = isVoid(sm.mat);
  var cutCrystal = cutCrystal0;
  if (cutCrystal == 0u && inGap) { cutCrystal = sm.crystal; }
  if (U.hl.w != 0u) { hlMark(select(sm.mat, shapeMaterial(crKind(cutCrystal)), cutCrystal != 0u), sm.born, false); }
  let lit = lightAt(p, n, true);
  let E = lit.E / PI;
  var col = vec3f(0.0);
  var f0 = 0.04;
  let cmCell = U.grid.y;
  if (cutCrystal != 0u) {
    // the cut runs through a crystal: a flat window into it
    let cosI = clamp(-dot(rd, n), 0.02, 1.0);
    let Fw = fresnelDiel(cosI, nMed / crIor(crKind(cutCrystal)));
    let sg = crystalSigma(cutCrystal, p, 3u);
    // milky body of the window: the same haze knob as the facets (look.ts crystalMilk), amethyst zones keep a third
    let haze = crMilk(crKind(cutCrystal), sg.g);
    let body = exp(-sg * MILK_PATH) * haze * lit.E / PI;
    if (crModel(crKind(cutCrystal)) == OPT_OPAQUE_METAL) {
      // an opaque metal has no window: the sawn plane is a dull polished face of its colour
      return metalF0(crKind(cutCrystal)) * lit.E / PI * 0.4 + specularTerm(p, n, rd, 0.25, 0.045, lit) * select(1.0, 0.6, crack);
    }
    let win = crystalTransmit(p - n * 0.05, n, rd, nMed, cutCrystal, lit, sg);
    return body + win * exp(-sg * WINDOW_BACK_CM) + specularTerm(p, n, rd, rough, 0.045, lit) * select(1.0, 0.6, crack);
  }
  // band anti-aliasing: how much born time one pixel covers on this face
  let t1 = normalize(cross(n, select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(n.y) < 0.9)));
  let t2 = cross(n, t1);
  let e = 0.7;
  let b1 = gatherMat(p + t1 * e).born - gatherMat(p - t1 * e).born;
  let b2 = gatherMat(p + t2 * e).born - gatherMat(p - t2 * e).born;
  let footprint = h_t * 2.0 * U.proj.y / U.proj.w;
  let bornPerCell = max(abs(b1), abs(b2)) / (2.0 * e);
  gBornBlur = select(0.0, 0.5 * footprint * bornPerCell, isBandMed(sm.mat));
  // fibrous calcite: the fibres stand normal to the crack wall, which is the direction born time rises (the filling grows from the
  // wall inward), so the gradient of born in the cut plane (b1, b2 above) is the fibre direction; a noise stretched along it gives
  // the streaks (a continuous frame: where the gradient vanishes, at the median line of a septum, the streaks fade)
  gFib = 1.0;
  if (sm.mat == M_FIBROUSCALCITE) {
    let gb = t1 * b1 + t2 * b2;
    let gl = length(gb);
    let fd = select(t1, gb / max(gl, 1e-6), gl > 1e-6);
    let fp = cross(n, fd);
    let q = vec3f(dot(p, fp), dot(p, fd) * 0.07, dot(p, n)) * (U.grid.y * U.fib1.w);
    let fn1 = 0.6 * vnoise(q) + 0.4 * vnoise(q * vec3f(2.7, 2.7, 1.0) + 5.3);
    gFib = 1.0 + U.fib0.w * (fn1 - 0.5) * 2.0 * smoothstep(0.0, 0.004, gl / U.grid.z);
  }
  let dirIn = refract(rd, n, 1.0 / 1.53);
  let din = select(normalize(dirIn), -n, dot(dirIn, dirIn) < 0.1);
  if (isLayer(sm.mat) || isCrystalMat(sm.mat)) {
    let steps = 7;
    let totalCm = select(U.misc.z, U.misc.z * 0.5, sm.mat == M_CELADONITE);
    let dtCm = totalCm / f32(steps);
    let dtCells = dtCm / cmCell;
    // layers from the surface down (R, T per step), then composed from the deepest up: R = R_i + T_i^2 R_below / (1 - R_i R_below)
    var Rl = array<vec3f, 7>(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
    var Tl = array<vec3f, 7>(vec3f(1.0), vec3f(1.0), vec3f(1.0), vec3f(1.0), vec3f(1.0), vec3f(1.0), vec3f(1.0));
    var below = 0.1 * U.bandClear.rgb;
    var used = 0;
    for (var i = 0; i < steps; i++) {
      let q = p + din * (f32(i) + 0.5) * dtCells;
      let m = gatherMatSmooth(q, false);
      var rInf: vec3f; var ss: f32;
      if (isBandMed(m.mat)) {
        let med = agateMedium(m.born, m.mat);
        rInf = med.alb; ss = med.ss;
      } else if (m.mat == M_CELADONITE) {
        rInf = U.cela.rgb; ss = 60.0;
      } else if (isCrystalMat(m.mat)) {
        let sg = select(vec3f(0.02), crystalSigmaFlat(m.crystal), m.mat == M_QUARTZ);
        rInf = vec3f(0.95) * exp(-sg * 0.7); ss = select(4.0, 14.0, crack);
      } else {
        // host rock or void: opaque backing
        below = U.host.rgb * (0.6 + 0.8 * fbm3(q * 0.4)) * 0.9;
        break;
      }
      let k = kmLayer(rInf, ss, dtCm);
      Rl[i] = k.r; Tl[i] = k.t;
      used = i + 1;
    }
    var R = below;
    for (var i = used - 1; i >= 0; i--) {
      R = Rl[i] + Tl[i] * Tl[i] * R / max(vec3f(1.0) - Rl[i] * R, vec3f(0.02));
    }
    let rad = R * E * select(1.0, U.calcB.w, isBanded(sm.mat));
    col = rad;
    f0 = select(0.045, 0.04, sm.mat == M_QUARTZ);
  } else {
    // host rock (or anything else): a matte speckled rock
    let sp = fbm3(p * 0.7);
    let speck = smoothstep(0.55, 0.8, vnoise(p * 0.5 + 2.0));
    var a = U.host.rgb * (0.55 + 0.9 * sp);
    a = mix(a, a * 0.35, speck * 0.6);
    if (inGap) { a = vec3f(0.03); }
    col = a * E;
    f0 = 0.03;
    rough = select(0.7, 0.8, crack);
  }
  col += specularTerm(p, n, rd, rough, f0, lit) * select(1.0, 0.6, crack);
  return col;
}

// Colour seen through a calcite layer along d: the first non-calcite cell within about 8 cells (amethyst body, agate,
// celadonite or rock), dimmed by a pale honey tint per cm of calcite (estimate). Void behind thin calcite reads dark.
fn calciteUnder(p0: vec3f, d0: vec3f) -> vec3f {
  let d = select(normalize(d0), d0, dot(d0, d0) < 0.1);
  var q = p0;
  var under = vec3f(0.75);
  var depth = 0.0;
  for (var i = 0; i < 16; i++) {
    q += d * 0.5; depth += 0.5;
    let cv = cellAt(vec3i(floor(q + U.grid.x * 0.5)));
    let m = cv & 255u;
    if (m == M_CALCITE) { continue; }
    if (m == M_QUARTZ) { under = exp(-crystalSigmaFlat(cv >> 8u) * 0.8) * 0.6; }
    else if (isBandMed(m)) { under = agateMedium(bornBuf[cellIdx(vec3i(floor(q + U.grid.x * 0.5)))], m).alb; }
    else if (m == M_CELADONITE) { under = U.cela.rgb; }
    else if (m == M_HOST) { under = U.host.rgb; }
    else { under = vec3f(0.12); }
    break;
  }
  return under * exp(-vec3f(0.05, 0.12, 0.3) * depth * U.grid.y) * 0.9;
}

fn shadeCavityWall(p: vec3f, n: vec3f, rd: vec3f, nMed: f32) -> vec3f {
  let sm = gatherMatSmooth(p - n * 0.6, true);
  if (U.hl.w != 0u) { hlMark(sm.mat, sm.born, true); }
  let lit = lightAt(p, n, true);
  var alb = vec3f(0.8);
  var f0 = 0.04;
  var rough = 0.25;
  if (isBanded(sm.mat)) {
    let med = agateMedium(sm.born, sm.mat);
    alb = mix(med.alb, vec3f(0.85), 0.35 + 0.4 * smoothstep(0.0, 10.0, med.ss));
  } else if (sm.mat == M_FIBROUSCALCITE) {
    // a septum wall seen from an open cavity: the fibres end on the surface (they stand normal to it), so the texture is a fine
    // grain of fibre ends; translucent brown calcite takes light in and glows warm, and the fibre ends give a silky sheen
    gFib = 1.0 + U.fib0.w * (vnoise(p * (U.grid.y * U.fib1.w * 1.6)) - 0.5) * 2.0;
    let med = agateMedium(sm.born, sm.mat);
    alb = mix(med.alb, vec3f(0.7, 0.45, 0.2), 0.15);
    rough = 0.15;
    f0 = 0.05;
  } else if (sm.mat == M_QUARTZ) {
    // a quartz cell that belongs to no crystal has no iron record: neutral colourless to milky quartz, never a part-violet cell
    alb = select(mix(vec3f(0.75), exp(-crystalSigmaFlat(sm.crystal) * 0.8), 0.8), vec3f(0.8, 0.79, 0.78), sm.crystal == 0u);
    rough = 0.1;
  } else if (sm.mat == M_CELADONITE) {
    alb = U.cela.rgb;
  } else if (sm.mat == M_CALCITE) {
    // Calcite cells the exact polyhedra did not claim (blur gaps, crystals smaller than a cell) stay a cell surface. Real late
    // calcite is clear to pale honey and transparent, so look through it (refracted, n about 1.6) to the first other material and let that colour show through.
    alb = calciteUnder(p - n * 0.3, refract(rd, n, 1.0 / 1.6));
    rough = 0.08;
    f0 = 0.05;
  } else {
    alb = U.host.rgb;
  }
  if (nMed > 1.1) { f0 = 0.002; }
  var col = alb * lit.E / PI;
  col += specularTerm(p, n, rd, rough, f0, lit);
  return col;
}

fn shadeExterior(p: vec3f, nG: vec3f, rd: vec3f) -> vec3f {
  if (U.hl.w != 0u) { hlMark(M_HOST, -1.0, false); }
  let n = bumpNormal(p, nG, 0.3 * U.misc2.y);
  let alb = exteriorAlbedo(p);
  let lit = lightAt(p, n, true);
  var col = alb * lit.E / PI;
  col += specularTerm(p, n, rd, 0.7, 0.035, lit) * 0.5;
  return col;
}

fn shadeSolid(h: Hit, rd: vec3f, nMed: f32) -> vec3f {
  let p = h.p;
  gKeyCav = 0.0;
  let s = dfS(p);
  let phi = s.x - microDisp(p, s.y);
  let c = clipFn(p);
  let isCut = gSide != 0.0 && ((-c) >= phi - 0.1 || h.cid != 0u);
  if (isCut) {
    var nOut = -gSide * U.cut.xyz;
    return shadeCutFace(p, nOut, rd, nMed, h.cid, h.t);
  }
  var n = gradPhi(p);
  if (dot(n, rd) > 0.0) { n = -n; }
  if (s.y > 0.5) { return shadeExterior(p, n, rd); }
  gKeyCav = 1.0;
  return shadeCavityWall(p, n, rd, nMed);
}

// Light that enters a crystal through a flat facet (or a cut plane) at local point p whose normal nH faces the viewer:
// per-channel refraction, Beer-Lambert absorption, up to two internal bounces with total internal reflection.
fn crystalTransmit(p: vec3f, nH: vec3f, rd: vec3f, nMed: f32, id: u32, lit: Lit, sigma: vec3f) -> vec3f {
  let seed = crSeed(id); let q = crQuat(id); let sizes = crSizes(id);
  let kind = crKind(id);
  let cmCell = U.grid.y;
  let cosI = clamp(-dot(rd, nH), 0.02, 1.0);
  // light the wall behind the crystal gives to its interior
  let cAxis = quatRotate(q, vec3f(0.0, 0.0, 1.0));
  let wallE = irradiance(toWorld(cAxis), lit.keyVis, lit.ao) / PI;
  let wallRad = vec3f(1.0, 0.97, 1.0) * wallE;
  let neigh = wallRad * 0.15 * exp(-sigma * 0.25);
  let pg = p + U.grid.x * 0.5;
  // One trace at the mean index (the green one) with the absorption of all three channels: dispersion between 450 and 650 nm
  // is a 0.5 % change of the index and was invisible in the Cycles comparison (docs/blender-reference.md item 6), and one
  // trace is a third of the cost of three.
  let ior = crIor(kind);
  let Fc = fresnelDiel(cosI, nMed / ior);
  let rt = refract(rd, nH, nMed / ior);
  var dir = quatRotateInv(q, rt);
  var pos = quatRotateInv(q, pg - seed);
  var T = vec3f(1.0 - Fc);
  var trans = vec3f(0.0);
  for (var seg = 0; seg < 3; seg++) {
    let r = crystalRayN(kind, pos + dir * 0.004, dir, sizes);
    if (!(r.x < r.y) || r.y <= 0.0) { break; }
    let path = r.y + 0.004;
    T *= exp(-sigma * path * cmCell);
    let face = u32(r.w);
    let nE = crystalFaceNormal(kind, face);
    let cosT = clamp(dot(dir, nE), 0.0, 1.0);
    let Fi = fresnelDiel(cosT, ior / nMed);
    let xpos = pos + dir * r.y;
    if (Fi < 0.999) {
      let outC = refract(dir, -nE, ior / nMed);
      var far = wallRad * 0.3;
      if (!shapeIsQuartz(kind) || face != QZ_BASE_FACE) {
        let xw = quatRotate(q, xpos) + seed - U.grid.x * 0.5;
        let ow = quatRotate(q, outC);
        let v = visFar(xw, ow);
        far = envW(toWorld(ow), 0.12) * v * 0.9 + neigh * (1.0 - v);
      }
      trans += T * (1.0 - Fi) * far;
    }
    T *= Fi;
    if (max(T.x, max(T.y, T.z)) < 0.01) { break; }
    dir = reflect(dir, nE);
    pos = xpos;
  }
  return trans;
}

// Point glints of a druse: tips, steps and growth hillocks too small for the grid tilt the facet normal locally. One
// candidate spot per 2x2x2 grid cells (a few pixels wide in the halves view) with a random tilt; it flashes when its mirror
// direction meets the key or rim light. Density and tilt are estimates (glint density, rendering.md 3).
fn microGlint(p: vec3f, n: vec3f, rd: vec3f) -> f32 {
  let q = p * 0.5;
  let c = floor(q);
  let r = h33(c + 3.7);
  let spot = 1.0 - smoothstep(0.1, 0.22, length(fract(q) - (0.25 + 0.5 * r)));
  if (spot <= 0.0) { return 0.0; }
  let nr = normalize(n + (h33(c + 17.0) - 0.5) * 0.7);
  let rw = toWorld(reflect(rd, nr));
  return spot * max(pow(max(dot(rw, keyW()), 0.0), 24.0), pow(max(dot(rw, rimW()), 0.0), 24.0));
}

// How far a point on a facet is from the nearest edge of its crystal: the gap between the two highest face gauges (in
// cells, about the distance to the other plane; the same for the exact and the grown polyhedron).
fn crystalEdgeDist(p: vec3f, id: u32, kind: u32) -> f32 {
  let ro = quatRotateInv(crQuat(id), p + U.grid.x * 0.5 - crSeed(id));
  let sz = crSizes(id);
  var g1 = -1e30; var g2 = -1e30;
  for (var i = 0u; i < crystalFaceCount(kind); i++) {
    let g = dot(crystalFaceNormal(kind, i), ro) - crystalFaceSupport(kind, i, sz);
    if (g > g1) { g2 = g1; g1 = g; } else if (g > g2) { g2 = g; }
  }
  return g1 - g2;
}

// reflectance at normal incidence of an opaque metal crystal (optics f0)
fn metalF0(kind: u32) -> vec3f { return optC(kind).rgb; }

// 'opaque-metal' model (pyrite and the like): no transmission, no body scatter. Schlick Fresnel of a brassy F0 mirrors the softboxes
// and the environment, a rougher lobe gives the metallic sheen, and the facet glints are tinted by the metal.
fn shadeMetal(h: Hit, nH: vec3f, rd: vec3f, kind: u32) -> vec3f {
  let lit = lightAt(h.p, nH, true);
  let cosI = clamp(-dot(rd, nH), 0.02, 1.0);
  let f0 = metalF0(kind);
  let F = f0 + (vec3f(1.0) - f0) * pow(1.0 - cosI, 5.0);
  let refl = reflect(rd, nH);
  let vR = mix(visDir(h.p + nH * 0.6, refl), 1.0, 0.35);
  let rw = toWorld(refl);
  let glintD = normalize(rimW() * 0.5 + keyW() * 0.7 + (h33(vec3f(f32(h.cid), nH.x * 7.0, nH.z * 5.0)) - 0.5) * 1.9);
  let glint = pow(max(dot(rw, glintD), 0.0), 120.0) * 40.0 * U.misc2.x;
  let mg = microGlint(h.p, nH, rd) * 300.0 * U.misc2.x;
  let sheen = pow(max(dot(rw, keyW()), 0.0), 12.0) * 0.6 * lit.keyVis;
  // metal has no diffuse light, but the facets are not mirrors: a rough lobe of the environment and the key keeps the unlit side from going black
  return F * (envW(rw, 0.18) * vR + vec3f(glint + mg + sheen) * vR) + f0 * irradiance(toWorld(nH), lit.keyVis, lit.ao) / PI * 0.12;
}

fn shadeCrystal(h: Hit, rd: vec3f, nMed: f32) -> vec3f {
  gKeyCav = 1.0;
  let id = h.cid;
  let kind = crKind(id);
  if (U.hl.w != 0u) { hlMark(shapeMaterial(kind), gatherMat(h.p - h.n * 0.5).born, true); }
  var nH = h.n;
  if (dot(nH, rd) > 0.0) { nH = -nH; }
  if (crModel(kind) == OPT_OPAQUE_METAL) { return shadeMetal(h, nH, rd, kind); }
  let sigma = crystalSigma(id, h.p, select(3u, crystalFamilyAt(id, h.p), shapeIsQuartz(kind)));
  let lit = lightAt(h.p, nH, true);
  let cosI = clamp(-dot(rd, nH), 0.02, 1.0);

  // reflection off the facet
  let refl = reflect(rd, nH);
  let vR = mix(visDir(h.p + nH * 0.6, refl), 1.0, 0.35);
  let glintD = normalize(rimW() * 0.5 + keyW() * 0.7 + (h33(vec3f(f32(id), nH.x * 7.0, nH.z * 5.0)) - 0.5) * 1.9);
  let rw = toWorld(refl);
  let glint = pow(max(dot(rw, glintD), 0.0), 160.0) * 70.0 * U.misc2.x;
  let Fg = fresnelDiel(cosI, nMed / crIor(kind));
  let mg = microGlint(h.p, nH, rd) * 500.0 * U.misc2.x;
  // rhombohedral terminations (not the prism sides) mirror the softboxes in a wider, brighter lobe
  let term = smoothstep(0.25, 0.6, abs(dot(nH, quatRotate(crQuat(id), vec3f(0.0, 0.0, 1.0)))));
  let tglint = term * max(pow(max(dot(rw, keyW()), 0.0), 48.0) * 12.0, pow(max(dot(rw, rimW()), 0.0), 48.0) * 8.0) * U.misc2.x;
  // a glint mirrors a softbox, so it flashes only where the mirror direction leaves the cavity: long range visibility (visFar, to
  // the opening) with a small floor for the light the other crystals pass on. With the short visDir and its 0.35 floor every
  // facet in the back of a half geode glittered, 1.4 % bright pixels in the cavity against 0.3 % in Cycles (issue 29 item 3).
  let vG = mix(visFar(h.p + nH * 0.6, refl), 1.0, 0.1);
  var col = (envW(rw, 0.03) * vR + vec3f(glint + mg + tglint) * vG) * Fg;
  // edges of a point: light leaves through the bevel between two facets, so a thin bright rim outlines every facet
  let px = h.t * 2.0 * U.proj.y / U.proj.w;
  let rim = 1.0 - smoothstep(0.0, max(0.18, 1.4 * px), crystalEdgeDist(h.p, id, kind));
  col += rim * vec3f(0.8, 0.7, 1.0) * (0.3 + 0.7 * lit.keyVis) * (0.3 + 0.7 * lit.ao) * 0.55 * exp(-sigma * 0.08);
  // light scattered by flaws inside the crystal (milky body), tinted by the crystal's own absorption
  // colourless quartz is milky with flaws, amethyst zones are clearer (look.ts crystalMilk)
  let milk = crMilk(kind, sigma.g);
  // calcite scatters a honey light (the absorption colour, deeper tint than the thin path through the crystal)
  col += exp(-sigma * crMilkPath(kind)) * milk * irradiance(toWorld(nH), lit.keyVis, lit.ao) / PI;
  return col + crystalTransmit(h.p, nH, rd, nMed, id, lit, sigma);
}

fn background(rdW: vec3f) -> vec3f {
  let up = dot(rdW, U.camU.xyz);
  return U.bg.rgb * (1.0 + 0.6 * smoothstep(-0.5, 0.8, up));
}

struct VOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  var o: VOut;
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y);
  return o;
}

fn setFrame(which: u32) {
  if (which == 0u) { gRt0 = vec3f(1, 0, 0); gRt1 = vec3f(0, 1, 0); gRt2 = vec3f(0, 0, 1); gSide = 0.0; }
  else if (which == 1u) { gRt0 = U.rtA0.xyz; gRt1 = U.rtA1.xyz; gRt2 = U.rtA2.xyz; gSide = 1.0; }
  else { gRt0 = U.rtB0.xyz; gRt1 = U.rtB1.xyz; gRt2 = U.rtB2.xyz; gSide = -1.0; }
}

// ONE call site each of traceHalf, shadeSolid and shadeCrystal (docs/renderer.md, Shader compile): the driver compiles every
// call site as its own copy of the whole trace and all shading, so the pipeline compile time scales with the number of sites.
// The loop has three steps: 0 = the whole geode (uncut) or half A, 1 = half B, 2 = under the water surface when the nearest
// hit is water (the refracted ray, in the frame of the half that was hit). Shading runs once after the loop.
struct FOut { @location(0) color: vec4f, @location(1) hl: vec4f }
@fragment fn fs(in: VOut) -> FOut {
  let ndc = vec2f(in.uv.x * 2.0 - 1.0, 1.0 - in.uv.y * 2.0);
  let rdW = normalize(U.camF.xyz + U.camR.xyz * ndc.x * U.proj.x + U.camU.xyz * ndc.y * U.proj.y);
  let roW = U.camPos.xyz;
  var col = vec3f(0.0);
  var alpha = 0.0;
  gBornBlur = 0.0; gKeyCav = 0.0; gHl = 0.0; gHlCav = 0.0;
  gWater = U.cutP.w > 0.5;
  let roM = tiltToModel(roW);
  let cut = U.cutP.x >= 0.5;
  let hp = U.hinge.xyz;
  let keep = u32(U.hinge.w + 0.5);
  var best: Hit; best.kind = 0u; best.t = 1e30; best.p = vec3f(0.0); best.n = vec3f(0.0); best.cid = 0u;
  var bestRd = vec3f(0.0);
  var primRo = vec3f(0.0);    // the primary ray that hit, in the frame of its half (the hollow highlight; bestRd becomes the
  var primRd = vec3f(0.0);    // refracted ray when the hit is under water)
  var bestFrame = 0u;
  var hit = false;            // the primary ray hit something (alpha 1)
  var wcol = vec3f(0.0);      // water surface reflection, plus the dim reflection of a second water surface seen from below
  var wmul = vec3f(1.0);      // (1 - F) times the tint along the path under water
  var nMedF = 1.0;
  for (var step = 0u; step < 3u; step++) {
    var ro: vec3f; var rd: vec3f; var med = 0u; var frame = 0u;
    var wF = 0.0;
    if (step == 0u) {
      if (cut) { if (keep == 2u) { continue; } frame = 1u; }
    } else if (step == 1u) {
      if (!cut || keep == 1u) { continue; }
      frame = 2u;
    } else {
      if (best.kind != 2u) { break; }
      frame = bestFrame;
    }
    setFrame(frame);
    if (step < 2u) {
      ro = roM;
      if (cut) { ro = vec3f(dot(gRt0, roM - hp), dot(gRt1, roM - hp), dot(gRt2, roM - hp)) + hp; }
      rd = toLocal(rdW);
    } else {
      // water surface: Fresnel reflection plus the refracted view under water
      var n = best.n;
      if (dot(n, bestRd) > 0.0) { n = -n; }
      let cosI = clamp(-dot(bestRd, n), 0.02, 1.0);
      let F = fresnelDiel(cosI, 1.0 / N_WATER);
      let r = reflect(bestRd, n);
      wcol = envW(toWorld(r), 0.02) * F * visDir(best.p + n * 0.6, r);
      rd = refract(bestRd, n, 1.0 / N_WATER);
      ro = best.p + rd * 0.08; med = 1u;
      wF = 1.0 - F;
      wmul = vec3f(wF);
      nMedF = N_WATER;
    }
    let h = traceHalf(ro, rd, med, 0.0);
    if (step < 2u) {
      // half A wins a tie
      if (h.kind != 0u && (best.kind == 0u || h.t < best.t)) { best = h; bestRd = rd; primRo = ro; primRd = rd; bestFrame = frame; hit = true; }
    } else {
      // faint blue-green tint along the path under water (about 0.5, 0.12, 0.04 per cm: pure water absorbs far less, this only
      // makes a clear pool readable next to the air above it); a second water surface adds a dim reflection and no tint
      if (h.kind == 2u) { wcol += wF * 0.2 * envW(toWorld(reflect(rd, -h.n)), 0.3); }
      wmul = wmul * exp(-vec3f(0.5, 0.12, 0.04) * U.grid.y * min(h.t, 400.0));
      best = h; bestRd = rd;
    }
  }
  if (hit) {
    alpha = 1.0;
    setFrame(bestFrame);
    var c = vec3f(0.0);
    if (best.kind == 1u) { c = shadeSolid(best, bestRd, nMedF); }
    else if (best.kind == 3u) { c = shadeCrystal(best, bestRd, nMedF); }
    col = wcol + wmul * c;
    // the hollow (highlight flag 4) is read on the section: a ray that went on into the cavity counts when the cells where it
    // crossed the cut plane are empty, so the small gaps between crystal windows do not light up
    if (gHlCav > 0.5 && cut) {
      let dn = dot(U.cut.xyz, primRd);
      let tc = (U.cut.w - dot(U.cut.xyz, primRo)) / select(dn, 1e-6, abs(dn) < 1e-6);
      if (isVoid(gatherMat(primRo + primRd * max(tc, 0.0)).mat)) { gHl = 1.0; }
    }
  }
  if (alpha < 0.5) { col = background(rdW); }
  var o: FOut;
  o.color = vec4f(col, alpha);
  o.hl = vec4f(gHl * alpha, 0.0, 0.0, 1.0);
  return o;
}
`;
}

/** Tone mapping and output: AgX (as in three.js, after Filament and Blender), sRGB encode, tiny dither. */
export const PRESENT_WGSL = /* wgsl */ `
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var<uniform> P: vec4f; // exposure, vignette, saturation, warmth (white balance, look.ts)
@group(0) @binding(3) var hlTex: texture_2d<f32>;   // highlight membership from the scene pass (r)
@group(0) @binding(4) var<uniform> H: vec4f;        // highlight on (x), outline offset in uv (y, z)

struct VOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> VOut {
  var o: VOut;
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  o.pos = vec4f(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = vec2f(p.x, 1.0 - p.y);
  return o;
}

fn agxContrast(x: vec3f) -> vec3f {
  let x2 = x * x; let x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
fn agx(c0: vec3f) -> vec3f {
  let toRec2020 = mat3x3f(vec3f(0.6274, 0.0691, 0.0164), vec3f(0.3293, 0.9195, 0.0880), vec3f(0.0433, 0.0113, 0.8956));
  let fromRec2020 = mat3x3f(vec3f(1.6605, -0.1246, -0.0182), vec3f(-0.5876, 1.1329, -0.1006), vec3f(-0.0728, -0.0083, 1.1187));
  // the inset as published is row major (each row sums to 1, so a neutral stays neutral); WGSL takes columns, so they are
  // written transposed. Without that a grey came out R > B > G (a pink cast, a* +6) and colourless quartz read lilac
  let inset = mat3x3f(vec3f(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3f(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3f(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  let outset = mat3x3f(vec3f(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3f(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3f(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  let minEv = -12.47393; let maxEv = 4.026069;
  var c = inset * (toRec2020 * c0);
  c = log2(max(c, vec3f(1e-10)));
  c = clamp((c - minEv) / (maxEv - minEv), vec3f(0.0), vec3f(1.0));
  c = agxContrast(c);
  c = outset * c;
  c = pow(max(c, vec3f(0.0)), vec3f(2.2));
  c = fromRec2020 * c;
  return clamp(c, vec3f(0.0), vec3f(1.0));
}
fn srgb(c: vec3f) -> vec3f {
  return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, 12.92 * c, c <= vec3f(0.0031308));
}
@fragment fn fs(in: VOut) -> @location(0) vec4f {
  let t = textureSampleLevel(scene, samp, in.uv, 0.0);
  let d = in.uv - 0.5;
  let vig = 1.0 - P.y * dot(d, d) * 1.6;
  // geode pixels are tone mapped, background pixels (alpha 0) carry the display colour directly
  let a = smoothstep(0.0, 1.0, t.a);
  // white balance of the photo: positive warmth lifts red and lowers blue (a cream white, as in the warm lit photos)
  var lin = t.rgb / max(t.a, 1e-3) * P.x * vig * vec3f(1.0 + P.w, 1.0 + 0.3 * P.w, 1.0 - P.w);
  let luma = dot(lin, vec3f(0.2126, 0.7152, 0.0722));
  lin = max(mix(vec3f(luma), lin, P.z), vec3f(0.0));
  var c = mix(srgb(t.rgb * vig), srgb(agx(lin)), a);
  if (H.x > 0.5) {
    // highlight (issue 73): the rest of the geode is dimmed and greyed, the highlighted part keeps its colour and gets a warm outline
    let hs = textureSampleLevel(hlTex, samp, in.uv, 0.0).r;
    let ox = vec2f(H.y, 0.0); let oy = vec2f(0.0, H.z);
    let e = max(abs(textureSampleLevel(hlTex, samp, in.uv + ox, 0.0).r - textureSampleLevel(hlTex, samp, in.uv - ox, 0.0).r),
                abs(textureSampleLevel(hlTex, samp, in.uv + oy, 0.0).r - textureSampleLevel(hlTex, samp, in.uv - oy, 0.0).r));
    let g = dot(c, vec3f(0.2126, 0.7152, 0.0722));
    let dim = mix(vec3f(g), c, 0.3) * 0.38;
    c = mix(c, mix(dim, c, hs), a);
    c = mix(c, vec3f(1.0, 0.8, 0.38), smoothstep(0.15, 0.55, e));
  }
  let n = fract(sin(dot(in.pos.xy, vec2f(12.9898, 78.233))) * 43758.5453) - 0.5;
  return vec4f(c + n / 255.0, 1.0);
}
`;
