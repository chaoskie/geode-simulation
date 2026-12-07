// The pure local-colour functions of hillclimb/imageFeatures.js: palette, earth mover's distance, polar colour cells.
import { describe, expect, it } from 'vitest';
import featuresSource from '../hillclimb/imageFeatures.js?raw';

const sandbox: Record<string, unknown> = {};
new Function('globalThis', featuresSource)(sandbox);
type Lab = number[];
interface Cells { nr: number; na: number; mean: (Lab | null)[]; accent: (Lab | null)[]; share: number[] }
const C = sandbox.geodeColour as {
  colourDiff(p: Lab, q: Lab): number;
  paletteLab(L: Float32Array, A: Float32Array, B: Float32Array, fg: Uint8Array, k?: number): { colors: Lab[]; weights: number[] };
  emd(wa: number[], wb: number[], cost: (i: number, j: number) => number): number;
  paletteDistance(a: { colors: Lab[]; weights: number[] }, b: { colors: Lab[]; weights: number[] }): number;
  polarCells(L: Float32Array, A: Float32Array, B: Float32Array, fg: Uint8Array, w: number, h: number, cx: number, cy: number, rEq: number): Cells;
  cellDistance(a: Cells, b: Cells): number;
};

// a w x h disc image: colour(x, y) -> Lab inside the disc of radius r, background outside
function disc(w: number, h: number, r: number, colour: (x: number, y: number) => Lab) {
  const L = new Float32Array(w * h), A = new Float32Array(w * h), B = new Float32Array(w * h), fg = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) > r) continue;
    const i = y * w + x, c = colour(x, y);
    L[i] = c[0]; A[i] = c[1]; B[i] = c[2]; fg[i] = 1;
  }
  return { L, A, B, fg, w, h, r };
}
const cellsOf = (d: ReturnType<typeof disc>) => C.polarCells(d.L, d.A, d.B, d.fg, d.w, d.h, d.w / 2, d.h / 2, d.r);
const paletteOf = (d: ReturnType<typeof disc>, k = 4) => C.paletteLab(d.L, d.A, d.B, d.fg, k);

// grey host with a yellow core (radius under 0.5 of the disc) or the same colours swapped (yellow host, grey core)
const GREY: Lab = [40, 0, 0], YELLOW: Lab = [75, 5, 60], BROWN: Lab = [30, 15, 30];
const coreYellow = disc(80, 80, 36, (x, y) => (Math.hypot(x - 40, y - 40) < 16 ? YELLOW : GREY));
const coreGrey = disc(80, 80, 36, (x, y) => (Math.hypot(x - 40, y - 40) < 16 ? GREY : YELLOW));

describe('colourDiff', () => {
  it('is 0 for equal colours, capped at 1, and counts lightness half as much as hue', () => {
    expect(C.colourDiff([50, 10, 10], [50, 10, 10])).toBe(0);
    expect(C.colourDiff([0, -80, -80], [100, 80, 80])).toBe(1);
    expect(C.colourDiff([50, 0, 0], [70, 0, 0])).toBeCloseTo(10 / 40, 6);
    expect(C.colourDiff([50, 0, 0], [50, 20, 0])).toBeCloseTo(20 / 40, 6);
  });
});

describe('paletteLab', () => {
  it('finds the colours of a two-colour image with their area shares', () => {
    const p = paletteOf(coreYellow, 3);
    const yellow = p.colors.findIndex((c) => Math.abs(c[2] - 60) < 1), grey = p.colors.findIndex((c) => Math.abs(c[2]) < 1);
    expect(yellow).toBeGreaterThanOrEqual(0);
    expect(grey).toBeGreaterThanOrEqual(0);
    const core = Math.PI * 16 * 16, all = Math.PI * 36 * 36;
    expect(p.weights[yellow]).toBeCloseTo(core / all, 1);
    expect(p.weights.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
  });
  it('is deterministic and ignores pixels outside the mask', () => {
    expect(paletteOf(coreYellow)).toEqual(paletteOf(coreYellow));
    expect(paletteOf(coreYellow, 4).weights.length).toBeLessThanOrEqual(4);
  });
  it('returns an empty palette for an empty mask', () => {
    const n = new Float32Array(4);
    expect(C.paletteLab(n, n, n, new Uint8Array(4))).toEqual({ colors: [], weights: [] });
  });
});

describe('emd', () => {
  const line = (i: number, j: number) => Math.abs(i - j);
  it('is 0 for equal distributions and the moved mass times distance otherwise', () => {
    expect(C.emd([0.5, 0.5], [0.5, 0.5], line)).toBeCloseTo(0, 9);
    expect(C.emd([1, 0, 0], [0, 0, 1], line)).toBeCloseTo(2, 9);
    expect(C.emd([0.5, 0.5, 0], [0, 0.5, 0.5], line)).toBeCloseTo(1, 9);
  });
  it('is symmetric and finds the cheaper of two routings', () => {
    const wa = [0.3, 0.7], wb = [0.6, 0.4];
    const cost = (i: number, j: number) => [[0, 5], [5, 1]][i][j];
    // 0.3 of the first stays, the second sends 0.3 to the first sink (5 * 0.3) and keeps 0.4 (1 * 0.4): 1.9
    expect(C.emd(wa, wb, cost)).toBeCloseTo(1.9, 9);
    expect(C.emd(wb, wa, (i, j) => cost(j, i))).toBeCloseTo(1.9, 9);
  });
  it('handles sets of different size', () => {
    expect(C.emd([1], [0.5, 0.5], (_, j) => [0, 2][j])).toBeCloseTo(1, 9);
  });
});

describe('paletteDistance', () => {
  it('is 0 against itself, small for a slightly shifted colour and 1 for opposite colours', () => {
    const a = { colors: [GREY, YELLOW], weights: [0.7, 0.3] };
    expect(C.paletteDistance(a, a)).toBeCloseTo(0, 9);
    const near = { colors: [GREY, [75, 5, 54]], weights: [0.7, 0.3] };
    expect(C.paletteDistance(a, near)).toBeGreaterThan(0);
    expect(C.paletteDistance(a, near)).toBeLessThan(0.1);
    expect(C.paletteDistance({ colors: [[0, -80, -80]], weights: [1] }, { colors: [[100, 80, 80]], weights: [1] })).toBe(1);
  });
  it('rewards a share of the right colour: more yellow is closer to a yellow-rich target', () => {
    const target = { colors: [GREY, YELLOW], weights: [0.5, 0.5] };
    const some = { colors: [GREY, YELLOW], weights: [0.8, 0.2] }, little = { colors: [GREY, YELLOW], weights: [0.95, 0.05] };
    expect(C.paletteDistance(target, some)).toBeLessThan(C.paletteDistance(target, little));
  });
});

describe('polarCells and cellDistance', () => {
  it('puts the core colour in the inner ring and the host colour in the outer rings', () => {
    const g = cellsOf(coreYellow);
    expect(g.mean[0]![2]).toBeGreaterThan(g.mean[2 * g.na]![2] + 15);
    expect(g.mean[2 * g.na]![2]).toBeLessThan(5);
    expect(g.share.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 9);
  });
  it('the accent is the most chromatic quarter of a cell', () => {
    // grey and brown pixels alternate in every cell: the accent is brown, the mean in between
    const d = disc(80, 80, 36, (x, y) => ((x + y) % 2 ? GREY : BROWN));
    const g = cellsOf(d);
    const c = g.accent.findIndex((a) => a !== null);
    expect(g.accent[c]![2]).toBeCloseTo(BROWN[2], 3);
    expect(g.mean[c]![2]).toBeLessThan(BROWN[2] - 5);
  });
  it('tells the right colour in the right place from the same colours swapped, where histograms cannot', () => {
    // same colours, similar areas, swapped place: equal palette shares would hide it, the cells do not
    const ring = disc(80, 80, 36, (x, y) => (Math.hypot(x - 40, y - 40) < 25 ? GREY : YELLOW));
    const ringSwapped = disc(80, 80, 36, (x, y) => (Math.hypot(x - 40, y - 40) < 25 ? YELLOW : GREY));
    expect(C.cellDistance(cellsOf(ring), cellsOf(ring))).toBe(0);
    expect(C.cellDistance(cellsOf(ring), cellsOf(ringSwapped))).toBeGreaterThan(0.4);
    expect(C.cellDistance(cellsOf(coreYellow), cellsOf(coreGrey))).toBeGreaterThan(0.4);
  });
  it('is symmetric and tolerates a quarter-sector rotation of a sectored colour pattern less than a swap', () => {
    const sector = (shift: number) => disc(80, 80, 36, (x, y) => {
      const a = (Math.atan2(y - 40, x - 40) + Math.PI + shift) % (2 * Math.PI);
      return a < Math.PI ? YELLOW : GREY;
    });
    const a = cellsOf(sector(0)), b = cellsOf(sector(0.2)), swapped = cellsOf(sector(Math.PI));
    expect(C.cellDistance(a, b)).toBeCloseTo(C.cellDistance(b, a), 9);
    expect(C.cellDistance(a, b)).toBeLessThan(C.cellDistance(a, swapped));
  });
  it('a shifted copy of the same picture stays close (robust to small misregistration)', () => {
    const shifted = disc(80, 80, 36, (x, y) => (Math.hypot(x - 43, y - 38) < 16 ? YELLOW : GREY));
    expect(C.cellDistance(cellsOf(coreYellow), cellsOf(shifted))).toBeLessThan(0.1);
  });
});
