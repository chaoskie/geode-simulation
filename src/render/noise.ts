// Small deterministic CPU helpers shared by the synthetic test volume: PRNG, value noise, Euclidean distance transform.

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

/** Integer lattice hash to [0, 1). */
export function hash3(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x9e3779b1) ^ Math.imul(seed | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1). */
export function vnoise(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const h = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h(0, 0, 0), h(1, 0, 0), ux), l(h(0, 1, 0), h(1, 1, 0), ux), uy),
    l(l(h(0, 0, 1), h(1, 0, 1), ux), l(h(0, 1, 1), h(1, 1, 1), ux), uy),
    uz,
  );
}

/** Fractal value noise, roughly in [0, 1], octaves of halving amplitude. */
export function fbm(x: number, y: number, z: number, seed: number, octaves: number): number {
  let a = 0.5, f = 1, s = 0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * vnoise(x * f, y * f, z * f, seed + i * 101);
    norm += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / norm;
}

/** Felzenszwalb 1-D squared distance transform of f (in place into out), v and z are scratch. */
function edt1d(f: Float64Array, out: Float64Array, v: Int32Array, z: Float64Array, n: number) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dq = q - v[k];
    out[q] = dq * dq + f[v[k]];
  }
}

/** Squared Euclidean distance (in cells) from every cell to the nearest cell where feature[i] != 0. Index x + n*(y + n*z). */
export function squaredDistance(feature: Uint8Array, n: number): Float64Array {
  const INF = 1e18;
  const g = new Float64Array(n * n * n);
  for (let i = 0; i < g.length; i++) g[i] = feature[i] ? 0 : INF;
  const f = new Float64Array(n), o = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  // x lines
  for (let zz = 0; zz < n; zz++) for (let y = 0; y < n; y++) {
    const base = n * (y + n * zz);
    for (let x = 0; x < n; x++) f[x] = g[base + x];
    edt1d(f, o, v, z, n);
    for (let x = 0; x < n; x++) g[base + x] = o[x];
  }
  // y lines
  for (let zz = 0; zz < n; zz++) for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = g[x + n * (y + n * zz)];
    edt1d(f, o, v, z, n);
    for (let y = 0; y < n; y++) g[x + n * (y + n * zz)] = o[y];
  }
  // z lines
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    for (let zz = 0; zz < n; zz++) f[zz] = g[x + n * (y + n * zz)];
    edt1d(f, o, v, z, n);
    for (let zz = 0; zz < n; zz++) g[x + n * (y + n * zz)] = o[zz];
  }
  return g;
}
