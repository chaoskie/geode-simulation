import { describe, expect, it } from 'vitest';
import { migrateIronRecord, checkExport, timelineToCurrentRows, exportTimelineRows, lookFromExport, baseLookFor, type ExportArrays, type ExportManifest } from '../src/render/importState';
import { generateTestVolume } from '../src/render/testVolume';
import { CRYSTAL_BYTES, CRYSTAL_WORDS, CHEM_FE_MAX_PPM, Material, TIMELINE_ROWS, TIMELINE_SAMPLES, packFeRecord, unpackFeRecord, CELL_CRYSTAL_SHIFT } from '../src/sim/layout';
import { LOOKS } from '../src/render/look';

// An export built the way exportState() writes it (raw little-endian arrays plus a manifest), from a small test volume.
function fakeExport(n = 16) {
  const vol = generateTestVolume({ variant: 'parana', n, seed: 2 });
  const count = vol.crystalCount;
  const arrays: ExportArrays = {
    cell: vol.cell.slice().buffer,
    born: vol.born.slice().buffer,
    crystals: vol.crystalsF.slice(0, ((count + 1) * CRYSTAL_BYTES) / 4).buffer,
    timeline: vol.timeline.slice().buffer,
  };
  const manifest: ExportManifest = {
    format: 'geode-export/1', variant: 'parana-amethyst', grid: vol.grid, totalYears: vol.totalYears, crystalCount: count,
    timelineSamples: TIMELINE_SAMPLES, arrays: { cell: 'cell.u32', born: 'born.f32', crystals: 'crystals.bin', timeline: 'timeline.f32' },
    cut: { plane: { normal: [1, 0, 0], offset: 0 }, style: 'saw', open: 1 },
    camera: { orbit: { yaw: 0, pitch: 0.12, distance: 36, target: [0, 0, 7.5], fovDeg: 35 } },
    look: { exposure: 1.5, sparkle: 0.2, silicaClear: 240 } as never,
  };
  return { vol, manifest, arrays };
}

describe('importState', () => {
  it('accepts an export whose files fit the manifest', () => {
    const { manifest, arrays } = fakeExport();
    expect(() => checkExport(manifest, arrays)).not.toThrow();
  });
  it('round trips the arrays byte for byte', () => {
    const { vol, arrays } = fakeExport();
    expect(new Uint32Array(arrays.cell)).toEqual(vol.cell);
    expect(new Float32Array(arrays.born)).toEqual(vol.born);
    expect(new Float32Array(arrays.timeline)).toEqual(vol.timeline);
  });
  it('rejects truncated files, other formats and other timeline lengths', () => {
    const { manifest, arrays } = fakeExport();
    expect(() => checkExport(manifest, { ...arrays, cell: arrays.cell.slice(4) })).toThrow(/cell/);
    expect(() => checkExport(manifest, { ...arrays, crystals: arrays.crystals.slice(CRYSTAL_BYTES) })).toThrow(/crystals/);
    expect(() => checkExport({ ...manifest, format: 'x' }, arrays)).toThrow(/format/);
    expect(() => checkExport({ ...manifest, timelineSamples: 100 }, arrays)).toThrow();
  });
  it('still imports an old 2-row timeline, padding row 2 with zeros, and accepts a 3-row export', () => {
    const { manifest, arrays } = fakeExport();
    expect(exportTimelineRows(manifest)).toBe(2);
    expect(arrays.timeline.byteLength).toBe(TIMELINE_SAMPLES * 2 * 16);
    expect(() => checkExport(manifest, arrays)).not.toThrow();
    const padded = timelineToCurrentRows(arrays.timeline, 2);
    expect(padded.length).toBe(TIMELINE_SAMPLES * 4 * TIMELINE_ROWS);
    expect(padded.subarray(0, TIMELINE_SAMPLES * 8)).toEqual(new Float32Array(arrays.timeline));
    expect(padded.subarray(TIMELINE_SAMPLES * 8).every((v) => v === 0)).toBe(true);
    const three = new Float32Array(TIMELINE_SAMPLES * 12).map((_, i) => i + 1);
    const m3 = { ...manifest, timelineRows: 3 };
    expect(() => checkExport(m3, { ...arrays, timeline: three.buffer })).not.toThrow();
    expect(timelineToCurrentRows(three.buffer, 3)).toEqual(three);
    expect(() => checkExport(m3, arrays)).toThrow(/timeline/);
    expect(() => checkExport({ ...manifest, timelineRows: 4 }, arrays)).toThrow(/rows/);
  });
  it('lays the exported look over the current one and drops knobs that no longer exist', () => {
    const { manifest } = fakeExport();
    const base = baseLookFor(manifest);
    expect(base).toBe(LOOKS.parana);
    const look = lookFromExport(manifest, base);
    expect(look.exposure).toBe(1.5);
    expect(look.sparkle).toBe(0.2);
    expect(look.crystalMilk).toBe(base.crystalMilk);
    expect(Object.keys(look).sort()).toEqual(Object.keys(base).sort());
    expect(baseLookFor({ ...manifest, variant: 'moroccan-agate' })).toBe(LOOKS.morocco);
  });

  it('rewrites the old driving force word 14 as an iron record from the timeline Fe at the born of the owned cells', () => {
    const n = 4;
    const cell = new Uint32Array(n ** 3), born = new Float32Array(n ** 3).fill(-1);
    const tl = new Float32Array(TIMELINE_SAMPLES * 2 * 4);
    // Fe 25 ppm in the first half of the timeline, 100 ppm in the second
    for (let i = 0; i < TIMELINE_SAMPLES; i++) tl[i * 4 + 2] = i < TIMELINE_SAMPLES / 2 ? 25 : 100;
    for (let i = 0; i < 10; i++) { cell[i] = Material.Quartz | (1 << CELL_CRYSTAL_SHIFT); born[i] = i < 8 ? 100 : 900; }
    const cr = new Uint32Array(2 * CRYSTAL_WORDS);
    cr[CRYSTAL_WORDS + 14] = 0x3f800000; // an old f32 driving force
    const m = { ...fakeExport().manifest, grid: { n, sizeCm: 1 }, totalYears: 1000, crystalCount: 1 };
    const arrays = { cell: cell.buffer, born: born.buffer, crystals: cr.buffer, timeline: tl.buffer } as ExportArrays;
    expect(migrateIronRecord(m, arrays)).toBe(1);
    const rec = unpackFeRecord(cr[CRYSTAL_WORDS + 14])!;
    expect(rec.front).toBeCloseTo(100 / CHEM_FE_MAX_PPM, 3); // newest fifth: the two cells born late
    expect(rec.mean).toBeCloseTo((8 * 25 + 2 * 100) / 10 / CHEM_FE_MAX_PPM, 3);
    cr[CRYSTAL_WORDS + 14] = packFeRecord(0.5, 0.5);
    expect(migrateIronRecord({ ...m, crystalRecord: 'fe-record' }, arrays)).toBe(0);
    expect(unpackFeRecord(cr[CRYSTAL_WORDS + 14])!.front).toBeCloseTo(0.5, 3);
  });
});
