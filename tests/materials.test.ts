import { describe, expect, it } from 'vitest';
import {
  MATERIALS, MAX_MATERIALS, Material, MatFlag, isBandedMat, isCrystalMat, isLayerMat, isOutsideMat, isRockMat, isSolidMat, isVoidMat,
  isWallMat, isWaterMat, matFlags,
} from '../src/sim/layout';
import { materialConst, materialWgsl } from '../src/sim/materials';
import { STAT } from '../src/sim/simulation';
import distanceFieldSrc from '../src/render/distanceField.ts?raw';
import sceneShaderSrc from '../src/render/sceneShader.ts?raw';

const kernels = import.meta.glob<string>('../src/sim/gpu/*.wgsl', { query: '?raw', import: 'default', eager: true });

// The predicates the hard-coded ranges used to compute, for the nine original materials.
const OLD = {
  solid: (m: number) => m >= 1 && m <= 6,
  wall: (m: number) => m >= 1 && m <= 4,
  crystal: (m: number) => m === 5 || m === 6,
  layer: (m: number) => m >= 2 && m <= 4,
  void: (m: number) => m === 0 || m === 7,
  water: (m: number) => m === 0,
  outside: (m: number) => m === 8,
  banded: (m: number) => m === 3 || m === 4,
  rock: (m: number) => m === 1,
};

describe('material table', () => {
  it('keeps ids 0 to 8 and indexes rows by id', () => {
    expect(MATERIALS.slice(0, 9).map((m) => [m.id, m.name])).toEqual([
      [0, 'Fluid'], [1, 'Host'], [2, 'Celadonite'], [3, 'Chalcedony'], [4, 'OpalCT'], [5, 'Quartz'], [6, 'Calcite'], [7, 'Gas'], [8, 'Outside'],
    ]);
    MATERIALS.forEach((m, i) => { expect(m.id).toBe(i); expect(Material[m.name]).toBe(m.id); });
  });
  it('has at most 32 materials, tied to the histogram slots in the stats buffer', () => {
    expect(MATERIALS.length).toBeLessThanOrEqual(MAX_MATERIALS);
    expect(STAT.MAT_WORDS).toBe(MAX_MATERIALS);
    expect(MAX_MATERIALS).toBe(32);
    expect(STAT.MAT + STAT.MAT_WORDS).toBeLessThanOrEqual(STAT.RIMCNT); // the histogram must not overlap the rim words (it did with 12 slots when ids 12 and up appeared)
    expect(STAT.RIMMAX).toBeLessThan(STAT.WORDS);
  });
  it('flags reproduce the old range predicates for ids 0 to 8', () => {
    for (let m = 0; m <= 8; m++) {
      expect(isSolidMat(m), `solid ${m}`).toBe(OLD.solid(m));
      expect(isWallMat(m), `wall ${m}`).toBe(OLD.wall(m));
      expect(isCrystalMat(m), `crystal ${m}`).toBe(OLD.crystal(m));
      expect(isLayerMat(m), `layer ${m}`).toBe(OLD.layer(m));
      expect(isVoidMat(m), `void ${m}`).toBe(OLD.void(m));
      expect(isWaterMat(m), `water ${m}`).toBe(OLD.water(m));
      expect(isOutsideMat(m), `outside ${m}`).toBe(OLD.outside(m));
      expect(isBandedMat(m), `banded ${m}`).toBe(OLD.banded(m));
      expect(isRockMat(m), `rock ${m}`).toBe(OLD.rock(m));
    }
  });
  it('has no flags for an id outside the table', () => {
    expect(matFlags(MATERIALS.length)).toBe(0);
    expect(matFlags(255)).toBe(0);
  });
  it('gives every flag combination a consistent class', () => {
    for (const m of MATERIALS) {
      const f = m.flags;
      if (f & MatFlag.WALL) expect(f & MatFlag.SOLID, m.name).toBeTruthy();
      if (f & MatFlag.CRYSTAL) expect(f & MatFlag.SOLID, m.name).toBeTruthy();
      if (f & MatFlag.LAYER) expect(f & MatFlag.SOLID, m.name).toBeTruthy();
      if (f & MatFlag.WATER) expect(f & MatFlag.VOID, m.name).toBeTruthy();
      if (f & MatFlag.VOID) expect(f & MatFlag.SOLID, m.name).toBeFalsy();
    }
  });
});

describe('generated WGSL', () => {
  const src = materialWgsl();
  it('emits MAT_FLAGS with the table words and 32 entries', () => {
    const m = /const MAT_FLAGS = array<u32, 32>\(([^)]*)\);/.exec(src);
    expect(m).not.toBeNull();
    const words = m![1].split(',').map((w) => Number(w.trim().replace(/u$/, '')));
    expect(words.length).toBe(32);
    words.forEach((w, i) => expect(w).toBe(MATERIALS[i]?.flags ?? 0));
  });
  it('emits one bit mask per flag that agrees with the table (helpers are a shift and a mask)', () => {
    for (const [name, bit] of Object.entries(MatFlag)) {
      const m = new RegExp(`const MASK_${name}: u32 = (\\d+)u;`).exec(src);
      expect(m, name).not.toBeNull();
      const mask = Number(m![1]);
      for (let id = 0; id < 32; id++) expect(((mask >>> id) & 1) === 1, `${name} ${id}`).toBe(((MATERIALS[id]?.flags ?? 0) & bit) !== 0);
    }
  });
  it('emits an id constant per material and the helpers', () => {
    for (const m of MATERIALS) expect(src).toContain(`const ${materialConst(m.name)}: u32 = ${m.id}u;`);
    expect(src).toContain(`const MAT_N: u32 = ${MATERIALS.length}u;`);
    for (const fn of ['isSolid', 'isWall', 'isCrystalMat', 'isLayer', 'isVoid', 'isWater', 'isOutside', 'isBanded']) expect(src).toContain(`fn ${fn}(m: u32)`);
  });
});

describe('no hard-coded material ids in shader and kernel sources', () => {
  const files: [string, string][] = [
    ...Object.entries(kernels),
    ['src/render/sceneShader.ts', sceneShaderSrc],
    ['src/render/distanceField.ts', distanceFieldSrc],
  ];
  // a material variable compared with an integer literal, or a range test on one
  const bad = /\b(m|mc|mq|mw|mj|mat|vc)\s*(==|!=|<=|>=|<|>)\s*\d+u\b|\.mat\s*(==|!=|<=|>=)\s*\d+u/;
  it.each(files)('%s', (_name, text) => {
    const hits = text.split('\n').map((l: string, i: number) => [i + 1, l] as const).filter(([, l]) => bad.test(l));
    expect(hits).toEqual([]);
  });
});
