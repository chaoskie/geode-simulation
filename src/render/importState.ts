// Loads an exported state (scripts/export-geode.mjs, `window.__geode.exportState()`) back into the renderer: the inverse
// of exportState(). It lets a frame be rendered from exactly the geode a Cycles reference was built from, even after the
// simulation changed. The files are in hillclimb/runs/export/<preset>-seed<k>/ (gitignored), see docs/blender-reference.md.
import { CHEM_FE_MAX_PPM, CRYSTAL_BYTES, CRYSTAL_WORDS, Material, TIMELINE_ROWS, TIMELINE_ROWS_V1, TIMELINE_SAMPLES, cellCrystal, cellMaterial, packFeRecord, type GridSpec, type SimGpuState } from '../sim/layout';
import { LOOKS, type Look } from './look';
import type { CutPlane, CutStyle, Halves } from './cut';

/** The part of manifest.json the importer reads (geode-export/1). */
export interface ExportManifest {
  format: string;
  variant?: string;
  preset?: string;
  grid: GridSpec;
  totalYears: number;
  crystalCount: number;
  timelineSamples: number;
  /** Rows of the timeline array: 3 since issue 43 (pressure, depth, steam fraction, carbonate drive), absent or 2 in older exports. */
  timelineRows?: number;
  arrays: { cell: string; born: string; crystals: string; timeline: string };
  cut: { plane: CutPlane; style: CutStyle; open: number; water?: boolean } | null;
  /** Book-opening transforms the frame was rendered with (absent in hand-made manifests). */
  halves?: Halves | null;
  camera: { orbit: { yaw: number; pitch: number; distance: number; target: [number, number, number]; fovDeg: number } };
  /** 'fe-record' when crystals word 14 is the iron record (exports since issue 28); absent in older exports. */
  crystalRecord?: string;
  look?: Partial<Look>;
}

export interface ExportArrays {
  cell: ArrayBuffer;
  born: ArrayBuffer;
  crystals: ArrayBuffer;
  timeline: ArrayBuffer;
}

/** Rows of the timeline array of an export: the manifest's `timelineRows`, 2 when it has none. */
export const exportTimelineRows = (m: ExportManifest): number => m.timelineRows ?? TIMELINE_ROWS_V1;

/** The export's timeline as TIMELINE_ROWS rows: rows it lacks (old 2-row exports have no row 2) are zero, which reads as no pressure data and no boiling. */
export function timelineToCurrentRows(buf: ArrayBuffer, rows: number): Float32Array {
  const out = new Float32Array(TIMELINE_SAMPLES * 4 * TIMELINE_ROWS);
  out.set(new Float32Array(buf, 0, TIMELINE_SAMPLES * 4 * Math.min(rows, TIMELINE_ROWS)));
  return out;
}

/** Throws a clear error when the files do not fit the manifest (wrong grid, truncated file, other timeline length). */
export function checkExport(m: ExportManifest, a: ExportArrays): void {
  if (m.format !== 'geode-export/1') throw new Error(`unknown export format ${m.format}`);
  const rows = exportTimelineRows(m);
  if (rows !== TIMELINE_ROWS_V1 && rows !== TIMELINE_ROWS) throw new Error(`export timeline has ${rows} rows, the renderer reads ${TIMELINE_ROWS_V1} or ${TIMELINE_ROWS}`);
  const cells = m.grid.n ** 3;
  const want: Record<keyof ExportArrays, number> = {
    cell: cells * 4,
    born: cells * 4,
    crystals: (m.crystalCount + 1) * CRYSTAL_BYTES,
    timeline: m.timelineSamples * exportTimelineRows(m) * 16,
  };
  for (const k of Object.keys(want) as (keyof ExportArrays)[]) {
    if (a[k].byteLength !== want[k]) throw new Error(`export ${k}: ${a[k].byteLength} bytes, expected ${want[k]}`);
  }
  if (m.timelineSamples !== TIMELINE_SAMPLES) throw new Error(`export timeline has ${m.timelineSamples} samples, the renderer reads ${TIMELINE_SAMPLES}`);
}

/**
 * The look an export was rendered with, laid over the current look of its variant: fields the export does not have (knobs
 * added since) keep their current value, fields it has win, so the frame is the one the reference was built from.
 * Fields that no longer exist are dropped.
 */
export function lookFromExport(m: ExportManifest, base: Look): Look {
  const out: Look = { ...base };
  for (const k of Object.keys(base) as (keyof Look)[]) {
    const v = m.look?.[k];
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** Uploads the arrays as a SimGpuState. */
export function uploadExport(device: GPUDevice, m: ExportManifest, a: ExportArrays, version: number): SimGpuState {
  checkExport(m, a);
  migrateIronRecord(m, a);
  const mk = (data: ArrayBuffer, label: string) => {
    const b = device.createBuffer({ label, size: Math.max(16, Math.ceil(data.byteLength / 4) * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(b, 0, data);
    return b;
  };
  const timeline = device.createTexture({
    label: 'import timeline',
    size: [TIMELINE_SAMPLES, TIMELINE_ROWS],
    format: 'rgba32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: timeline }, timelineToCurrentRows(a.timeline, exportTimelineRows(m)), { bytesPerRow: TIMELINE_SAMPLES * 16 }, [TIMELINE_SAMPLES, TIMELINE_ROWS]);
  return {
    grid: m.grid,
    cell: mk(a.cell, 'import cell'),
    born: mk(a.born, 'import born'),
    crystals: mk(a.crystals, 'import crystals'),
    crystalCount: mk(new Uint32Array([m.crystalCount]).buffer, 'import crystal count'),
    timeline,
    totalYears: m.totalYears,
    version,
  };
}

/** The current look of the variant an export came from ('moroccan-agate' gives morocco). */
export function baseLookFor(m: ExportManifest): Look {
  const id = m.variant ?? m.preset ?? 'parana';
  const key = id === 'moroccan-agate' || id === 'morocco' || id === 'enhydro-agate' ? 'morocco' : id === 'quartz-geode' || id === 'quartz' ? 'quartz' : 'parana';
  return LOOKS[key];
}

/** Fetches `<base>/manifest.json` and its array files. `base` is a URL path such as /hillclimb/runs/export/parana-amethyst-seed1. */
export async function fetchExport(base: string): Promise<{ manifest: ExportManifest; arrays: ExportArrays }> {
  const get = async (f: string) => {
    const r = await fetch(`${base}/${f}`);
    if (!r.ok) throw new Error(`import: ${base}/${f} -> HTTP ${r.status}`);
    return r;
  };
  const manifest = (await (await get('manifest.json')).json()) as ExportManifest;
  const [cell, born, crystals, timeline] = await Promise.all(
    (['cell', 'born', 'crystals', 'timeline'] as const).map(async (k) => (await get(manifest.arrays[k])).arrayBuffer()),
  );
  return { manifest, arrays: { cell, born, crystals, timeline } };
}

/**
 * Exports made before the per-crystal iron record (issue 28) hold the old frontier driving force in crystals word 14.
 * Rewrites it as an iron record from the timeline: for each quartz crystal, `mean` is the timeline Fe averaged over the
 * `born` of the cells it owns and `front` the same over its newest fifth, which is what the Cycles reference integrated
 * (it reads the timeline Fe at each cell's born). Exports that carry `crystalRecord: 'fe-record'` are left alone.
 * Works in place on `a.crystals` and returns the number of crystals rewritten.
 */
export function migrateIronRecord(m: ExportManifest & { crystalRecord?: string }, a: ExportArrays): number {
  if (m.crystalRecord === 'fe-record') return 0;
  const cell = new Uint32Array(a.cell), born = new Float32Array(a.born), tl = new Float32Array(a.timeline);
  const cr = new Uint32Array(a.crystals);
  const feAt = (b: number) => {
    const x = Math.min(1, Math.max(0, b / m.totalYears)) * (TIMELINE_SAMPLES - 1);
    const i0 = Math.floor(x), i1 = Math.min(i0 + 1, TIMELINE_SAMPLES - 1), f = x - i0;
    return (tl[i0 * 4 + 2] * (1 - f) + tl[i1 * 4 + 2] * f) / CHEM_FE_MAX_PPM;
  };
  const borns: number[][] = Array.from({ length: m.crystalCount + 1 }, () => []);
  for (let i = 0; i < cell.length; i++) {
    if (cellMaterial(cell[i]) !== Material.Quartz) continue;
    const id = cellCrystal(cell[i]);
    if (id >= 1 && id <= m.crystalCount && born[i] >= 0) borns[id].push(born[i]);
  }
  let n = 0;
  for (let id = 1; id <= m.crystalCount; id++) {
    const w = id * CRYSTAL_WORDS;
    const b = borns[id];
    if (b.length === 0 || cr[w + 3] !== 0) { cr[w + 14] = 0; continue; } // no owned cells, or not quartz: no record
    b.sort((x, y) => x - y);
    const mean = b.reduce((s, v) => s + feAt(v), 0) / b.length;
    const tail = b.slice(Math.floor(b.length * 0.8));
    const front = tail.reduce((s, v) => s + feAt(v), 0) / tail.length;
    cr[w + 14] = packFeRecord(front, mean);
    n++;
  }
  return n;
}
