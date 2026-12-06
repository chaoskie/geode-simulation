// Headless verification page logic: runs one preset to the end, prints metrics and timing and renders PNG sections
// (central XZ and XY cuts coloured by material, born time and crystal id). Driven by scripts/sim-check.mjs.
// Query: ?preset=id&n=128&seed=1&snap=0.4,0.7 (optional intermediate snapshots as fractions of the timeline),
// p.key=value parameter overrides, dur=1,0.8,... stage duration multipliers (hill climbing), noimg=1 to skip the PNGs.

import { initGpu } from '../gpu';
import { CELL_CRYSTAL_SHIFT, Material } from './layout';
import { getPreset, type Preset } from './presets';
import { compositionAt } from './timeline';
import { readBuffer, Simulation, type SimMetrics } from './simulation';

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

async function snapshot(sim: Simulation): Promise<Snapshot> {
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
    if (m === Material.Host || m === Material.Outside || m === Material.Fluid || m === Material.Gas) return base;
    const b = s.born[i];
    return b < 0 ? base : turbo(b / s.total);
  }
  if (mode === 'band') {
    if (m === Material.Host || m === Material.Outside || m === Material.Fluid || m === Material.Gas) return base;
    return s.born[i] < 0 ? base : s.bandAt(s.born[i]);
  }
  if (id && (m === Material.Quartz || m === Material.Calcite)) return hashColour(id);
  if (m === Material.Chalcedony || m === Material.OpalCT || m === Material.Celadonite) return [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5];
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
  const layer = (m: number) => m === Material.Celadonite || m === Material.Chalcedony || m === Material.OpalCT;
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
  while (x < n - 1 && (s.cell[x + n * (cy + n * cz)] & 0xff) !== Material.Host) x++;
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

/** Distinct crystals that have a cell in each spherical shell (bins of 1 cm around the cavity centre). */
function shellCrystalCounts(s: Snapshot, cellCm: number): { rCm: number; crystals: number }[] {
  const { n } = s;
  const bins: Set<number>[] = [];
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const c = s.cell[x + n * (y + n * z)];
        const id = c >>> CELL_CRYSTAL_SHIFT;
        if (!id) continue;
        const r = Math.hypot(x + 0.5 - s.centre[0], y + 0.5 - s.centre[1], z + 0.5 - s.centre[2]) * cellCm;
        const b = Math.floor(r);
        (bins[b] ??= new Set()).add(id);
      }
  return bins.map((set, b) => ({ rCm: b + 0.5, crystals: set ? set.size : 0 })).filter((e) => e.crystals > 0);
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
      if (m === Material.Host || m === Material.Outside) { wall = t; break; }
      const add = (k: string) => { len[k] += ds; };
      if (m === Material.Celadonite) { add('celadonite'); add('lining'); }
      else if (m === Material.Chalcedony) { add('chalcedony'); add('lining'); add('agate'); }
      else if (m === Material.OpalCT) { add('opal'); add('lining'); add('agate'); }
      else if (m === Material.Quartz) { add('quartz'); add('crystal'); }
      else if (m === Material.Calcite) { add('calcite'); add('crystal'); }
      else if (m === Material.Fluid) { add('void'); add('water'); }
      else if (m === Material.Gas) { add('void'); add('gas'); }
      const b = s.born[i];
      if (b >= 0 && m !== Material.Fluid && m !== Material.Gas) {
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

export interface CheckResult {
  preset: string;
  n: number;
  seed: number;
  metrics: SimMetrics;
  runMs: number;
  steps: number;
  msPerStep: number;
  shells: { rCm: number; crystals: number }[];
  profile: RadialProfile;
  stageLog: string[];
  /** FNV-1a hash of the final cell and born buffers, for determinism checks. */
  hash: string;
  images: Record<string, string>;
  error?: string;
}

declare global {
  interface Window { __simResult?: CheckResult }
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
        stageLog.push(`end of stage ${si} (${preset.stages[si].name}) at ${(sim.time / 1e3).toFixed(0)} kyr: fill ${(m.fillFraction * 100).toFixed(1)} %, rim ${m.rimThicknessCm.toFixed(2)} cm, crystals ${m.crystalsNucleated}/${m.crystalsSurviving}, perm ${m.meanWallPermeability.toFixed(2)}`);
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
      preset: presetId, n, seed, metrics, runMs, steps: sim.totalSteps, msPerStep: runMs / sim.totalSteps,
      shells: shellCrystalCounts(snap, sim.cellCm), profile: radialProfile(snap, sim.cellCm, stageEnds), stageLog, hash: fnv(snap), images,
    };
    say(JSON.stringify({ ...result, images: Object.keys(images) }, null, 1));
    window.__simResult = result;
  } catch (e) {
    const msg = String((e as Error).stack ?? e);
    say('ERROR ' + msg);
    window.__simResult = { error: msg } as CheckResult;
  }
}

main();
