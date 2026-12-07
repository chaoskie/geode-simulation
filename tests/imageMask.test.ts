// The pure mask functions of hillclimb/imageFeatures.js (which otherwise runs in a browser page) and the stored photo masks.
import { describe, expect, it } from 'vitest';
import featuresSource from '../hillclimb/imageFeatures.js?raw';
import lookSource from '../hillclimb/look.mjs?raw';

interface StoredMask { ref: string; polygons: number[][][]; exclude?: number[][][] }
const stored = import.meta.glob<StoredMask>('../hillclimb/masks/*.json', { eager: true, import: 'default' });

// the file is an IIFE that fills globalThis; give it an object of its own to fill
const sandbox: Record<string, unknown> = {};
new Function('globalThis', featuresSource)(sandbox);
const M = sandbox.geodeMask as {
  rasterizePolygons(w: number, h: number, polys: number[][][], exclude?: number[][][]): Uint8Array;
  floodBackground(L: Float32Array, A: Float32Array, B: Float32Array, w: number, h: number, thr?: number): Uint8Array;
  cropMask(mask: Uint8Array, w: number, x0: number, y0: number, x1: number, y1: number): Uint8Array;
  interior(mask: Uint8Array, w: number, h: number, r: number): Uint8Array;
  dropSpecks(mask: Uint8Array, w: number, h: number, minFrac?: number): Uint8Array;
};
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);

describe('rasterizePolygons', () => {
  it('fills a rectangle exactly, in fractions of the image', () => {
    const m = M.rasterizePolygons(20, 10, [[[0.25, 0.2], [0.75, 0.2], [0.75, 0.8], [0.25, 0.8]]]);
    expect(sum(m)).toBe(10 * 6);
    expect(m[2 * 20 + 5]).toBe(1);
    expect(m[2 * 20 + 4]).toBe(0);
    expect(m[8 * 20 + 10]).toBe(0);
  });

  it('fills a triangle to about its area and is independent of the winding', () => {
    const tri = [[0.1, 0.1], [0.9, 0.1], [0.5, 0.9]];
    const a = sum(M.rasterizePolygons(200, 200, [tri]));
    const b = sum(M.rasterizePolygons(200, 200, [[...tri].reverse()]));
    expect(a).toBe(b);
    expect(a / (200 * 200)).toBeCloseTo(0.5 * 0.8 * 0.8, 2);
  });

  it('cuts exclude polygons out and fills several polygons', () => {
    const sq = (x0: number, x1: number) => [[x0, 0], [x1, 0], [x1, 1], [x0, 1]];
    const two = M.rasterizePolygons(10, 4, [sq(0, 0.3), sq(0.6, 1)]);
    expect(sum(two)).toBe(4 * (3 + 4));
    const holed = M.rasterizePolygons(10, 4, [sq(0, 1)], [sq(0.2, 0.5)]);
    expect(sum(holed)).toBe(4 * 7);
    expect(holed[3]).toBe(0);
    expect(holed[5]).toBe(1);
  });

  it('clips a polygon that leaves the image and ignores degenerate ones', () => {
    expect(sum(M.rasterizePolygons(10, 10, [[[-1, -1], [2, -1], [2, 2], [-1, 2]]]))).toBe(100);
    expect(sum(M.rasterizePolygons(10, 10, [[[0.1, 0.1], [0.9, 0.9]]]))).toBe(0);
  });
});

describe('floodBackground', () => {
  const W = 40, H = 40;
  const make = (paint: (x: number, y: number) => number) => {
    const L = new Float32Array(W * H), z = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L[y * W + x] = paint(x, y);
    return { L, z };
  };
  const disc = (x: number, y: number, r: number) => Math.hypot(x - 19.5, y - 19.5) < r;

  it('marks the object and not the flat background', () => {
    const { L, z } = make((x, y) => (disc(x, y, 10) ? 60 : 2));
    const fg = M.floodBackground(L, z, z, W, H, 6);
    expect(fg[20 * W + 20]).toBe(1);
    expect(fg[1 * W + 1]).toBe(0);
    expect(sum(fg)).toBe(L.filter((v) => v === 60).length);
  });

  it('keeps a hole as dark as the background inside the specimen', () => {
    // a ring of 60 around a core of 2 (the cavity of a geode in a render): the core is not connected to the border
    const { L, z } = make((x, y) => (disc(x, y, 10) && !disc(x, y, 4) ? 60 : 2));
    const fg = M.floodBackground(L, z, z, W, H, 6);
    expect(fg[20 * W + 20]).toBe(1);
    expect(fg[0]).toBe(0);
    expect(sum(fg)).toBe(L.filter((v) => v === 60).length + L.filter((_, i) => disc(i % W, (i / W) | 0, 4)).length);
  });

  it('connects an opening in the ring to the background', () => {
    const { L, z } = make((x, y) => (disc(x, y, 10) && !disc(x, y, 4) && !(y === 19 && x > 20) ? 60 : 2));
    const fg = M.floodBackground(L, z, z, W, H, 6);
    expect(fg[20 * W + 20]).toBe(0);
  });

  it('uses the median border colour, not a fixed black', () => {
    const { L, z } = make((x, y) => (disc(x, y, 8) ? 20 : 90));
    const fg = M.floodBackground(L, z, z, W, H, 6);
    expect(fg[20 * W + 20]).toBe(1);
    expect(fg[0]).toBe(0);
  });
});

describe('cropMask, interior, dropSpecks', () => {
  it('crops a mask like an image', () => {
    const m = new Uint8Array(6 * 4);
    m[1 * 6 + 2] = 1; m[2 * 6 + 3] = 1;
    const c = M.cropMask(m, 6, 2, 1, 5, 3);
    expect(Array.from(c)).toEqual([1, 0, 0, 0, 1, 0]);
  });

  it('interior keeps pixels whose whole neighbourhood is specimen', () => {
    const w = 9, h = 9, m = new Uint8Array(w * h);
    for (let y = 1; y <= 7; y++) for (let x = 1; x <= 7; x++) m[y * w + x] = 1;
    const inn = M.interior(m, w, h, 2);
    expect(sum(inn)).toBe(3 * 3);
    expect(inn[4 * w + 4]).toBe(1);
    expect(inn[2 * w + 2]).toBe(0);
  });

  it('dropSpecks removes small separate pieces and keeps the big ones', () => {
    const w = 30, h = 10, m = new Uint8Array(w * h);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) m[y * w + x] = 1; // 100
    for (let y = 0; y < 10; y++) for (let x = 15; x < 20; x++) m[y * w + x] = 1; // 50
    m[5 * w + 25] = 1; m[5 * w + 26] = 1; // 2
    const out = M.dropSpecks(m, w, h, 0.05);
    expect(sum(out)).toBe(150);
    expect(out[5 * w + 25]).toBe(0);
    expect(sum(M.dropSpecks(new Uint8Array(w * h), w, h))).toBe(0);
  });
});

describe('stored photo masks', () => {
  const files = Object.entries(stored).map(([path, mask]) => ({ name: path.split('/').pop() as string, mask }));

  it('is valid polygon JSON in image fractions', () => {
    expect(files.length).toBeGreaterThan(0);
    for (const { name, mask } of files) {
      expect(mask.ref, name).toBe(name.replace('.json', ''));
      expect(mask.polygons.length, name).toBeGreaterThan(0);
      for (const poly of [...mask.polygons, ...(mask.exclude ?? [])]) {
        expect(poly.length, name).toBeGreaterThanOrEqual(3);
        for (const [x, y] of poly) { expect(x, name).toBeGreaterThanOrEqual(0); expect(x, name).toBeLessThanOrEqual(1); expect(y, name).toBeGreaterThanOrEqual(0); expect(y, name).toBeLessThanOrEqual(1); }
      }
      const cover = sum(M.rasterizePolygons(100, 100, mask.polygons, mask.exclude ?? [])) / 1e4;
      expect(cover, name).toBeGreaterThan(0.05);
      expect(cover, name).toBeLessThan(1);
    }
  });

  it('exists for every photo that look.mjs compares against', () => {
    const used = new Set([...lookSource.matchAll(/'(ref-\d+)\.png'/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(5);
    const have = files.map((f) => f.name);
    for (const ref of used) expect(have, ref).toContain(`${ref}.json`);
  });
});
