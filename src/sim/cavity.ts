// Deterministic CPU generator for the initial grid: outside air, host rock nodule, cavity, fluid inside.
// Frame: the box is centred on the origin, +Y is up (gravity is -Y), cell (x, y, z) has its centre at
// ((x + 0.5) / n - 0.5) * boxCm. See docs/sim-model.md.

import { Material, cellIndex, isOutsideMat, packCell, type GridSpec } from './layout';

export type Vec3 = [number, number, number];

/**
 * Crack-network cavity (thunderegg star, septarian cracks), see docs/sim-model.md "Crack cavity".
 * Lengths are in cm. All of it is our reading of Staples 1965 and Pratt 2001, not a published construction.
 */
export interface CrackSpec {
  /** 'dodecahedron': 12 sectors around the face normals (thunderegg). { random: n }: n jittered Fibonacci directions (septarian). */
  partition: 'dodecahedron' | { random: number };
  /** Full opening of a crack at the centre (w0 is half of it, the crack is symmetric about the bisector plane). */
  widthCm: number;
  /** Exponent k of the taper w(r) = w0 (1 - r / Rc)^k. 1 gives straight wedges with sharp tips. */
  taperExp: number;
  /** Rc as a fraction of radiiCm[0]: where the radial cracks close. */
  reachFrac: number;
  /** Radius of the central void. */
  coreRadiusCm: number;
  /**
   * Polygonal core: the central void is the cell set where max_i dot(n_i, p) < coreFaceCm, a polyhedron bounded by the partition planes
   * (a polygon in a cut), instead of a sphere. Added to coreRadiusCm (either one makes a cell core). Default off.
   */
  coreFaceCm?: number;
  /**
   * Irregular centre (septarian, issue 41): relative amplitude of a low-frequency value-noise modulation of the central void radius
   * (both the sphere and the polygonal core), so the void is lobed instead of a regular polygon. 0 or unset: no modulation. Default off.
   */
  coreWobble?: number;
  /** Share of the sector boundaries that open (chosen per sector pair from the seed). Fewer, wider arms. Default 1: all open. */
  openFrac?: number;
  /** Angular jitter of the partition directions as a fraction of their spacing (default 0.2 dodecahedron, 0.35 random). */
  jitter?: number;
  /** Partial concentric cracks (septarian). radiusFrac is r_k / radiiCm[0]. */
  shells?: { radiusFrac: number; widthCm: number }[];
  /** Share of the sectors a shell crosses (default 0.6, chosen per sector from the seed). */
  shellCoverage?: number;
  /** Exterior ribs, both in cm: nodule radius + ribAmp * exp(-(gap / ribW)^2), gap = distance to the nearest sector boundary. */
  ribAmp?: number;
  ribW?: number;
  /**
   * Block network (septarian): a second, centre-independent partition. `count` seed points are drawn in the ball of radius Rc (minimum
   * spacing enforced), and the walls between neighbouring Voronoi cells open as thin cracks, so the body is cut into polygonal blocks.
   * widthCm is the full opening at the centre, tapering like the radial cracks (exponent taperExp, default taperExp of the crack, zero at Rc).
   * Default off.
   */
  blocks?: { count: number; widthCm: number; taperExp?: number; /** Floor of the opening in cm until Rc (the thin outer cracks keep about a cell and reach the rim instead of fading out). Default 0. */ minWidthCm?: number };
}

/**
 * Cauliflower nodule (keokuk, issue 49): a union of overlapping spheres from the seed, see docs/sim-model.md "Cauliflower cavity".
 * The nodule outline is the union at the scale of `nodule.radiiCm[0]`; a cavity of shape 'cauliflower' is the same union shrunk about
 * the origin to `cavity.radiiCm[0]`, so the wall keeps the lobes and its thickness follows the radius ratio.
 */
export interface CauliflowerSpec {
  /** Number of spheres, drawn from this inclusive range by the seed (5 to 12). */
  lobes: [number, number];
  /** Distance of a sphere centre from the origin as a fraction of the nodule radius (0 is one sphere, 0.45 is deeply lobed). */
  spreadFrac: number;
  /** Relative variation of the centre distance and of the reach of each sphere (0 to 0.5). */
  jitter: number;
  /**
   * Small knobs all over the outline (issue 49, ref-13): a Worley (cellular) bump field on the nodule surface. `spacingCm` is the mean
   * distance between knob centres, `ampCm` their height; the field is `ampCm * (k - 0.4)` with k in [0, 1] the knob profile, so the
   * outline moves out by up to 0.6 ampCm at a knob centre and in by 0.4 ampCm between knobs. Default off (outline unchanged).
   */
  knobs?: { spacingCm: number; ampCm: number };
}

export interface CavitySpec {
  /** Edge length of the cubic box in cm. */
  boxCm: number;
  /** Optional cauliflower outline (union of spheres): replaces the ellipsoid of the nodule, and is the cavity when its shape is 'cauliflower'. */
  cauliflower?: CauliflowerSpec;
  /** Host rock nodule: ellipsoid semi-axes in cm plus low-frequency bumps (with `cauliflower`, only radiiCm[0] and the bumps are used). */
  nodule: { radiiCm: Vec3; bumpAmp: number; bumpFreq: number };
  cavity: {
    /** sphere and ellipsoid use radiiCm as semi-axes; lens uses [half width, half thickness, half width]. */
    shape: 'sphere' | 'ellipsoid' | 'lens' | 'crack' | 'cauliflower';
    /** crack: radiiCm[0] is the scale of the star (reach = reachFrac * radiiCm[0]); the other two are ignored. */
    radiiCm: Vec3;
    /** Required when shape is 'crack'. */
    crack?: CrackSpec;
    centreCm?: Vec3;
    /**
     * Flattened floor (Parana cap shape): the cavity is cut by the plane y = centre.y + floorLevel * radiiCm[1].
     * -1 or lower means no cut, 0 is a half dome.
     */
    floorLevel?: number;
    /** Surface noise: relative amplitude (fraction of the radius) and features per diameter. */
    noiseAmp: number;
    noiseFreq: number;
  };
}

export interface CavityGrid {
  grid: GridSpec;
  /** u32 per cell: material in bits 0-7 (crystal id 0). */
  cell: Uint32Array;
  /** f32 per cell, -1 everywhere (nothing is solid by growth yet). */
  born: Float32Array;
  centreCells: Vec3;
  counts: { cavity: number; host: number; outside: number };
  cellCm: number;
  cavityVolumeCm3: number;
  hostVolumeCm3: number;
}

/** Small deterministic PRNG (mulberry32), exposed for tests and tools. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3i(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1) ^ Math.imul(seed | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise in [-1, 1], pure function of position and seed (no streaming state, so order independent). */
export function valueNoise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  let acc = 0;
  for (let dz = 0; dz < 2; dz++)
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
        acc += w * (hash3i(ix + dx, iy + dy, iz + dz, seed) * 2 - 1);
      }
  return acc;
}

/** Two octaves of value noise, roughly in [-1, 1]. */
export function fbm(x: number, y: number, z: number, seed: number): number {
  return (valueNoise(x, y, z, seed) + 0.5 * valueNoise(x * 2.03 + 11.1, y * 2.03 + 5.3, z * 2.03 + 7.7, seed ^ 0x51ed27)) / 1.5;
}

// ---- crack network ------------------------------------------------------------------------------------------------

export interface CrackField {
  /** Sector index and gap (cm) to the nearest neighbouring sector at p (cavity-centred coordinates). */
  gapAt(x: number, y: number, z: number): { sector: number; gap: number };
  /** True when p (cavity-centred, cm) is in the crack cavity: radial cracks, shells or the central void. `noise` is a relative perturbation. */
  inside(x: number, y: number, z: number, noise?: number): boolean;
  /** Reach Rc of the radial cracks in cm. */
  reachCm: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function randomRotation(rng: () => number): number[] {
  // uniform quaternion (Shoemake), as a row-major 3x3
  const u1 = rng(), u2 = rng() * 2 * Math.PI, u3 = rng() * 2 * Math.PI;
  const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  const x = a * Math.sin(u2), y = a * Math.cos(u2), z = b * Math.sin(u3), w = b * Math.cos(u3);
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}

const norm3 = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Unit sector directions: the 12 face normals of a dodecahedron (icosahedron vertices) or jittered Fibonacci points. */
export function crackDirections(partition: CrackSpec['partition'], seed: number, jitter?: number): Vec3[] {
  const rng = mulberry32((seed ^ 0x7c4a9e35) | 0);
  const rot = randomRotation(rng);
  let dirs: Vec3[] = [];
  let spacing: number;
  if (partition === 'dodecahedron') {
    const f = (1 + Math.sqrt(5)) / 2;
    for (const s1 of [-1, 1])
      for (const s2 of [-1, 1]) dirs.push([0, s1, s2 * f], [s1, s2 * f, 0], [s2 * f, 0, s1]);
    dirs = dirs.map(norm3);
    spacing = 1.107; // angle between neighbouring face normals, atan(2)
  } else {
    const count = Math.max(2, Math.round(partition.random));
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count, r = Math.sqrt(1 - y * y), a = i * GOLDEN_ANGLE;
      dirs.push([r * Math.cos(a), y, r * Math.sin(a)]);
    }
    spacing = Math.sqrt((4 * Math.PI) / count);
  }
  const j = (jitter ?? (partition === 'dodecahedron' ? 0.2 : 0.35)) * spacing;
  return dirs.map((d) => {
    const [x, y, z] = norm3([d[0] + j * (rng() * 2 - 1), d[1] + j * (rng() * 2 - 1), d[2] + j * (rng() * 2 - 1)]);
    return norm3([rot[0] * x + rot[1] * y + rot[2] * z, rot[3] * x + rot[4] * y + rot[5] * z, rot[6] * x + rot[7] * y + rot[8] * z]);
  });
}

/** Builds the crack field. A pure function of position and seed: nothing is kept between calls. */
export function makeCrackField(crack: CrackSpec, scaleCm: number, seed: number): CrackField {
  const dirs = crackDirections(crack.partition, seed, crack.jitter);
  const m = dirs.length;
  // bisector normals, normalize(n_i - n_j), for every ordered pair
  const bis = new Float64Array(m * m * 3);
  for (let i = 0; i < m; i++)
    for (let j = 0; j < m; j++) {
      if (i === j) continue;
      const v = norm3([dirs[i][0] - dirs[j][0], dirs[i][1] - dirs[j][1], dirs[i][2] - dirs[j][2]]);
      bis.set(v, (i * m + j) * 3);
    }
  const rc = crack.reachFrac * scaleCm;
  const w0 = crack.widthCm / 2;
  const k = crack.taperExp;
  const r0 = crack.coreRadiusCm;
  const shells = crack.shells ?? [];
  const coverage = crack.shellCoverage ?? 0.6;
  const shellEnd = 0.8 * scaleCm;
  const faceR = crack.coreFaceCm ?? 0;
  const wobble = crack.coreWobble ?? 0;
  const openFrac = crack.openFrac ?? 1;
  const openSeed = seed ^ 0x2b7e1516;
  const pairOpen = (i: number, j: number) => openFrac >= 1 || hash3i(Math.min(i, j), Math.max(i, j), 29, openSeed) < openFrac;
  let sites: Float64Array | undefined;
  const bl = crack.blocks;
  if (bl && bl.count > 1) {
    const rng = mulberry32((seed ^ 0x4d2c91a7) | 0);
    const pts: number[] = [];
    let minD = 1.6 * rc * Math.cbrt(1 / bl.count);
    for (let tries = 0; pts.length < bl.count * 3; tries++) {
      if (tries > 4000) { minD *= 0.9; tries = 0; }
      const u = rng() * 2 - 1, a = rng() * 2 * Math.PI, rr = rc * 1.05 * Math.cbrt(rng()), q = Math.sqrt(1 - u * u);
      const c: Vec3 = [rr * q * Math.cos(a), rr * u, rr * q * Math.sin(a)];
      let ok = true;
      for (let i = 0; i < pts.length; i += 3) if (Math.hypot(pts[i] - c[0], pts[i + 1] - c[1], pts[i + 2] - c[2]) < minD) { ok = false; break; }
      if (ok) pts.push(c[0], c[1], c[2]);
    }
    sites = Float64Array.from(pts);
  }
  const bmin = (bl?.minWidthCm ?? 0) / 2, bw0 = bl ? bl.widthCm / 2 : 0, bk = bl?.taperExp ?? k;
  const blockGap = (x: number, y: number, z: number) => {
    const s = sites!;
    let d1 = Infinity, d2 = Infinity, i1 = -1, i2 = -1;
    for (let i = 0; i < s.length; i += 3) {
      const dx = x - s[i], dy = y - s[i + 1], dz = z - s[i + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; }
    }
    const sep = Math.hypot(s[i1] - s[i2], s[i1 + 1] - s[i2 + 1], s[i1 + 2] - s[i2 + 2]) || 1;
    return (d2 - d1) / (2 * sep);
  };
  const gapAt = (x: number, y: number, z: number) => {
    let best = -Infinity, si = 0;
    for (let i = 0; i < m; i++) {
      const d = dirs[i][0] * x + dirs[i][1] * y + dirs[i][2] * z;
      if (d > best) { best = d; si = i; }
    }
    let gap = Infinity;
    for (let j = 0; j < m; j++) {
      if (j === si) continue;
      const o = (si * m + j) * 3;
      const g = bis[o] * x + bis[o + 1] * y + bis[o + 2] * z;
      if (g < gap) gap = g;
    }
    return { sector: si, gap };
  };
  const inside = (x: number, y: number, z: number, noise = 0) => {
    const r = Math.hypot(x, y, z);
    const wob = wobble > 0 ? 1 + wobble * valueNoise((x / (r || 1)) * 1.6 + 3.7, (y / (r || 1)) * 1.6 + 1.3, (z / (r || 1)) * 1.6 + 8.1, seed ^ 0x6a09e667) : 1;
    if (r < r0 * wob * (1 + noise)) return true;
    const { sector, gap: gap0 } = gapAt(x, y, z);
    let gap = gap0;
    if (openFrac < 1) {
      gap = Infinity;
      for (let j = 0; j < m; j++) {
        if (j === sector || !pairOpen(sector, j)) continue;
        const o = (sector * m + j) * 3;
        const g = bis[o] * x + bis[o + 1] * y + bis[o + 2] * z;
        if (g < gap) gap = g;
      }
    }
    if (faceR > 0) {
      let d = -Infinity;
      for (let i = 0; i < m; i++) d = Math.max(d, dirs[i][0] * x + dirs[i][1] * y + dirs[i][2] * z);
      if (d < faceR * wob * (1 + noise)) return true;
    }
    if (r < rc && gap < w0 * Math.pow(1 - r / rc, k) * (1 + noise)) return true;
    if (sites && r < rc && blockGap(x, y, z) < Math.max(bw0 * Math.pow(1 - r / rc, bk), bmin) * (1 + noise)) return true;
    for (let s = 0; s < shells.length; s++) {
      const rk = shells[s].radiusFrac * scaleCm;
      if (rk >= shellEnd) continue;
      // a shell only crosses some sectors, chosen from the seed
      if (hash3i(sector, s, 17, seed ^ 0x1f3d5b79) > coverage) continue;
      const wc = (shells[s].widthCm / 2) * (1 - rk / shellEnd) * (1 + noise);
      if (Math.abs(r - rk) < wc) return true;
    }
    return false;
  };
  return { gapAt, inside, reachCm: rc };
}

export interface LobeOptions {
  /** Unit normal of the cut plane (default +Z, the grid's xy-plane). */
  normal?: Vec3;
  /** Offset of the plane along the normal in cm (0 is a central cut). */
  offsetCm?: number;
  /** Number of angles sampled (default 360). */
  angles?: number;
  /** Moving-average window in degrees (default 18). */
  smoothDeg?: number;
  /** A lobe is a run where the smoothed radius exceeds core + frac * (max - core) (default 0.3). */
  frac?: number;
}

/** Cavity radius against angle in a cut plane: the largest radius at which the crack cavity is hit along each ray. */
export function crackRadiusProfile(field: CrackField, maxR: number, opts: LobeOptions = {}): number[] {
  const normal = norm3(opts.normal ?? [0, 0, 1]);
  const off = opts.offsetCm ?? 0;
  const na = opts.angles ?? 360;
  const t: Vec3 = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3([normal[1] * t[2] - normal[2] * t[1], normal[2] * t[0] - normal[0] * t[2], normal[0] * t[1] - normal[1] * t[0]]);
  const v: Vec3 = [normal[1] * u[2] - normal[2] * u[1], normal[2] * u[0] - normal[0] * u[2], normal[0] * u[1] - normal[1] * u[0]];
  const step = maxR / 400;
  const out: number[] = [];
  for (let a = 0; a < na; a++) {
    const th = (2 * Math.PI * a) / na, c = Math.cos(th), s = Math.sin(th);
    let hit = 0;
    for (let r = step; r <= maxR; r += step) {
      const x = r * (c * u[0] + s * v[0]) + off * normal[0];
      const y = r * (c * u[1] + s * v[1]) + off * normal[1];
      const z = r * (c * u[2] + s * v[2]) + off * normal[2];
      if (field.inside(x, y, z)) hit = r;
    }
    out.push(hit);
  }
  return out;
}

/** Counts the lobes (circular runs of the smoothed radius above a level) of a profile from crackRadiusProfile. */
export function countLobes(profile: number[], coreCm: number, opts: Pick<LobeOptions, 'smoothDeg' | 'frac'> = {}): number {
  const n = profile.length;
  const half = Math.max(0, Math.round((((opts.smoothDeg ?? 18) / 360) * n) / 2));
  const sm = profile.map((_, i) => {
    let acc = 0;
    for (let d = -half; d <= half; d++) acc += profile[(i + d + n) % n];
    return acc / (2 * half + 1);
  });
  const mx = Math.max(...sm);
  if (!(mx > coreCm)) return 0;
  const level = coreCm + (opts.frac ?? 0.3) * (mx - coreCm);
  const above = sm.map((v) => v > level);
  if (above.every(Boolean)) return 1;
  let runs = 0;
  for (let i = 0; i < n; i++) if (above[i] && !above[(i + n - 1) % n]) runs++;
  return runs;
}

/** Lobes seen in a cut of a crack cavity (the S5 metric). */
export function crackLobes(spec: CavitySpec, seed: number, opts: LobeOptions = {}): number {
  const c = spec.cavity.crack;
  if (!c) throw new Error('crackLobes: spec has no crack cavity');
  const field = makeCrackField(c, spec.cavity.radiiCm[0], seed);
  return countLobes(crackRadiusProfile(field, spec.cavity.radiiCm[0], opts), Math.max(c.coreRadiusCm, c.coreFaceCm ?? 0), opts);
}

export interface CauliflowerLobe { c: Vec3; r: number }

/**
 * Spheres of a cauliflower nodule of unit radius, a pure function of the seed. Centre i lies at distance a_i = spreadFrac (1 + jitter u)
 * along a jittered Fibonacci direction, and its radius is r_i = a_i + (1 - spreadFrac)(1 - jitter v) >= a_i (then everything is divided by the largest reach), so every sphere contains the
 * origin: the union is connected and star-shaped, and a copy shrunk about the origin lies inside the original (a closed wall).
 */
export function cauliflowerLobes(spec: CauliflowerSpec, seed: number): CauliflowerLobe[] {
  const rng = mulberry32((seed ^ 0x5bd1e995) | 0);
  const lo = Math.min(12, Math.max(5, Math.round(spec.lobes[0]))), hi = Math.min(12, Math.max(lo, Math.round(spec.lobes[1])));
  const count = lo + Math.floor(rng() * (hi - lo + 1));
  const dirs = crackDirections({ random: count }, seed ^ 0x2545f491, 0.3);
  const j = Math.min(0.5, Math.max(0, spec.jitter));
  const raw = dirs.map((d) => {
    const a = spec.spreadFrac * (1 + j * (rng() * 2 - 1));
    const r = a + (1 - spec.spreadFrac) * (1 - j * rng());
    return { c: [d[0] * a, d[1] * a, d[2] * a] as Vec3, r };
  });
  // normalise so the farthest point of the union is at distance 1 (the radius in the spec is then the largest reach)
  const reach = Math.max(...raw.map((l) => Math.hypot(...l.c) + l.r));
  return raw.map((l) => ({ c: [l.c[0] / reach, l.c[1] / reach, l.c[2] / reach] as Vec3, r: l.r / reach }));
}

/** Signed distance-like value of the union of lobes scaled by `scale` (cm) about the origin: negative inside. */
export function cauliflowerField(lobes: CauliflowerLobe[], scale: number, x: number, y: number, z: number): number {
  let m = Infinity;
  for (const l of lobes) {
    const g = Math.hypot(x - l.c[0] * scale, y - l.c[1] * scale, z - l.c[2] * scale) / (l.r * scale) - 1;
    if (g < m) m = g;
  }
  return m;
}

/** Knob profile in [0, 1] of a Worley field at p (cm): 1 at a knob centre, 0 at 0.75 spacing from it. Pure function of position and seed. */
export function knobProfile(x: number, y: number, z: number, spacingCm: number, seed: number): number {
  const qx = x / spacingCm, qy = y / spacingCm, qz = z / spacingCm;
  const ix = Math.floor(qx), iy = Math.floor(qy), iz = Math.floor(qz);
  let d1 = Infinity;
  for (let dz = -1; dz <= 1; dz++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy, cz = iz + dz;
        const fx = cx + 0.15 + 0.7 * hash3i(cx, cy, cz, seed), fy = cy + 0.15 + 0.7 * hash3i(cx, cy, cz, seed ^ 0x1b873593), fz = cz + 0.15 + 0.7 * hash3i(cx, cy, cz, seed ^ 0x85ebca6b);
        const d = Math.hypot(qx - fx, qy - fy, qz - fz);
        if (d < d1) d1 = d;
      }
  const t = Math.max(0, 1 - d1 / 0.75);
  return t * t * (3 - 2 * t);
}

export function generateCavity(spec: CavitySpec, n: number, seed: number): CavityGrid {
  const grid: GridSpec = { n, sizeCm: spec.boxCm };
  const total = n * n * n;
  const cell = new Uint32Array(total);
  const born = new Float32Array(total).fill(-1);
  const h = spec.boxCm / n;
  const cc = spec.cavity.centreCm ?? [0, 0, 0];
  const [nrx, nry, nrz] = spec.nodule.radiiCm;
  const [crx, cry, crz] = spec.cavity.radiiCm;
  const noduleSeed = (seed ^ 0xa5a5a5a5) | 0;
  const cavitySeed = (seed ^ 0x3c3c3c3c) | 0;
  const nbFreq = spec.nodule.bumpFreq / (2 * Math.max(nrx, nry, nrz));
  const cvFreq = spec.cavity.noiseFreq / (2 * Math.max(crx, cry, crz));
  const floorLevel = spec.cavity.floorLevel ?? -1;
  // lens: two spheres of radius Rl whose intersection has half width a and half thickness b
  const a = crx, b = cry;
  const lensR = (a * a + b * b) / (2 * b);
  const lensD = lensR - b;
  const crack = spec.cavity.shape === 'crack' ? spec.cavity.crack : undefined;
  if (spec.cavity.shape === 'crack' && !crack) throw new Error('crack cavity without a crack spec');
  const field = crack ? makeCrackField(crack, crx, seed) : undefined;
  const ribAmp = crack?.ribAmp ?? 0, ribW = crack?.ribW ?? 1;
  const nodRef = Math.min(nrx, nry, nrz);
  const cauli = spec.cauliflower ? cauliflowerLobes(spec.cauliflower, seed) : undefined;
  const knobs = spec.cauliflower?.knobs;
  const knobSeed = (seed ^ 0x7f4a7c15) | 0;
  if (spec.cavity.shape === 'cauliflower' && !cauli) throw new Error('cauliflower cavity without a cauliflower spec');
  let nCav = 0, nHost = 0, nOut = 0;
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const px = ((x + 0.5) / n - 0.5) * spec.boxCm;
        const py = ((y + 0.5) / n - 0.5) * spec.boxCm;
        const pz = ((z + 0.5) / n - 0.5) * spec.boxCm;
        const i = cellIndex(grid, x, y, z);
        let nd = (cauli ? cauliflowerField(cauli, nrx, px, py, pz) : Math.hypot(px / nrx, py / nry, pz / nrz) - 1) + spec.nodule.bumpAmp * fbm(px * nbFreq, py * nbFreq, pz * nbFreq, noduleSeed);
        if (knobs) nd -= (knobs.ampCm / nrx) * (knobProfile(px, py, pz, knobs.spacingCm, knobSeed) - 0.4);
        if (field && ribAmp > 0) {
          // exterior ribs along the crack sheets: the nodule radius grows where a sector boundary reaches the surface
          const gp = field.gapAt(px - cc[0], py - cc[1], pz - cc[2]).gap / ribW;
          nd -= (ribAmp / nodRef) * Math.exp(-gp * gp);
        }
        if (nd >= 0) {
          cell[i] = packCell(Material.Outside);
          nOut++;
          continue;
        }
        const qx = px - cc[0], qy = py - cc[1], qz = pz - cc[2];
        let g: number;
        if (field) {
          const nz = spec.cavity.noiseAmp * fbm(px * cvFreq, py * cvFreq, pz * cvFreq, cavitySeed);
          g = field.inside(qx, qy, qz, nz) ? -1 : 1;
        } else if (spec.cavity.shape === 'cauliflower') {
          g = cauliflowerField(cauli!, crx, qx, qy, qz);
        } else if (spec.cavity.shape === 'lens') {
          const g1 = Math.hypot(qx, qy - lensD, qz) / lensR - 1;
          const g2 = Math.hypot(qx, qy + lensD, qz) / lensR - 1;
          g = Math.max(g1, g2);
        } else {
          g = Math.hypot(qx / crx, qy / cry, qz / crz) - 1;
        }
        if (!field) g += spec.cavity.noiseAmp * fbm(px * cvFreq, py * cvFreq, pz * cvFreq, cavitySeed);
        const aboveFloor = floorLevel <= -1 || qy > floorLevel * cry;
        if (g < 0 && aboveFloor) {
          cell[i] = packCell(Material.Fluid);
          nCav++;
        } else {
          cell[i] = packCell(Material.Host);
          nHost++;
        }
      }
  const cm3 = h * h * h;
  return {
    grid,
    cell,
    born,
    centreCells: [((cc[0] / spec.boxCm) + 0.5) * n, ((cc[1] / spec.boxCm) + 0.5) * n, ((cc[2] / spec.boxCm) + 0.5) * n],
    counts: { cavity: nCav, host: nHost, outside: nOut },
    cellCm: h,
    cavityVolumeCm3: nCav * cm3,
    hostVolumeCm3: nHost * cm3,
  };
}

/** True when no cavity cell has a face neighbour that is Outside or off-grid (the host wall is closed). */
export function cavityIsEnclosed(g: CavityGrid): boolean {
  const { n } = g.grid;
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if ((g.cell[cellIndex(g.grid, x, y, z)] & 0xff) !== Material.Fluid) continue;
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const xx = x + dx, yy = y + dy, zz = z + dz;
          if (xx < 0 || yy < 0 || zz < 0 || xx >= n || yy >= n || zz >= n) return false;
          const m = g.cell[cellIndex(g.grid, xx, yy, zz)] & 0xff;
          if (isOutsideMat(m)) return false;
        }
      }
  return true;
}

