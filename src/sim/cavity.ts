// Deterministic CPU generator for the initial grid: outside air, host rock nodule, cavity, fluid inside.
// Frame: the box is centred on the origin, +Y is up (gravity is -Y), cell (x, y, z) has its centre at
// ((x + 0.5) / n - 0.5) * boxCm. See docs/sim-model.md.

import { Material, cellIndex, packCell, type GridSpec } from './layout';

export type Vec3 = [number, number, number];

export interface CavitySpec {
  /** Edge length of the cubic box in cm. */
  boxCm: number;
  /** Host rock nodule: ellipsoid semi-axes in cm plus low-frequency bumps. */
  nodule: { radiiCm: Vec3; bumpAmp: number; bumpFreq: number };
  cavity: {
    /** sphere and ellipsoid use radiiCm as semi-axes; lens uses [half width, half thickness, half width]. */
    shape: 'sphere' | 'ellipsoid' | 'lens';
    radiiCm: Vec3;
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
function fbm(x: number, y: number, z: number, seed: number): number {
  return (valueNoise(x, y, z, seed) + 0.5 * valueNoise(x * 2.03 + 11.1, y * 2.03 + 5.3, z * 2.03 + 7.7, seed ^ 0x51ed27)) / 1.5;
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
  let nCav = 0, nHost = 0, nOut = 0;
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const px = ((x + 0.5) / n - 0.5) * spec.boxCm;
        const py = ((y + 0.5) / n - 0.5) * spec.boxCm;
        const pz = ((z + 0.5) / n - 0.5) * spec.boxCm;
        const i = cellIndex(grid, x, y, z);
        const nd = Math.hypot(px / nrx, py / nry, pz / nrz) - 1 + spec.nodule.bumpAmp * fbm(px * nbFreq, py * nbFreq, pz * nbFreq, noduleSeed);
        if (nd >= 0) {
          cell[i] = packCell(Material.Outside);
          nOut++;
          continue;
        }
        const qx = px - cc[0], qy = py - cc[1], qz = pz - cc[2];
        let g: number;
        if (spec.cavity.shape === 'lens') {
          const g1 = Math.hypot(qx, qy - lensD, qz) / lensR - 1;
          const g2 = Math.hypot(qx, qy + lensD, qz) / lensR - 1;
          g = Math.max(g1, g2);
        } else {
          g = Math.hypot(qx / crx, qy / cry, qz / crz) - 1;
        }
        g += spec.cavity.noiseAmp * fbm(px * cvFreq, py * cvFreq, pz * cvFreq, cavitySeed);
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
          if (m === Material.Outside) return false;
        }
      }
  return true;
}

