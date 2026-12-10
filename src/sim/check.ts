// Headless verification page logic: runs one preset to the end, prints metrics and timing and renders PNG sections
// (central XZ and XY cuts coloured by material, born time and crystal id). Driven by scripts/sim-check.mjs.
// Query: ?preset=id&n=128&seed=1&snap=0.4,0.7 (optional intermediate snapshots as fractions of the timeline),
// p.key=value parameter overrides, dur=1,0.8,... stage duration multipliers (hill climbing), noimg=1 to skip the PNGs.

import { initGpu } from '../gpu';
import {
  CELL_CRYSTAL_SHIFT, CHEM_FE_MAX_PPM, CRYSTAL_BYTES, CRYSTAL_FE_WORD, Material, MAX_CRYSTALS, isBandedMat, isCrystalMat, isLayerMat,
  isOutsideMat, isRockMat, isVoidMat, isWaterMat, unpackFeRecord,
} from './layout';
import { getPreset, type Preset } from './presets';
import { amorphousSilicaSolubilityPpm } from './chemistry';
import type { ParamValues } from './params';
import { compositionAt, stageStarts } from './timeline';
import { readBuffer, Simulation, type SimMetrics } from './simulation';
import { starMetrics, type StarMetrics } from './starMetrics';

type RGB = [number, number, number];
const MATERIAL_RGB: Record<number, RGB> = {
  [Material.Fluid]: [20, 40, 90],
  [Material.Host]: [70, 62, 58],
  [Material.Celadonite]: [70, 150, 80],
  [Material.Chalcedony]: [190, 200, 215],
  [Material.OpalCT]: [235, 160, 175],
  [Material.Quartz]: [245, 245, 250],
  [Material.Calcite]: [235, 205, 120],
  [Material.Gas]: [0, 0, 0],
  [Material.Outside]: [14, 14, 18],
};

const hashColour = (id: number): RGB => {
  let h = Math.imul(id, 0x9e3779b1) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  return [80 + (h & 0x7f), 80 + ((h >>> 8) & 0x7f), 80 + ((h >>> 16) & 0x7f)];
};

const turbo = (t: number): RGB => {
  const x = Math.min(1, Math.max(0, t));
  const r = 0.5 + 0.5 * Math.sin(6.2832 * (x * 0.85 + 0.0));
  const g = 0.5 + 0.5 * Math.sin(6.2832 * (x * 0.85 + 0.33));
  const b = 0.5 + 0.5 * Math.sin(6.2832 * (x * 0.85 + 0.66));
  return [60 + 195 * r, 60 + 195 * g, 60 + 195 * b];
};

interface Snapshot {
  n: number;
  cell: Uint32Array;
  born: Float32Array;
  total: number;
  centre: [number, number, number];
  preset: Preset;
  bandAt: (born: number) => RGB;
  feAt: (born: number) => number;
}

/**
 * Fluid chemistry of a stage for the stage log (issue 52): pH, the range of the flocculation F and what sets it, the inflow S_am against
 * the sol threshold S_crit, and the share of the stage in which the inflow is above S_crit. Sampled from the timeline at 400 points, so it
 * describes the supply, not the fluid of each cell. Empty for a stage that neither has a fluid block nor grows a silica layer.
 */
function fluidSummary(preset: Preset, params: ParamValues, si: number): string {
  const s = preset.stages[si];
  const layer = s.phases.some((ph) => ph === 'chalcedony' || ph === 'opal' || ph === 'celadonite');
  if (!s.fluid && !layer) return '';
  const t0 = stageStarts(preset)[si];
  let fMin = Infinity, fMax = -Infinity, sMax = 0, crit = Infinity, above = 0, pH = 0;
  const by = new Set<string>();
  const N = 400;
  for (let k = 0; k < N; k++) {
    const c = compositionAt(preset, params, t0 + ((k + 0.5) / N) * s.durationYears);
    const sAm = c.silicaPpm / amorphousSilicaSolubilityPpm(c.tempC);
    fMin = Math.min(fMin, c.fluid.flocculation);
    fMax = Math.max(fMax, c.fluid.flocculation);
    if (c.fluid.flocBy !== 'none') by.add(c.fluid.flocBy);
    sMax = Math.max(sMax, sAm);
    crit = Math.min(crit, c.fluid.sCrit);
    if (sAm > c.fluid.sCrit) above++;
    pH += c.fluid.pH / N;
  }
  const f = fMin === fMax ? fMin.toFixed(2) : `${fMin.toFixed(2)}..${fMax.toFixed(2)}`;
  return `; fluid pH ${pH.toFixed(1)}, F ${f}${by.size ? ` (${[...by].join(', ')})` : ''}, inflow S_am max ${sMax.toFixed(2)} vs S_crit ${crit.toFixed(2)}, above S_crit ${((above / N) * 100).toFixed(0)} %`;
}

export async function snapshot(sim: Simulation): Promise<Snapshot> {
  const n = sim.grid.n;
  const dev = sim.device;
  const st = sim.state;
  const [cell, born] = await Promise.all([readBuffer(dev, st.cell, n ** 3 * 4), readBuffer(dev, st.born, n ** 3 * 4)]);
  const params = sim.params;
  // band colour from the recorded fluid composition at the time the cell formed: pigment reddens, weak supply darkens
  const bandAt = (b: number): RGB => {
    const c = compositionAt(sim.preset, params, b);
    const k = 0.55 + 0.45 * c.pulseWeight;
    const pig = c.pigment;
    return [(200 + 55 * pig) * k, (205 - 120 * pig) * k, (215 - 150 * pig) * k];
  };
  return { n, cell: new Uint32Array(cell), born: new Float32Array(born), total: sim.totalYears, centre: sim.cavity.centreCells, preset: sim.preset, bandAt, feAt: (b: number) => compositionAt(sim.preset, params, b).fePpm };
}

type Mode = 'material' | 'born' | 'band' | 'crystal';

function colour(s: Snapshot, i: number, mode: Mode): RGB {
  const c = s.cell[i];
  const m = c & 0xff;
  const id = c >>> CELL_CRYSTAL_SHIFT;
  const base = MATERIAL_RGB[m] ?? [255, 0, 255];
  if (mode === 'material') {
    if (m === Material.Quartz && id && s.born[i] >= 0) {
      // amethyst where the fluid carried more than about 20 ppm Fe when the cell formed (the renderer reads the timeline the same way)
      if (s.feAt(s.born[i]) > 20) return [170, 120, 220];
    }
    return base;
  }
  if (mode === 'born') {
    if (!isLayerMat(m) && !isCrystalMat(m)) return base;
    const b = s.born[i];
    return b < 0 ? base : turbo(b / s.total);
  }
  if (mode === 'band') {
    if (!isLayerMat(m) && !isCrystalMat(m)) return base;
    return s.born[i] < 0 ? base : s.bandAt(s.born[i]);
  }
  if (id && isCrystalMat(m)) return hashColour(id);
  if (isLayerMat(m)) return [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5];
  return base;
}

/**
 * Band colours with `born` interpolated between cell centres (the renderer does the same), so bands finer than a cell
 * show up: one cell holds a single born time, but the born field across the lining is smooth. Solid cells without a
 * born time, fluid, host and gas keep their flat colour.
 */
function bandCanvas(s: Snapshot, plane: 'xz' | 'xy', scale: number): HTMLCanvasElement {
  const { n } = s;
  const fixed = plane === 'xz' ? Math.round(s.centre[1]) : Math.round(s.centre[2]);
  const index = (x: number, v: number) => (plane === 'xz' ? x + n * (fixed + n * v) : x + n * ((n - 1 - v) + n * fixed));
  const layer = isLayerMat;
  const size = n * scale;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const fx = (px + 0.5) / scale - 0.5, fv = (py + 0.5) / scale - 0.5;
      const x0 = Math.floor(fx), v0 = Math.floor(fv);
      const tx = fx - x0, tv = fv - v0;
      const near = index(Math.min(n - 1, Math.max(0, Math.round(fx))), Math.min(n - 1, Math.max(0, Math.round(fv))));
      const m = s.cell[near] & 0xff;
      let rgb: RGB = colour(s, near, 'band');
      if (layer(m)) {
        let sum = 0, wsum = 0;
        for (let dv = 0; dv < 2; dv++)
          for (let dx = 0; dx < 2; dx++) {
            const xx = x0 + dx, vv = v0 + dv;
            if (xx < 0 || vv < 0 || xx >= n || vv >= n) continue;
            const j = index(xx, vv);
            if (!layer(s.cell[j] & 0xff) || s.born[j] < 0) continue;
            const w = (dx ? tx : 1 - tx) * (dv ? tv : 1 - tv);
            sum += w * s.born[j];
            wsum += w;
          }
        if (wsum > 0) rgb = s.bandAt(sum / wsum);
      }
      const o = (py * size + px) * 4;
      img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** plane 'xz': x right, z down, at fixed y.  plane 'xy': x right, y up, at fixed z. */
function sliceCanvas(s: Snapshot, plane: 'xz' | 'xy', mode: Mode, scale: number): HTMLCanvasElement {
  if (mode === 'band') return bandCanvas(s, plane, scale);
  const { n } = s;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n * scale;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  const fixed = plane === 'xz' ? Math.round(s.centre[1]) : Math.round(s.centre[2]);
  for (let v = 0; v < n; v++)
    for (let x = 0; x < n; x++) {
      const i = plane === 'xz' ? x + n * (fixed + n * v) : x + n * ((n - 1 - v) + n * fixed);
      const [r, g, b] = colour(s, i, mode);
      const o = (v * n + x) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
  const small = document.createElement('canvas');
  small.width = small.height = n;
  small.getContext('2d')!.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, n * scale, n * scale);
  return cv;
}

function montage(s: Snapshot, scale: number): string {
  const modes: Mode[] = ['material', 'born', 'band', 'crystal'];
  const n = s.n * scale;
  const cv = document.createElement('canvas');
  cv.width = n * 4;
  cv.height = n * 2;
  const ctx = cv.getContext('2d')!;
  (['xz', 'xy'] as const).forEach((plane, row) => modes.forEach((mode, col) => ctx.drawImage(sliceCanvas(s, plane, mode, scale), col * n, row * n)));
  return cv.toDataURL('image/png');
}

/** Zoom on the wall at the +X side of the central XY section: material and crystal id panels, wall at the left third. */
function zoomPanel(s: Snapshot, size = 56, scale = 8): string {
  const { n } = s;
  const cy = Math.round(s.centre[1]), cz = Math.round(s.centre[2]);
  let x = Math.round(s.centre[0]);
  while (x < n - 1 && !isRockMat(s.cell[x + n * (cy + n * cz)] & 0xff)) x++;
  const x0 = Math.max(0, Math.min(n - size, x - Math.round(size * 0.45)));
  const y0 = Math.max(0, Math.min(n - size, cy - size / 2));
  const cv = document.createElement('canvas');
  cv.width = size * scale * 4;
  cv.height = size * scale;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  (['material', 'born', 'band', 'crystal'] as const).forEach((mode, k) => {
    const small = document.createElement('canvas');
    small.width = small.height = size;
    const img = small.getContext('2d')!.createImageData(size, size);
    for (let v = 0; v < size; v++)
      for (let u = 0; u < size; u++) {
        const i = x0 + u + n * (y0 + (size - 1 - v) + n * cz);
        const [r, g, b] = colour(s, i, mode);
        const o = (v * size + u) * 4;
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
      }
    small.getContext('2d')!.putImageData(img, 0, 0);
    ctx.drawImage(small, 0, 0, size, size, k * size * scale, 0, size * scale, size * scale);
  });
  return cv.toDataURL('image/png');
}

/** One spherical shell around the cavity centre: distinct crystals with a cell in it, and its cells that are not rock
 * (cavity, fill and rind; the part of the shell's area that lies inside the nodule). */
export interface Shell { rCm: number; crystals: number; cells: number }

/** Distinct crystals per spherical shell (bins of binCm around the cavity centre). Shell 1 cm wide: shellFalloff of
 * earlier rounds; 0.25 cm: input of the depth fit in hillclimb/science.mjs (crystalDensitySlope). */
function shellCrystalCounts(s: Snapshot, cellCm: number, binCm: number): Shell[] {
  const { n } = s;
  const sets: Set<number>[] = [];
  const open: number[] = [];
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const c = s.cell[x + n * (y + n * z)];
        const r = Math.hypot(x + 0.5 - s.centre[0], y + 0.5 - s.centre[1], z + 0.5 - s.centre[2]) * cellCm;
        const b = Math.floor(r / binCm);
        const m = c & 0xff;
        if (!isRockMat(m) && !isOutsideMat(m)) open[b] = (open[b] ?? 0) + 1;
        const id = c >>> CELL_CRYSTAL_SHIFT;
        if (id) (sets[b] ??= new Set()).add(id);
      }
  const out: Shell[] = [];
  for (let b = 0; b < sets.length; b++) if (sets[b]?.size) out.push({ rCm: (b + 0.5) * binCm, crystals: sets[b].size, cells: open[b] ?? 0 });
  return out;
}

/** Radial profile along rays from the cavity centre: per ray, the wall distance and the length of each material and of
 * each stage's solid deposit (by born time), from the centre out to the first host cell. Medians over rays are reported
 * as absolute lengths (cm) and as shares of the wall distance. Used by the science hill climb (hillclimb/science.mjs). */
export interface RadialProfile {
  rays: number;
  wallCm: number;
  cm: Record<string, number>;
  share: Record<string, number>;
  stageCm: number[];
  stageShare: number[];
}

/**
 * Floor bias of the layer deposit of each stage (issue 52): over every layer cell laid down in the stage, the cells that sit on an older
 * solid cell directly below them (down) against those that hang under an older solid cell directly above them (up); host rock counts as
 * older. (down - up) / (down + up): near 0 for wall-parallel lining in a cavity with as much floor as ceiling, near 1 for flat floor bands
 * (a pool that fills from the bottom has older deposit below every cell and nothing above). null for a stage with no layer cell touching
 * an older cell above or below.
 */
/**
 * Deposit of each stage as a share of the cavity (every non-rock, non-outside cell): the whole volume, and the central vertical section
 * through the cavity centre (the XY plane, the saw view). Lets the share of floor bands against wall bands be read off directly.
 */
export function stageVolume(s: Snapshot, stageEnds: number[]): { volume: number[]; section: number[] } {
  const { n, cell, born } = s;
  const vol = stageEnds.map(() => 0), sec = stageEnds.map(() => 0);
  let cav = 0, cavSec = 0;
  const zc = Math.min(n - 1, Math.max(0, Math.round(s.centre[2] - 0.5)));
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x + n * (y + n * z);
    const m = cell[i] & 0xff;
    if (isRockMat(m) || isOutsideMat(m)) continue;
    cav++;
    if (z === zc) cavSec++;
    if (isVoidMat(m) || !(born[i] >= 0)) continue;
    let k = 0;
    while (k < stageEnds.length - 1 && born[i] > stageEnds[k]) k++;
    vol[k]++;
    if (z === zc) sec[k]++;
  }
  return { volume: vol.map((v) => v / Math.max(1, cav)), section: sec.map((v) => v / Math.max(1, cavSec)) };
}

export function floorBias(s: Snapshot, stageEnds: number[]): (number | null)[] {
  const { n, cell, born } = s;
  const down = stageEnds.map(() => 0), up = stageEnds.map(() => 0);
  const older = (j: number, b: number) => {
    const m = cell[j] & 0xff;
    if (isRockMat(m)) return true;
    if (isVoidMat(m) || isOutsideMat(m)) return false;
    return born[j] >= 0 && born[j] < b;
  };
  for (let z = 0; z < n; z++) for (let y = 1; y < n - 1; y++) for (let x = 0; x < n; x++) {
    const i = x + n * (y + n * z);
    if (!isLayerMat(cell[i] & 0xff)) continue;
    const b = born[i];
    if (!(b >= 0)) continue;
    let k = 0;
    while (k < stageEnds.length - 1 && b > stageEnds[k]) k++;
    if (older(i - n, b)) down[k]++;
    if (older(i + n, b)) up[k]++;
  }
  return down.map((d, k) => (d + up[k] > 0 ? (d - up[k]) / (d + up[k]) : null));
}

function radialProfile(s: Snapshot, cellCm: number, stageEnds: number[], rays = 384): RadialProfile {
  const { n } = s;
  const keys = ['celadonite', 'chalcedony', 'opal', 'lining', 'agate', 'quartz', 'calcite', 'crystal', 'void', 'water', 'gas'] as const;
  const per: Record<string, number[]> = {};
  const perShare: Record<string, number[]> = {};
  for (const k of keys) { per[k] = []; perShare[k] = []; }
  const stagePer: number[][] = stageEnds.map(() => []);
  const stageSharePer: number[][] = stageEnds.map(() => []);
  const walls: number[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const ds = 0.25;
  for (let r = 0; r < rays; r++) {
    const y = 1 - (2 * (r + 0.5)) / rays;
    const rad = Math.sqrt(1 - y * y);
    const dir = [Math.cos(golden * r) * rad, y, Math.sin(golden * r) * rad];
    const len: Record<string, number> = {};
    for (const k of keys) len[k] = 0;
    const st = stageEnds.map(() => 0);
    let wall = -1;
    for (let t = 0; t < n; t += ds) {
      const x = Math.floor(s.centre[0] + dir[0] * t), yy = Math.floor(s.centre[1] + dir[1] * t), z = Math.floor(s.centre[2] + dir[2] * t);
      if (x < 0 || yy < 0 || z < 0 || x >= n || yy >= n || z >= n) break;
      const i = x + n * (yy + n * z);
      const m = s.cell[i] & 0xff;
      if (isRockMat(m) || isOutsideMat(m)) { wall = t; break; }
      const add = (k: string) => { len[k] += ds; };
      if (m === Material.Celadonite) add('celadonite');
      else if (m === Material.Chalcedony) add('chalcedony');
      else if (m === Material.OpalCT) add('opal');
      else if (m === Material.Quartz) add('quartz');
      else if (m === Material.Calcite) add('calcite');
      else if (m === Material.Gas) add('gas');
      if (isLayerMat(m)) add('lining');
      if (isBandedMat(m)) add('agate');
      if (isCrystalMat(m)) add('crystal');
      if (isVoidMat(m)) add('void');
      if (isWaterMat(m)) add('water');
      const b = s.born[i];
      if (b >= 0 && !isVoidMat(m)) {
        let k = 0;
        while (k < stageEnds.length - 1 && b > stageEnds[k]) k++;
        st[k] += ds;
      }
    }
    if (wall <= 0) continue;
    walls.push(wall * cellCm);
    for (const k of keys) { per[k].push(len[k] * cellCm); perShare[k].push(len[k] / wall); }
    st.forEach((v, k) => { stagePer[k].push(v * cellCm); stageSharePer[k].push(v / wall); });
  }
  const med = (a: number[]) => {
    if (!a.length) return 0;
    const b = [...a].sort((p, q) => p - q);
    const h = b.length >> 1;
    return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
  };
  const cm: Record<string, number> = {};
  const share: Record<string, number> = {};
  for (const k of keys) { cm[k] = med(per[k]); share[k] = med(perShare[k]); }
  return { rays: walls.length, wallCm: med(walls), cm, share, stageCm: stagePer.map(med), stageShare: stageSharePer.map(med) };
}

function fnv(s: Snapshot): string {
  let h = 0x811c9dc5;
  const bornBits = new Uint32Array(s.born.buffer, s.born.byteOffset, s.born.length);
  for (let i = 0; i < s.cell.length; i++) {
    h = Math.imul(h ^ s.cell[i], 0x01000193) >>> 0;
    h = Math.imul(h ^ bornBits[i], 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export interface CrystalStats {
  /** quartz cells without a crystal id, and all quartz cells */
  unclaimedQuartz: number;
  quartzCells: number;
  /** alive crystals: count, and prism width (2 m, cm) percentiles 10, 50, 90 and max */
  alive: number;
  widthCm: number[];
  /** histogram of alive crystals by prism width: counts in bins of 0.25 cm up to 2 cm */
  widthHist: number[];
  /** alive crystals with fewer than 8 cells */
  tiny: number;
  /** iron record of the alive crystals in ppm (CRYSTAL_FE_WORD): percentiles 10, 50, 90 of core (at nucleation), front and mean */
  feCore: number[];
  feFront: number[];
  feMean: number[];
  /** quartz cells that touch gas or fluid (the visible surface), by the front Fe of their crystal: under 10, 10 to 20, over 20 ppm; and the shares of those that sit on the floor (lowest quarter of the cavity height) */
  surfaceFe: number[];
  floorSurfaceFe: number[];
}

/** Crystal size distribution at the end of a run (compare with the photos: many small points among the large ones). */
async function crystalStats(sim: Simulation, snap: Snapshot): Promise<CrystalStats> {
  const cr = new Uint32Array(await readBuffer(sim.device, sim.state.crystals, MAX_CRYSTALS * CRYSTAL_BYTES));
  const crf = new Float32Array(cr.buffer);
  const count = new Uint32Array(await readBuffer(sim.device, sim.state.crystalCount, 16))[0];
  const cells = new Uint32Array(count + 1);
  let unclaimed = 0, quartz = 0;
  for (let i = 0; i < snap.cell.length; i++) {
    const m = snap.cell[i] & 0xff;
    const id = snap.cell[i] >>> CELL_CRYSTAL_SHIFT;
    if (m === Material.Quartz) { quartz++; if (!id) unclaimed++; }
    if (id && id <= count) cells[id]++;
  }
  const cm = sim.cellCm;
  const surfaceFe = [0, 0, 0], floorSurfaceFe = [0, 0, 0];
  const nn = snap.n;
  let yMin = nn, yMax = 0;
  for (let i = 0; i < snap.cell.length; i++) {
    const m = snap.cell[i] & 0xff;
    if (isVoidMat(m)) { const y = Math.floor(i / nn) % nn; yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
  }
  for (let i = 0; i < snap.cell.length; i++) {
    if ((snap.cell[i] & 0xff) !== Material.Quartz) continue;
    const x = i % nn, y = Math.floor(i / nn) % nn, z = Math.floor(i / (nn * nn));
    let open = false;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const X = x + dx, Y = y + dy, Z = z + dz;
      if (X < 0 || Y < 0 || Z < 0 || X >= nn || Y >= nn || Z >= nn) continue;
      const mm = snap.cell[X + nn * (Y + nn * Z)] & 0xff;
      if (isVoidMat(mm)) open = true;
    }
    if (!open) continue;
    const id = snap.cell[i] >>> CELL_CRYSTAL_SHIFT;
    const rec = id ? unpackFeRecord(cr[id * 16 + CRYSTAL_FE_WORD]) : null;
    const ppm = (rec ? rec.front : 0) * CHEM_FE_MAX_PPM;
    const k = ppm < 10 ? 0 : ppm < 20 ? 1 : 2;
    surfaceFe[k]++;
    if (y < yMin + (yMax - yMin) * 0.25) floorSurfaceFe[k]++;
  }
  const widths: number[] = [];
  const fe = { core: [] as number[], front: [] as number[], mean: [] as number[] };
  let tiny = 0;
  for (let id = 1; id <= count; id++) {
    if (cr[id * 16 + 3] !== 0 || !cr[id * 16 + 13]) continue;
    widths.push(2 * crf[id * 16 + 8] * cm);
    const rec = unpackFeRecord(cr[id * 16 + CRYSTAL_FE_WORD]);
    fe.core.push(((cr[id * 16 + 12] & 255) / 255) * CHEM_FE_MAX_PPM);
    if (rec) { fe.front.push(rec.front * CHEM_FE_MAX_PPM); fe.mean.push(rec.mean * CHEM_FE_MAX_PPM); }
    if (cells[id] < 8) tiny++;
  }
  widths.sort((a, b) => a - b);
  const pct = (p: number) => (widths.length ? widths[Math.min(widths.length - 1, Math.floor(p * widths.length))] : 0);
  const q3 = (a: number[]) => { a.sort((x, y) => x - y); return [0.1, 0.5, 0.9].map((p) => (a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0)); };
  const widthHist = new Array(9).fill(0);
  for (const w of widths) widthHist[Math.min(8, Math.floor(w / 0.25))]++;
  return { unclaimedQuartz: unclaimed, quartzCells: quartz, surfaceFe, floorSurfaceFe, feCore: q3(fe.core), feFront: q3(fe.front), feMean: q3(fe.mean), alive: widths.length, widthCm: [pct(0.1), pct(0.5), pct(0.9), widths[widths.length - 1] ?? 0], widthHist, tiny };
}

export interface CheckResult {
  crystalStats: CrystalStats;
  preset: string;
  n: number;
  seed: number;
  metrics: SimMetrics;
  /** Star and crack metrics of the final grid (coreLobes, crackFraction), see starMetrics.ts. */
  star: StarMetrics;
  runMs: number;
  steps: number;
  msPerStep: number;
  shells: Shell[];
  /** the same in 0.25 cm shells */
  shellsFine: Shell[];
  profile: RadialProfile;
  stageLog: string[];
  /** Floor bias of each stage's layer deposit (see floorBias), null where the stage laid no layer. */
  floorBias: (number | null)[];
  /** Deposit of each stage as a share of the cavity volume, and of the central vertical section (see stageVolume). */
  stageVolume: { volume: number[]; section: number[] };
  /** FNV-1a hash of the final cell and born buffers, for determinism checks. */
  hash: string;
  images: Record<string, string>;
  error?: string;
}

declare global {
  interface Window { __simResult?: CheckResult; __noSimCheckMain?: boolean }
}

async function main() {
  const q = new URLSearchParams(location.search);
  const presetId = q.get('preset') ?? 'parana-amethyst';
  const n = Number(q.get('n') ?? 128);
  const seed = Number(q.get('seed') ?? 1);
  const snaps = (q.get('snap') ?? '').split(',').filter(Boolean).map(Number).sort();
  const log = document.getElementById('log')!;
  const say = (m: string) => { log.textContent += m + '\n'; console.log(m); };
  try {
    const gpu = await initGpu();
    say(`adapter ${gpu.adapter.info.vendor} ${gpu.adapter.info.architecture}`);
    const base = getPreset(presetId);
    // stage duration multipliers for hill climbing (presets.md: relative durations are sim choices)
    const dur = (q.get('dur') ?? '').split(',').filter(Boolean).map(Number);
    const preset: Preset = dur.length
      ? { ...base, stages: base.stages.map((st, i) => ({ ...st, durationYears: st.durationYears * (dur[i] ?? 1) })) }
      : base;
    const noImg = q.get('noimg') === '1';
    const overrides: Record<string, number> = { gridN: n };
    for (const [k, v] of q) if (k.startsWith('p.')) overrides[k.slice(2)] = Number(v);
    const sim = await Simulation.create(gpu.device, preset, seed, overrides);
    say(`${presetId} n=${n} steps=${sim.totalSteps} dt=${sim.yearsPerStep} yr, cavity ${sim.cavity.cavityVolumeCm3.toFixed(0)} cm3`);
    const images: Record<string, string> = {};
    const t0 = performance.now();
    const chunk = 50;
    let nextSnap = 0;
    const stageLog: string[] = [];
    // step to each stage boundary exactly, then to the end, taking metrics and optional snapshots on the way
    const bounds: number[] = [];
    let acc = 0;
    for (const st of preset.stages) { acc += st.durationYears; bounds.push(Math.min(sim.totalSteps, Math.ceil(acc / sim.yearsPerStep))); }
    for (let si = 0; si < bounds.length; si++) {
      while (sim.stepCount < bounds[si]) {
        const next = Math.min(bounds[si], sim.stepCount + chunk);
        sim.step(next - sim.stepCount);
        await sim.idle();
        while (!noImg && nextSnap < snaps.length && sim.time >= snaps[nextSnap] * sim.totalYears) {
          const tag = `t${Math.round(snaps[nextSnap] * 100)}`;
          const sn = await snapshot(sim);
          images[tag] = montage(sn, 3);
          images[tag + '-zoom'] = zoomPanel(sn);
          const m = await sim.metrics();
          say(`snapshot ${tag}: fill ${(m.fillFraction * 100).toFixed(1)} %, crystals ${m.crystalsNucleated}/${m.crystalsSurviving}, rim ${m.rimThicknessCm.toFixed(2)} cm, perm ${m.meanWallPermeability.toFixed(3)}`);
          nextSnap++;
        }
      }
      if (!sim.done) {
        const m = await sim.metrics();
        stageLog.push(`end of stage ${si} (${preset.stages[si].name}) at ${(sim.time / 1e3).toFixed(0)} kyr: fill ${(m.fillFraction * 100).toFixed(1)} %, rim ${m.rimThicknessCm.toFixed(2)} cm, crystals ${m.crystalsNucleated}/${m.crystalsSurviving}, perm ${m.meanWallPermeability.toFixed(2)}${fluidSummary(preset, sim.params, si)}`);
      }
    }
    while (!sim.done) sim.step(chunk);
    await sim.idle();
    const runMs = performance.now() - t0;
    for (const l of stageLog) say(l);
    const metrics = await sim.metrics();
    const snap = await snapshot(sim);
    if (!noImg) {
      images.final = montage(snap, 4);
      images.zoom = zoomPanel(snap);
    }
    const stageEnds: number[] = [];
    let accEnd = 0;
    for (const st of preset.stages) { accEnd += st.durationYears; stageEnds.push(accEnd); }
    const result: CheckResult = {
      crystalStats: await crystalStats(sim, snap),
      preset: presetId, n, seed, metrics, star: starMetrics(snap.cell, n, snap.centre), runMs, steps: sim.totalSteps, msPerStep: runMs / sim.totalSteps,
      shells: shellCrystalCounts(snap, sim.cellCm, 1), shellsFine: shellCrystalCounts(snap, sim.cellCm, 0.25), profile: radialProfile(snap, sim.cellCm, stageEnds), floorBias: floorBias(snap, stageEnds), stageVolume: stageVolume(snap, stageEnds), stageLog, hash: fnv(snap), images,
    };
    say(`star: coreLobes ${result.star.coreLobes.toFixed(2)} (cuts x/y/z ${result.star.lobesPerCut.join('/')}), crackFraction ${result.star.crackFraction.toFixed(4)}`);
    say(JSON.stringify({ ...result, images: Object.keys(images) }, null, 1));
    window.__simResult = result;
  } catch (e) {
    const msg = String((e as Error).stack ?? e);
    say('ERROR ' + msg);
    window.__simResult = { error: msg } as CheckResult;
  }
}

// tests/flatBandCheck.html imports the metric functions above and sets this flag to keep the page run from starting
if (!window.__noSimCheckMain) main();
