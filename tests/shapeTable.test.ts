import { describe, expect, it } from 'vitest';
import {
  CALCITE_SCALENO_CAP,
  MAX_SHAPE_FACES,
  SHAPES,
  buildShapeTable,
  calciteRhombFaces,
  calciteScalenoFaces,
  celestineFaces,
  dolomiteFaces,
  pyriteCubeFaces,
  pyritohedronFaces,
  crystalShapeWgsl,
  crystalSignedGauge,
  crystalSizesWgsl,
  quartzFaces,
  quartzSignedGauge,
  shapeDef,
  shapeSignedGauge,
  shapeSizes,
  validateShapes,
  type ShapeDef,
  type Vec3,
} from '../src/sim/crystalShape';
import { sceneWgsl } from '../src/render/sceneShader';
import commonWgsl from '../src/sim/gpu/common.wgsl?raw';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import crystalWgsl from '../src/sim/gpu/crystal.wgsl?raw';
import nucleateWgsl from '../src/sim/gpu/nucleate.wgsl?raw';

// The gauge functions as they were before the shape table (family based), kept here as the reference.
type Sizes = { m: number; r: number; z: number };
function legacyGauge(kind: number, p: Vec3, sizes: Sizes): number {
  if (kind === 0) return quartzSignedGauge(p, sizes);
  let g = -Infinity;
  for (const f of kind === 1 ? calciteRhombFaces() : calciteScalenoFaces()) {
    const d = f.family === 0 ? sizes.m : sizes.r;
    g = Math.max(g, f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2] - d);
  }
  return g;
}

// deterministic points and sizes
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// a cube as a test-only shape: six faces on the three axes, all on support slot 0, one face (the base) with a multiplier of 2
const CUBE: ShapeDef = {
  id: 7, name: 'cube', mineral: 'calcite', material: 'Calcite',
  faces: [
    { n: [1, 0, 0], slot: 0, mul: 1 }, { n: [-1, 0, 0], slot: 0, mul: 1 },
    { n: [0, 1, 0], slot: 1, mul: 1 }, { n: [0, -1, 0], slot: 1, mul: 1 },
    { n: [0, 0, 1], slot: 2, mul: 1 }, { n: [0, 0, -1], slot: 2, mul: 2 },
  ],
  growth: { ratio: [1, 1, 1], lengthen: false },
};

describe('shape table', () => {
  it('shapes 0 to 2 give the same gauges as the family based functions on many points', () => {
    const rand = rng(7);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 4000; i++) {
        const d = 0.5 + 6 * rand();
        const sizes: Sizes = k === 0 ? { m: d, r: d * (0.8 + rand()), z: d * (0.8 + rand()) } : { m: d, r: k === 2 ? d * CALCITE_SCALENO_CAP : d, z: d };
        const p: Vec3 = [(rand() - 0.5) * 16, (rand() - 0.5) * 16, (rand() - 0.5) * 16];
        expect(crystalSignedGauge(k, p, sizes), `shape ${k} point ${i}`).toBe(legacyGauge(k, p, sizes));
      }
    }
  });

  it('keeps ids, minerals and materials of the first seven shapes', () => {
    expect(SHAPES.map((s) => [s.id, s.mineral, s.material])).toEqual([[0, 'quartz', 'Quartz'], [1, 'calcite', 'Calcite'], [2, 'calcite', 'Calcite'], [3, 'celestine', 'Celestine'], [4, 'pyrite', 'Pyrite'], [5, 'pyrite', 'Pyrite'], [6, 'dolomite', 'Dolomite']]);
    expect(SHAPES.map((s) => s.faces.length)).toEqual([quartzFaces().length, 6, 18, 9, 6, 18, 7]);
    for (const s of SHAPES) expect(s.faces.length).toBeLessThanOrEqual(MAX_SHAPE_FACES);
    expect(() => validateShapes(SHAPES)).not.toThrow();
  });

  it('the support slots of the scalenohedron are (v on x, e on y) with y stored as d times the cap', () => {
    const [d, y] = shapeSizes(SHAPES[2], 2, 0);
    expect(d).toBe(2);
    expect(y).toBe(2 * CALCITE_SCALENO_CAP);
    expect(shapeSizes(SHAPES[1], 2, 0.5)[0]).toBe(2 * (1 + 0.5 * 0.38254));
    expect(() => shapeSizes(SHAPES[0], 2, 0)).toThrow();
  });

  it('rejects a shape with too many faces, a wrong id or a non unit normal', () => {
    const many: ShapeDef = { ...CUBE, faces: Array.from({ length: MAX_SHAPE_FACES + 1 }, () => CUBE.faces[0]) };
    expect(() => validateShapes([...SHAPES, many])).toThrow(/faces/);
    expect(() => validateShapes([...SHAPES, { ...CUBE, id: 4 }])).toThrow(/id/);
    expect(() => validateShapes([...SHAPES, { ...CUBE, faces: [{ n: [2, 0, 0], slot: 0, mul: 1 }] }])).toThrow(/unit/);
  });

  it('adding a shape is data: a cube gets its gauge from the table and its WGSL from the same generator', () => {
    const shapes = [...SHAPES, CUBE];
    const sizes: Sizes = { m: 1.5, r: 2, z: 3 };
    // inside, on a face, outside; the base face sits at 2 * z
    expect(crystalSignedGauge(7, [0, 0, 0], sizes, shapes)).toBe(-1.5);
    expect(crystalSignedGauge(7, [1.5, 0, 0], sizes, shapes)).toBe(0);
    expect(crystalSignedGauge(7, [0, 2.5, 0], sizes, shapes)).toBe(0.5);
    expect(crystalSignedGauge(7, [0, 0, -6], sizes, shapes)).toBe(0);
    expect(shapeSignedGauge(shapeDef(7, shapes), [0.5, -0.5, 0.5], [1, 1, 1])).toBe(-0.5);
    const t = buildShapeTable(shapes);
    expect(t.first).toEqual([0, 13, 19, 37, 46, 52, 70, 77]);
    expect(t.count).toEqual([13, 6, 18, 9, 6, 18, 7, 6]);
    const w = crystalShapeWgsl(shapes);
    expect(w).toContain('const SHAPE_N: u32 = 8u;');
    expect(w).toContain('const SHAPE_FIRST = array<u32, 8>(0u, 13u, 19u, 37u, 46u, 52u, 70u, 77u);');
    expect(w).toContain('array<vec3f, 83>');   // SF_N: 13 + 6 + 18 + 9 + 6 + 18 + 7 + 6 faces
    expect(w).toContain('array<u32, 83>');
    expect(w).toContain('const SF_MUL = array<f32, 83>(');
    expect(w).toContain('const SHAPE_MATERIAL = array<u32, 8>(M_QUARTZ, M_CALCITE, M_CALCITE, M_CELESTINE, M_PYRITE, M_PYRITE, M_DOLOMITE, M_CALCITE);');
    // no function is generated per shape: the same text with one more row in each table
    const fns = (s: string) => (s.match(/^fn \w+/gm) ?? []).join(',');
    expect(fns(w)).toBe(fns(crystalShapeWgsl()));
  });

  it('the table has the same face normals as the family functions, in the same order', () => {
    const w = crystalShapeWgsl();
    const lit = (n: Vec3) => `vec3f(${n.map((v) => v.toFixed(7)).join(', ')})`;
    const sf = w.slice(w.indexOf('const SF_N'), w.indexOf('const SF_SLOT'));
    const want = [...quartzFaces(), ...calciteRhombFaces(), ...calciteScalenoFaces(), ...celestineFaces(), ...pyriteCubeFaces(), ...pyritohedronFaces(), ...dolomiteFaces()].map((f) => lit(f.n));
    expect(sf.match(/vec3f\([^)]*\)/g)).toEqual(want);
  });

  it('has no kind >= 1 or kind != 0 test left in the kernels or the shader', () => {
    const all: Record<string, string> = {
      common: commonWgsl, growth: growthWgsl, crystal: crystalWgsl, nucleate: nucleateWgsl, sizes: crystalSizesWgsl(), shape: crystalShapeWgsl(), scene: sceneWgsl(),
    };
    for (const [name, src] of Object.entries(all)) {
      expect(src, name).not.toMatch(/kind >= 1u/);
      expect(src, name).not.toMatch(/select\(M_QUARTZ, M_CALCITE/);
      expect(src, name).not.toMatch(/crKind\([^)]*\) != 0u/);
      expect(src, name).not.toMatch(/(?<![.\w])kind != 0u/);
      expect(src, name).not.toMatch(/\bCAL_CAP\b/);
    }
  });
});
