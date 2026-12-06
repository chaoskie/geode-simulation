// CPU side of the enhydro water: where the water surface sits for a tilted geode, how much water a half keeps after a cut and
// how fast the rest runs out. Pure functions on a point cloud of the cavity, so it is unit tested without a GPU. The
// renderer turns the numbers into a plane in the ray marcher (sceneShader.ts, "waterAt").
//
// Model. The cavity holds water and a vapour bubble. Gravity is world -Y. The water fills the lowest part of the cavity, so
// its surface is a horizontal plane in world space at the height where the cavity volume below it equals the water volume
// (the bubble is the rest, at the top). The volumes come from the cell counts of the simulation (Fluid versus Gas cells, the
// sim keeps the Kell 1975 bubble fraction of `enhydroBubbleFraction` there) or from an explicit bubble fraction.
//
// A cut opens the cavity. A half keeps the water below its spill height S: the lowest world height of the cavity cells on the
// cut plane in that half (water above S finds the opening and runs out, water below it is held by the wall). The level of
// the half then falls towards min(level, S) at Torricelli speed. A bowl lying cut face up keeps its water to the rim, a half
// standing on its edge or tipped over loses it all.
import { mulMat, norm, type Mat3, type V3 } from './cut';

/** Cavity cells (Fluid or Gas) as points in cm from the grid centre, on a lattice thinned to about `maxPoints`. */
export interface CavityCloud {
  /** xyz triples in cm. */
  pts: Float32Array;
  count: number;
  /** Spacing of the lattice in cm (the thickness of the layer the cut-plane band picks up). */
  spacingCm: number;
  /** Fluid cells over Fluid plus Gas cells of the whole grid: the water share of the cavity volume (0 when there is no water). */
  waterFraction: number;
  /** Fluid and Gas cell counts of the whole grid. */
  fluidCells: number;
  gasCells: number;
}

const FLUID = 0, GAS = 7;

export function buildCavityCloud(cells: Uint32Array, n: number, sizeCm: number, maxPoints = 60000): CavityCloud {
  let fluid = 0, gas = 0;
  for (let i = 0; i < cells.length; i++) {
    const m = cells[i] & 255;
    if (m === FLUID) fluid++; else if (m === GAS) gas++;
  }
  const total = fluid + gas;
  const stride = Math.max(1, Math.ceil(Math.cbrt(total / maxPoints)));
  const cm = sizeCm / n;
  const out: number[] = [];
  for (let z = 0; z < n; z += stride) {
    for (let y = 0; y < n; y += stride) {
      for (let x = 0; x < n; x += stride) {
        const m = cells[x + n * (y + n * z)] & 255;
        if (m === FLUID || m === GAS) out.push((x + 0.5 - n / 2) * cm, (y + 0.5 - n / 2) * cm, (z + 0.5 - n / 2) * cm);
      }
    }
  }
  return { pts: Float32Array.from(out), count: out.length / 3, spacingCm: stride * cm, waterFraction: total > 0 ? fluid / total : 0, fluidCells: fluid, gasCells: gas };
}

// ---------- orientation ----------

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export function mulMat3(a: Mat3, b: Mat3): Mat3 {
  const r = new Array<number>(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r as Mat3;
}
const rotX = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const rotZ = (a: number): Mat3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

/**
 * Rotation of the geode (model to world, about the grid centre) for a tilt: first `angleX` radians about +X (nodding the top
 * toward +Z, the viewer at yaw 0, for a positive angle), then `angleZ` radians about +Z (rolling the top toward -X).
 */
export function tiltMatrix(angleX: number, angleZ: number): Mat3 {
  return mulMat3(rotZ(angleZ), rotX(angleX));
}

/** The world up direction (+Y) in the model frame of a tilted geode: the second row of the rotation. */
export function upInModel(tilt: Mat3): V3 {
  return [tilt[3], tilt[4], tilt[5]];
}

/** Height (world Y) of a model point under a tilt. */
export function worldHeight(tilt: Mat3, p: V3): number {
  return mulMat(tilt, p)[1];
}

// ---------- the water surface ----------

/**
 * Height along unit direction `up` (cm, in the frame of the cloud) at which the share of the cavity below equals
 * `waterFraction`. With no water it is below every cell, with a full cavity above every cell.
 */
export function waterLevelAlong(cloud: CavityCloud, up: V3, waterFraction: number): number {
  const u = norm(up);
  const n = cloud.count;
  if (n === 0) return 0;
  const h = new Float32Array(n);
  for (let i = 0; i < n; i++) h[i] = cloud.pts[i * 3] * u[0] + cloud.pts[i * 3 + 1] * u[1] + cloud.pts[i * 3 + 2] * u[2];
  h.sort();
  const half = cloud.spacingCm * 0.5;
  const f = Math.max(0, Math.min(1, waterFraction));
  if (f <= 0) return h[0] - half;
  if (f >= 1) return h[n - 1] + half;
  const x = f * n - 0.5; // cell k stands for the quantile (k + 0.5) / n
  const k = Math.max(0, Math.min(n - 2, Math.floor(x)));
  const t = Math.max(0, Math.min(1, x - k));
  return h[k] * (1 - t) + h[k + 1] * t;
}

/** Volume fraction of the bubble: an explicit one wins, else what the cell counts say. */
export function bubbleFractionOf(cloud: CavityCloud, override?: number | null): number {
  if (override !== null && override !== undefined) return Math.max(0, Math.min(1, override));
  return cloud.fluidCells + cloud.gasCells > 0 ? 1 - cloud.waterFraction : 0;
}

/** Water level (cm along world up, which is also the world height) of the whole geode under a tilt. */
export function wholeWaterLevel(cloud: CavityCloud, tilt: Mat3, bubbleFraction: number): number {
  return waterLevelAlong(cloud, upInModel(tilt), 1 - bubbleFraction);
}

// ---------- cutting and draining ----------

/**
 * The cavity cells on the cut plane of one half: cloud points within `width` cm of the plane on that side (A is the side
 * with dot(normal, p) > offset). They are the opening the water can leave through.
 */
export function openingBand(cloud: CavityCloud, normal: V3, offset: number, side: 'A' | 'B', width = cloud.spacingCm): Float32Array {
  const n = norm(normal);
  const out: number[] = [];
  for (let i = 0; i < cloud.count; i++) {
    const x = cloud.pts[i * 3], y = cloud.pts[i * 3 + 1], z = cloud.pts[i * 3 + 2];
    const d = x * n[0] + y * n[1] + z * n[2] - offset;
    if (side === 'A' ? d >= 0 && d <= width : d < 0 && d >= -width) out.push(x, y, z);
  }
  return Float32Array.from(out);
}

/**
 * Spill height of a half: the lowest world height of its opening cells once the half is posed (`rot` about `hinge`, the book
 * opening) and the whole is tilted. Infinity when the plane misses the cavity (nothing to leak through).
 */
export function spillHeight(band: Float32Array, rot: Mat3, hinge: V3, tilt: Mat3 = IDENTITY): number {
  let low = Infinity;
  for (let i = 0; i < band.length; i += 3) {
    const r = mulMat(rot, [band[i] - hinge[0], band[i + 1] - hinge[1], band[i + 2] - hinge[2]]);
    const w = mulMat(tilt, [r[0] + hinge[0], r[1] + hinge[1], r[2] + hinge[2]]);
    if (w[1] < low) low = w[1];
  }
  return low;
}

/** Torricelli constant: a head of 3 cm takes 2.5 s to drain, so the 6 cm of a big cavity takes about 3.5 s. */
export const DRAIN_K = (2 * Math.sqrt(3)) / 2.5;

/**
 * One step of draining. The speed of the surface follows the square root of the head above `target` (Torricelli): sqrt(head)
 * falls linearly in time. Never rises, never falls below the target.
 */
export function drainStep(level: number, target: number, dt: number, k = DRAIN_K): number {
  if (!(level > target) || dt <= 0) return level;
  const s = Math.sqrt(level - target) - (k * dt) / 2;
  return s > 0 ? target + s * s : target;
}

/** Seconds a head of `head` cm takes to drain. */
export const drainTime = (head: number, k = DRAIN_K) => (2 * Math.sqrt(Math.max(0, head))) / k;

/** Seconds the water line stays put after a cut: a saw leaves the geode intact for a moment, a crack lets go at once. */
export const holdSeconds = (style: 'crack' | 'saw') => (style === 'saw' ? 1.2 : 0.15);

/** Where a drain stands after `seconds` with a fixed target, from a start level: the hold, then the Torricelli fall. */
export function levelAfter(start: number, target: number, seconds: number, hold: number): number {
  return drainStep(start, target, Math.max(0, seconds - hold));
}

