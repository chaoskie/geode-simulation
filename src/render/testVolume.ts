// Deterministic synthetic geodes that fill real SimGpuState buffers exactly per src/sim/layout.ts, so the renderer can be
// built and tuned before the simulation exists. Nothing here is physics: it only has the same structure the simulation
// will produce (outside air, host rock nodule, celadonite rim, agate layers whose `born` rises inward, quartz crystals with
// cell ownership by quartzSignedGauge, a hollow centre, optionally a water pool).
//
// Conventions assumed (the layout leaves them open, see the renderer report):
//  - Cell (x, y, z) covers [x, x+1) etc., so its centre is at +0.5. Crystal seed positions use the same continuous grid
//    coordinates, with local = quatRotateInv(q, gridPos - seed).
//  - +Y is up (gravity is -Y), which is where the water pool sits.
import {
  CRYSTAL_WORDS,
  CrystalKind,
  MAX_CRYSTALS,
  Material,
  TIMELINE_SAMPLES,
  packCell,
  type GridSpec,
  type SimGpuState,
} from '../sim/layout';
import { QUARTZ_R_ANGLE_DEG, QUARTZ_RATE, quartzFaces } from '../sim/crystalShape';
import { fbm, mulberry32, squaredDistance, vnoise } from './noise';

type GeodeVariant = 'parana' | 'morocco';
/** 'septarian' is a nodule cut by septa of FibrousCalcite around a small open cavity (generateSeptarianVolume), not a geode. */
export type TestVariant = GeodeVariant | 'septarian';
export const TEST_VARIANTS: GeodeVariant[] = ['parana', 'morocco'];

export interface TestVolumeOptions {
  variant: TestVariant;
  /** Cells per axis, default 128. */
  n?: number;
  seed?: number;
  /** Fill the lower part of the cavity with water (Fluid cells), Gas above. */
  water?: boolean;
}

export interface TestVolume {
  variant: TestVariant;
  grid: GridSpec;
  cell: Uint32Array;
  born: Float32Array;
  /** MAX_CRYSTALS * CRYSTAL_WORDS words; f32 and u32 views share the same buffer. */
  crystalsF: Float32Array;
  crystalsU: Uint32Array;
  crystalCount: number;
  /** TIMELINE_SAMPLES x 2 texels, rgba32float, row-major (row 0 first). */
  timeline: Float32Array;
  totalYears: number;
}

type V3 = [number, number, number];

interface Spec {
  sizeCm: number;
  noduleAxes: V3;
  cavityAxes: V3;
  agateCm: number;
  celadoniteCm: number;
  bumpCm: number; // low frequency lumps of the outer surface
  knobCm: number; // cauliflower knobs
  knobScaleCm: number;
  lobeCm: number; // cavity wall irregularity
  bands: number; // agate bands in the timeline
  whiteDecay: number; // how fast a band's milky start fades into clear chalcedony (higher = thinner white lines)
  thickFraction: number; // share of bands that stay milky across their whole width
  pigmentPulses: number;
  pigmentStrength: number;
  mnPulses: number;
  crystalMinM: number;
  crystalMaxM: number;
  crystalSpacing: number;
  crystalLen: [number, number];
  crystalFe: [number, number];
  crystalDose: [number, number];
  clearFraction: number;
  tiltDeg: number;
  waterLevel: number; // fraction of cavity y half-extent, -1 bottom .. 1 top
  lateFePpm: number; // iron in the fluid during the late quartz stage (violet above about 20 ppm, like the parana preset)
}

const SPECS: Record<GeodeVariant, Spec> = {
  // Brazilian amethyst geode: thick pale agate rim, big purple crystals, big hollow.
  parana: {
    sizeCm: 10,
    noduleAxes: [4.0, 3.45, 3.8],
    cavityAxes: [2.35, 1.85, 2.15],
    agateCm: 1.05,
    celadoniteCm: 0.09,
    bumpCm: 0.28,
    knobCm: 0.1,
    knobScaleCm: 0.5,
    lobeCm: 0.3,
    bands: 26,
    whiteDecay: 5,
    thickFraction: 0.3,
    pigmentPulses: 5,
    pigmentStrength: 0.7,
    mnPulses: 1,
    crystalMinM: 0.85,
    crystalMaxM: 3.3,
    crystalSpacing: 1.5,
    crystalLen: [0.9, 3.2],
    crystalFe: [6, 12],
    crystalDose: [128, 128],
    clearFraction: 0.05,
    tiltDeg: 22,
    waterLevel: -0.3,
    lateFePpm: 34,
  },
  // Moroccan-style banded agate: nearly filled with bands, a small drusy hollow.
  morocco: {
    sizeCm: 8,
    noduleAxes: [3.25, 2.7, 2.95],
    cavityAxes: [0.95, 0.62, 0.8],
    agateCm: 1.62,
    celadoniteCm: 0.11,
    bumpCm: 0.22,
    knobCm: 0.12,
    knobScaleCm: 0.45,
    lobeCm: 0.2,
    bands: 46,
    whiteDecay: 11,
    thickFraction: 0.12,
    pigmentPulses: 14,
    pigmentStrength: 1.0,
    mnPulses: 5,
    crystalMinM: 0.6,
    crystalMaxM: 1.5,
    crystalSpacing: 1.3,
    crystalLen: [0.6, 1.6],
    crystalFe: [0, 4],
    crystalDose: [128, 128],
    clearFraction: 0.5,
    tiltDeg: 30,
    waterLevel: -0.2,
    lateFePpm: 3,
  },
};

export const TEST_TOTAL_YEARS = 2.0e5;
// Fractions of the timeline: celadonite, agate (chalcedony with opal-CT pulses), quartz.
const T_CEL1 = 0.05;
const T_AGATE1 = 0.8;

const SIN_R = Math.sin((QUARTZ_R_ANGLE_DEG * Math.PI) / 180);
const COS_R = Math.cos((QUARTZ_R_ANGLE_DEG * Math.PI) / 180);
const FACES = quartzFaces();

/** Same as quartzSignedGauge, with the faces built once. */
function gauge(px: number, py: number, pz: number, m: number, r: number, z: number): number {
  let g = -Infinity;
  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i];
    const d = f.family === 0 || f.family === 3 ? m : f.family === 1 ? r : z;
    const v = f.n[0] * px + f.n[1] * py + f.n[2] * pz - d;
    if (v > g) g = v;
  }
  return g;
}

type Quat = [number, number, number, number];

function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
function quatRotate(q: Quat, v: V3): V3 {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]);
  const ty = 2 * (q[2] * v[0] - q[0] * v[2]);
  const tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [
    v[0] + q[3] * tx + (q[1] * tz - q[2] * ty),
    v[1] + q[3] * ty + (q[2] * tx - q[0] * tz),
    v[2] + q[3] * tz + (q[0] * ty - q[1] * tx),
  ];
}
const quatConj = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
function quatFromZTo(d: V3): Quat {
  // shortest rotation taking +Z to unit vector d
  const w = 1 + d[2];
  if (w < 1e-6) return [1, 0, 0, 0];
  const q: Quat = [-d[1], d[0], 0, w];
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
const quatAxisAngle = (ax: V3, a: number): Quat => [ax[0] * Math.sin(a / 2), ax[1] * Math.sin(a / 2), ax[2] * Math.sin(a / 2), Math.cos(a / 2)];

/** Fluid history: the silica, pigment and stage curves the renderer reads back as `timeline(born)`. */
function buildTimeline(spec: Spec, rng: () => number): Float32Array {
  const S = TIMELINE_SAMPLES;
  const data = new Float32Array(S * 2 * 4);
  const a0 = T_CEL1, a1 = T_AGATE1;
  // Band boundaries over the agate interval u in [0, 1]: irregular widths, a thick last band.
  const raw: number[] = [];
  for (let i = 0; i < spec.bands; i++) raw.push(0.35 + rng() * 1.3);
  const sum = raw.reduce((x, y) => x + y, 0);
  const edges = [0];
  let acc = 0;
  for (let i = 0; i < spec.bands; i++) { acc += (raw[i] / sum) * 0.86; edges.push(acc); }
  edges.push(1);
  const amp = edges.map(() => 0.25 + rng() * 0.75);
  const thick = edges.map(() => rng() < spec.thickFraction); // some bands stay milky across their whole width
  const pulses: { c: number; w: number; a: number; r: number }[] = [];
  for (let i = 0; i < spec.pigmentPulses; i++) pulses.push({ c: rng() * 0.9, w: 0.004 + rng() * 0.016, a: (0.5 + 0.5 * rng()) * spec.pigmentStrength, r: rng() < 0.2 ? 0.1 : rng() < 0.4 ? 0.4 : 0.85 + 0.15 * rng() });
  const mn: { c: number; w: number; a: number }[] = [];
  for (let i = 0; i < spec.mnPulses; i++) mn.push({ c: 0.1 + rng() * 0.8, w: 0.003 + rng() * 0.006, a: 0.5 + rng() * 0.5 });
  for (let i = 0; i < S; i++) {
    const t = i / (S - 1);
    let T = 95 - 60 * t, silica = 80, fe = 5, mnv = 0, al = 5, redox = 0.3, pigment = 0, stage = 0;
    if (t < a0) {
      stage = 0; fe = 90; redox = 0.15; silica = 140; T = 95;
    } else if (t < a1) {
      stage = 1;
      const u = (t - a0) / (a1 - a0);
      let k = 0;
      while (k < edges.length - 2 && u >= edges[k + 1]) k++;
      const x = (u - edges[k]) / Math.max(edges[k + 1] - edges[k], 1e-6);
      // Milky precipitation pulse at the start of each band that relaxes into clearer chalcedony.
      const milky = thick[k] ? 1 - 0.25 * x : amp[k] * Math.exp(-spec.whiteDecay * x);
      silica = 120 + 520 * Math.min(1, milky);
      if (k >= edges.length - 3) silica = 700; // thick white band against the druse
      let p = 0, m = 0, pr = 0;
      for (const q of pulses) { const g = q.a * Math.exp(-(((u - q.c) / q.w) ** 2)); p += g; pr += g * q.r; }
      for (const q of mn) m += q.a * Math.exp(-(((u - q.c) / q.w) ** 2));
      pigment = Math.min(1, p);
      mnv = Math.min(1, m) * 60;
      fe = 8 + 120 * pigment;
      redox = p > 0.02 ? pr / p : 0.5;
      if (k === 7 || k === 15) stage = 2; // an opal-CT pulse
    } else {
      stage = 3;
      const u = (t - a1) / (1 - a1);
      silica = 90 - 40 * u; fe = u < 0.25 ? 4 : 4 + (spec.lateFePpm - 4) * Math.min(1, (u - 0.25) / 0.15); al = 10; redox = 0.8; T = 60 - 25 * u;
    }
    const o0 = i * 4, o1 = (S + i) * 4;
    data[o0] = T; data[o0 + 1] = silica; data[o0 + 2] = fe; data[o0 + 3] = mnv;
    data[o1] = al; data[o1 + 1] = redox; data[o1 + 2] = pigment; data[o1 + 3] = stage;
  }
  return data;
}

export function generateTestVolume(opts: TestVolumeOptions): TestVolume {
  if (opts.variant === 'septarian') return generateSeptarianVolume(opts);
  const n = opts.n ?? 128;
  const seed = (opts.seed ?? 1) | 0;
  const spec = SPECS[opts.variant];
  const h = spec.sizeCm / n; // cm per cell
  const N3 = n * n * n;
  const rng = mulberry32(seed * 7919 + (opts.variant === 'parana' ? 11 : 23));
  const half = n / 2;
  const offs: V3 = [rng() * 50, rng() * 50, rng() * 50];

  // Outer nodule signed distance (cm, negative inside) and cavity signed distance, per cell centre.
  const outerIn = new Uint8Array(N3);
  const cavity = new Uint8Array(N3);
  const noCavity = new Uint8Array(N3);
  const avgAxis = (spec.noduleAxes[0] + spec.noduleAxes[1] + spec.noduleAxes[2]) / 3;
  const cavAvg = (spec.cavityAxes[0] + spec.cavityAxes[1] + spec.cavityAxes[2]) / 3;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = (x + 0.5 - half) * h, py = (y + 0.5 - half) * h, pz = (z + 0.5 - half) * h;
    const i = x + n * (y + n * z);
    const e = Math.hypot(px / spec.noduleAxes[0], py / spec.noduleAxes[1], pz / spec.noduleAxes[2]);
    const lump = (fbm(px / 1.6 + offs[0], py / 1.6 + offs[1], pz / 1.6 + offs[2], seed, 3) - 0.5) * 2 * spec.bumpCm;
    const knob = (1 - Math.abs(2 * vnoise(px / spec.knobScaleCm, py / spec.knobScaleCm, pz / spec.knobScaleCm, seed + 7) - 1)) - 0.5;
    const so = (e - 1) * avgAxis - lump - knob * spec.knobCm;
    outerIn[i] = so < 0 ? 1 : 0;
    const ec = Math.hypot(px / spec.cavityAxes[0], py / spec.cavityAxes[1], pz / spec.cavityAxes[2]);
    const lobe = (fbm(px / 0.9 + offs[2], py / 0.9 + offs[0], pz / 0.9 + offs[1], seed + 3, 3) - 0.5) * 2 * spec.lobeCm;
    const sc = (ec - 1) * cavAvg - lobe;
    const inCav = sc < 0 && so < -spec.agateCm;
    cavity[i] = inCav ? 1 : 0;
    noCavity[i] = inCav ? 0 : 1;
  }
  // Signed distance to the cavity wall in cells: positive in the rock, negative inside the cavity, zero at the wall.
  const dOut = squaredDistance(cavity, n); // for rock cells, distance to the nearest cavity cell
  const dIn = squaredDistance(noCavity, n); // for cavity cells, distance to the nearest rock cell
  const sdc = new Float32Array(N3);
  for (let i = 0; i < N3; i++) sdc[i] = cavity[i] ? -(Math.sqrt(dIn[i]) - 0.5) : Math.sqrt(dOut[i]) - 0.5;

  const totalYears = TEST_TOTAL_YEARS;
  const cell = new Uint32Array(N3);
  const born = new Float32Array(N3).fill(-1);
  const agateCells = spec.agateCm / h;
  const celCells = spec.celadoniteCm / h;
  for (let i = 0; i < N3; i++) {
    if (!outerIn[i]) { cell[i] = packCell(Material.Outside); continue; }
    if (cavity[i]) { cell[i] = packCell(Material.Gas); continue; }
    const d = sdc[i];
    if (d < agateCells) {
      const u = 1 - Math.max(d, 0) / agateCells; // 0 at the outer edge of the agate, 1 at the cavity wall
      const t = T_CEL1 + u * (T_AGATE1 - T_CEL1);
      // opal-CT in two of the thin bands, otherwise chalcedony
      cell[i] = packCell(Material.Chalcedony);
      born[i] = t * totalYears;
    } else if (d < agateCells + celCells) {
      const v = (d - agateCells) / celCells; // 0 at the agate, 1 at the host rock
      cell[i] = packCell(Material.Celadonite);
      born[i] = T_CEL1 * (1 - v) * totalYears;
    } else {
      cell[i] = packCell(Material.Host);
      born[i] = 0;
    }
  }

  // Quartz crystals seeded on the inner agate surface.
  const maxCr = Math.min(MAX_CRYSTALS - 1, 60000);
  const crystalsBuf = new ArrayBuffer(MAX_CRYSTALS * CRYSTAL_WORDS * 4);
  const cf = new Float32Array(crystalsBuf), cu = new Uint32Array(crystalsBuf);
  const ownGauge = new Float32Array(N3).fill(Infinity);
  const cand: number[] = [];
  for (let z = 1; z < n - 1; z++) for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = x + n * (y + n * z);
    if (cavity[i] && sdc[i] > -1.05) cand.push(i);
  }
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
  interface Seed { pos: V3; q: Quat; m: number; r: number; z: number; len: number; apex: number; fe: number; al: number; dose: number; rb: number }
  const seeds: Seed[] = [];
  const bucket = new Map<number, number[]>();
  const BK = 6;
  const keyOf = (x: number, y: number, z: number) => (Math.floor(x / BK) + 64) + 256 * ((Math.floor(y / BK) + 64) + 256 * (Math.floor(z / BK) + 64));
  const sd = (ix: number, iy: number, iz: number) => sdc[Math.min(n - 1, Math.max(0, ix)) + n * (Math.min(n - 1, Math.max(0, iy)) + n * Math.min(n - 1, Math.max(0, iz)))];
  const tilt = (spec.tiltDeg * Math.PI) / 180;
  for (const i of cand) {
    if (seeds.length >= maxCr) break;
    const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / (n * n));
    // inward normal of the cavity wall: -grad(sdc) (sdc grows into the rock)
    let gx = sd(x + 1, y, z) - sd(x - 1, y, z), gy = sd(x, y + 1, z) - sd(x, y - 1, z), gz = sd(x, y, z + 1) - sd(x, y, z - 1);
    const gl = Math.hypot(gx, gy, gz);
    if (gl < 1e-4) continue;
    gx /= gl; gy /= gl; gz /= gl;
    const w: V3 = [-gx, -gy, -gz];
    const m = spec.crystalMinM + (spec.crystalMaxM - spec.crystalMinM) * Math.pow(rng(), 2.2);
    const c: V3 = [x + 0.5, y + 0.5, z + 0.5];
    // seed at the wall: the cell centre is -sdc cells inside the cavity
    const pos: V3 = [c[0] + w[0] * sdc[i], c[1] + w[1] * sdc[i], c[2] + w[2] * sdc[i]];
    // dart throwing against other seeds
    let ok = true;
    const bx = Math.floor(pos[0] / BK), by = Math.floor(pos[1] / BK), bz = Math.floor(pos[2] / BK);
    for (let dz = -1; dz <= 1 && ok; dz++) for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) {
      const lst = bucket.get(keyOf((bx + dx) * BK, (by + dy) * BK, (bz + dz) * BK));
      if (!lst) continue;
      for (const sIdx of lst) {
        const s = seeds[sIdx];
        const dd = Math.hypot(s.pos[0] - pos[0], s.pos[1] - pos[1], s.pos[2] - pos[2]);
        if (dd < spec.crystalSpacing * 0.5 * (m + s.m)) { ok = false; break; }
      }
    }
    if (!ok) continue;
    // c-axis: roughly inward, spread by a cone, random roll about c
    const ang = Math.min(tilt * 1.8, Math.abs((rng() + rng() + rng() - 1.5) * 2) * tilt);
    const az = rng() * Math.PI * 2;
    // tilt away from w by ang toward azimuth az in the plane perpendicular to w
    const ref: V3 = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let ux = w[1] * ref[2] - w[2] * ref[1], uy = w[2] * ref[0] - w[0] * ref[2], uz = w[0] * ref[1] - w[1] * ref[0];
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = w[1] * uz - w[2] * uy, vy = w[2] * ux - w[0] * uz, vz = w[0] * uy - w[1] * ux;
    const dirT: V3 = [
      w[0] * Math.cos(ang) + (ux * Math.cos(az) + vx * Math.sin(az)) * Math.sin(ang),
      w[1] * Math.cos(ang) + (uy * Math.cos(az) + vy * Math.sin(az)) * Math.sin(ang),
      w[2] * Math.cos(ang) + (uz * Math.cos(az) + vz * Math.sin(az)) * Math.sin(ang),
    ];
    const q = quatMul(quatFromZTo(dirT), quatAxisAngle([0, 0, 1], rng() * Math.PI * 2));
    const len = m * (spec.crystalLen[0] + (spec.crystalLen[1] - spec.crystalLen[0]) * rng());
    // r and z support distances so the prism shoulder sits at height `len` above the seed
    const dr = m * SIN_R + len * COS_R;
    const rr = dr, zz = dr * (QUARTZ_RATE.z / QUARTZ_RATE.r);
    const apex = rr / COS_R;
    const clear = rng() < spec.clearFraction;
    const fe = clear ? 2 : spec.crystalFe[0] + (spec.crystalFe[1] - spec.crystalFe[0]) * rng();
    const dose = clear ? 10 : spec.crystalDose[0] + (spec.crystalDose[1] - spec.crystalDose[0]) * rng();
    seeds.push({ pos, q, m, r: rr, z: zz, len, apex, fe, al: 12 + rng() * 20, dose, rb: rng() });
    const key = keyOf(bx * BK, by * BK, bz * BK);
    const lst = bucket.get(key);
    if (lst) lst.push(seeds.length - 1); else bucket.set(key, [seeds.length - 1]);
  }

  // Ownership: a cavity cell belongs to the crystal whose polyhedron contains it most deeply (smallest gauge).
  const owner = new Uint32Array(N3);
  const ownerLocalZ = new Float32Array(N3);
  seeds.forEach((s, si) => {
    const id = si + 1;
    const E = Math.ceil(s.apex + s.m * 1.3) + 1;
    const qc = quatConj(s.q);
    const x0 = Math.max(0, Math.floor(s.pos[0]) - E), x1 = Math.min(n - 1, Math.floor(s.pos[0]) + E);
    const y0 = Math.max(0, Math.floor(s.pos[1]) - E), y1 = Math.min(n - 1, Math.floor(s.pos[1]) + E);
    const z0 = Math.max(0, Math.floor(s.pos[2]) - E), z1 = Math.min(n - 1, Math.floor(s.pos[2]) + E);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = x + n * (y + n * z);
      if (!cavity[i]) continue;
      const l = quatRotate(qc, [x + 0.5 - s.pos[0], y + 0.5 - s.pos[1], z + 0.5 - s.pos[2]]);
      const g = gauge(l[0], l[1], l[2], s.m, s.r, s.z);
      if (g <= 0 && g < ownGauge[i]) { ownGauge[i] = g; owner[i] = id; ownerLocalZ[i] = l[2]; }
    }
  });
  // Keep only crystals that own at least one cell, renumber 1..K.
  const used = new Uint32Array(seeds.length + 1);
  for (let i = 0; i < N3; i++) if (owner[i]) used[owner[i]]++;
  const remap = new Uint32Array(seeds.length + 1);
  let count = 0;
  const bornQ0 = T_AGATE1;
  for (let si = 0; si < seeds.length; si++) {
    if (!used[si + 1]) continue;
    count++;
    remap[si + 1] = count;
    const s = seeds[si];
    const o = count * CRYSTAL_WORDS;
    cf[o] = s.pos[0]; cf[o + 1] = s.pos[1]; cf[o + 2] = s.pos[2];
    cu[o + 3] = CrystalKind.Quartz;
    cf[o + 4] = s.q[0]; cf[o + 5] = s.q[1]; cf[o + 6] = s.q[2]; cf[o + 7] = s.q[3];
    cf[o + 8] = s.m; cf[o + 9] = s.r; cf[o + 10] = s.z;
    cf[o + 11] = (bornQ0 + (1 - bornQ0) * 0.15 * s.rb) * totalYears;
    const pk = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    cu[o + 12] = (pk(s.fe) | (pk(s.al) << 8) | (pk(0) << 16) | (pk(s.dose) << 24)) >>> 0;
    cu[o + 13] = 1;
  }
  for (let i = 0; i < N3; i++) {
    if (!owner[i]) continue;
    const s = seeds[owner[i] - 1];
    const f = Math.min(1, Math.max(0, (ownerLocalZ[i] + s.m) / (s.apex + s.m)));
    cell[i] = packCell(Material.Quartz, remap[owner[i]]);
    born[i] = (bornQ0 + (1 - bornQ0) * (0.15 * s.rb + 0.85 * f)) * totalYears;
  }

  // Optional water pool: Fluid cells in the lower cavity, Gas above.
  if (opts.water) {
    const level = spec.waterLevel * spec.cavityAxes[1];
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = x + n * (y + n * z);
      if (!cavity[i] || owner[i]) continue;
      if ((y + 0.5 - half) * h < level) cell[i] = packCell(Material.Fluid);
    }
  }

  return {
    variant: opts.variant,
    grid: { n, sizeCm: spec.sizeCm },
    cell,
    born,
    crystalsF: cf,
    crystalsU: cu,
    crystalCount: count,
    timeline: buildTimeline(spec, mulberry32(seed * 31 + 5)),
    totalYears,
  };
}

// ---------- septarian nodule (material FibrousCalcite) ----------
// A rounded nodule of host rock cut by a network of septa (cracks, 2 to 8 mm wide) filled with fibrous calcite, and a small open
// cavity where several septa meet, lined with the same calcite. The fibres grow from the crack walls inward, so `born` rises with
// the distance from the wall: the gradient of born is the fibre direction the renderer reads. The timeline runs from honey (little
// iron) to brown (iron rising), with a few dark organic (Mn channel) pulses and pigment pulses. Not physics.
function buildSeptaTimeline(rng: () => number): Float32Array {
  const S = TIMELINE_SAMPLES;
  const data = new Float32Array(S * 2 * 4);
  const pulses = Array.from({ length: 7 }, () => ({ c: 0.1 + rng() * 0.8, w: 0.004 + rng() * 0.012, a: 0.5 + 0.5 * rng() }));
  const org = Array.from({ length: 5 }, () => ({ c: 0.1 + rng() * 0.8, w: 0.003 + rng() * 0.006, a: 0.5 + 0.5 * rng() }));
  for (let i = 0; i < S; i++) {
    const t = i / (S - 1);
    const u = Math.min(1, Math.max(0, (t - T_CEL1) / (0.95 - T_CEL1)));
    let p = 0, m = 0;
    for (const q of pulses) p += q.a * Math.exp(-(((u - q.c) / q.w) ** 2));
    for (const q of org) m += q.a * Math.exp(-(((u - q.c) / q.w) ** 2));
    // iron rises through the filling; the last stretch (the cavity lining) is iron poor sparry yellow
    const fe = (10 + 105 * u + 30 * Math.min(1, p)) * (u > 0.88 ? 0.12 : 1);
    const o0 = i * 4, o1 = (S + i) * 4;
    data[o0] = 80 - 30 * u; data[o0 + 1] = 90; data[o0 + 2] = fe; data[o0 + 3] = Math.min(1, m) * 60;
    data[o1] = 5; data[o1 + 1] = 0.3; data[o1 + 2] = Math.min(1, p) * 0.5; data[o1 + 3] = 1;
  }
  return data;
}

function generateSeptarianVolume(opts: TestVolumeOptions): TestVolume {
  const n = opts.n ?? 128;
  const seed = (opts.seed ?? 1) | 0;
  const sizeCm = 10;
  const h = sizeCm / n;
  const half = n / 2;
  const N3 = n * n * n;
  const rng = mulberry32(seed * 7919 + 41);
  const offs: V3 = [rng() * 50, rng() * 50, rng() * 50];
  const axes: V3 = [4.0, 3.5, 3.7];
  const cavR = 0.95; // cm, open cavity radius at the centre
  const inNodule = new Uint8Array(N3);
  const crack = new Uint8Array(N3);
  const cavity = new Uint8Array(N3);
  const SCALE = 2.4;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = (x + 0.5 - half) * h, py = (y + 0.5 - half) * h, pz = (z + 0.5 - half) * h;
    const i = x + n * (y + n * z);
    const e = Math.hypot(px / axes[0], py / axes[1], pz / axes[2]);
    const lump = (fbm(px / 1.6 + offs[0], py / 1.6 + offs[1], pz / 1.6 + offs[2], seed, 3) - 0.5) * 0.5;
    const so = (e - 1) * 3.7 - lump;
    if (so >= 0) continue;
    inNodule[i] = 1;
    // septa: thin sheets around the zero crossings of three smooth noise fields, thinner towards the rind
    const taper = Math.min(1, -so / 0.9);
    const wv = (0.006 + 0.02 * fbm(px / 1.9 + offs[1], py / 1.9 + offs[2], pz / 1.9 + offs[0], seed + 9, 2)) * taper;
    for (let k = 0; k < 3; k++) {
      const f = fbm(px / SCALE + offs[k] + 13 * k, py / SCALE + offs[(k + 1) % 3], pz / SCALE + offs[(k + 2) % 3], seed + 31 * k, 3);
      if (Math.abs(f - 0.5) < wv * (k === 0 ? 1 : 0.8)) { crack[i] = 1; break; }
    }
    const rc = Math.hypot(px, py * 1.15, pz) - cavR - (fbm(px / 0.8 + offs[2], py / 0.8, pz / 0.8 + offs[0], seed + 5, 3) - 0.5) * 0.5;
    if (rc < 0) cavity[i] = 1;
  }
  // cavity edge: cells of the cavity next to rock are lined with calcite; distance to the cavity grows the fibre front outward
  const notCrack = new Uint8Array(N3);
  for (let i = 0; i < N3; i++) notCrack[i] = inNodule[i] && !crack[i] && !cavity[i] ? 1 : 0;
  const dWall = squaredDistance(notCrack, n); // crack cells: squared distance to the nearest rock cell
  const lining = 3; // cells of calcite on the cavity wall
  const noCavity = new Uint8Array(N3);
  for (let i = 0; i < N3; i++) noCavity[i] = cavity[i] ? 0 : 1;
  const dCav = squaredDistance(cavity, n); // rock and crack cells: squared distance to the cavity
  const totalYears = TEST_TOTAL_YEARS;
  const cell = new Uint32Array(N3);
  const born = new Float32Array(N3).fill(-1);
  const W = 3; // cells over which the born time rises from the wall to the middle of a septum
  const tA = T_CEL1, tB = 0.95;
  for (let i = 0; i < N3; i++) {
    if (!inNodule[i]) { cell[i] = packCell(Material.Outside); continue; }
    if (cavity[i]) {
      // the cavity wall is lined: the open cells stay void (Gas), calcite sits in the rock cells below
      cell[i] = packCell(Material.Gas);
      continue;
    }
    if (crack[i]) {
      const d = Math.sqrt(dWall[i]) - 0.5;
      cell[i] = packCell(Material.FibrousCalcite);
      born[i] = (tA + (tB - tA) * Math.min(1, Math.max(0, d / W))) * totalYears;
    } else if (Math.sqrt(dCav[i]) <= lining + 0.5) {
      const d = Math.sqrt(dCav[i]) - 0.5; // 0 at the cavity wall
      cell[i] = packCell(Material.FibrousCalcite);
      born[i] = (tA + (tB - tA) * (1 - Math.min(1, Math.max(0, d / lining)))) * totalYears;
    } else {
      cell[i] = packCell(Material.Host);
      born[i] = 0;
    }
  }
  const crystalsBuf = new ArrayBuffer(MAX_CRYSTALS * CRYSTAL_WORDS * 4);
  return {
    variant: 'septarian',
    grid: { n, sizeCm },
    cell,
    born,
    crystalsF: new Float32Array(crystalsBuf),
    crystalsU: new Uint32Array(crystalsBuf),
    crystalCount: 0,
    timeline: buildSeptaTimeline(mulberry32(seed * 31 + 7)),
    totalYears,
  };
}

/** Uploads a generated volume as the GPU buffers the simulation would hand over. */
export function uploadTestVolume(device: GPUDevice, vol: TestVolume, version = 1): SimGpuState {
  const mk = (data: ArrayBufferView, usage: number, label: string) => {
    const b = device.createBuffer({ label, size: Math.max(16, Math.ceil(data.byteLength / 4) * 4), usage: usage | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(b, 0, data.buffer as ArrayBuffer, data.byteOffset, data.byteLength);
    return b;
  };
  const st = GPUBufferUsage.STORAGE;
  const timeline = device.createTexture({
    label: 'test timeline',
    size: [TIMELINE_SAMPLES, 2],
    format: 'rgba32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: timeline }, vol.timeline.buffer as ArrayBuffer, { offset: vol.timeline.byteOffset, bytesPerRow: TIMELINE_SAMPLES * 16 }, [TIMELINE_SAMPLES, 2]);
  return {
    grid: vol.grid,
    cell: mk(vol.cell, st, 'test cell'),
    born: mk(vol.born, st, 'test born'),
    crystals: mk(vol.crystalsF, st, 'test crystals'),
    crystalCount: mk(new Uint32Array([vol.crystalCount]), st, 'test crystal count'),
    timeline,
    totalYears: vol.totalYears,
    version,
  };
}
