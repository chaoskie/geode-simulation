import { describe, expect, it } from 'vitest';
import {
  DOLOMITE_A, DOLOMITE_C, SHAPES, SHAPE_DOLOMITE, SHAPE_PYRITE_CUBE, SHAPE_PYRITE_PYRITOHEDRON, angleDeg, crystalShapeWgsl, dolomiteFaces, dolomiteNormal,
  pyriteCubeFaces, pyritohedronFaces, shapeSignedGauge, validateShapes,
} from '../src/sim/crystalShape';
import { CrystalKind, MATERIALS, Material, MatFlag, isCrystalMat, isSolidMat } from '../src/sim/layout';
import { MINERALS, mineralIndex, mineralSlots, validateMinerals, validateStageMinerals } from '../src/sim/minerals';
import { resolveParams } from '../src/sim/params';
import { PRESETS, presetDurationYears, validatePreset } from '../src/sim/presets';
import { keokuk } from '../src/sim/presets/keokuk';
import { compositionAt } from '../src/sim/timeline';

const Z: [number, number, number] = [0, 0, 1];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

describe('pyrite shapes', () => {
  it('cube: six exact axis normals; pyritohedron: twelve {210} normals plus six {100} truncations', () => {
    const c = pyriteCubeFaces();
    expect(c.length).toBe(6);
    for (const f of c) expect(Math.abs(f.n[0]) + Math.abs(f.n[1]) + Math.abs(f.n[2])).toBe(1);
    const p = pyritohedronFaces();
    expect(p.filter((f) => f.family === 0).length).toBe(12);
    expect(p.filter((f) => f.family === 1).length).toBe(6);
    const r5 = Math.sqrt(5);
    for (const f of p.filter((x) => x.family === 0)) {
      const a = f.n.map((v) => Math.abs(v * r5)).sort((x, y) => y - x);
      expect(a[0]).toBeCloseTo(2, 12);
      expect(a[1]).toBeCloseTo(1, 12);
      expect(a[2]).toBe(0);
    }
  });
  it('{210} face angles of the pyritohedron: 53.13 degrees between (210) and (2-10)', () => {
    const p = pyritohedronFaces().filter((f) => f.family === 0).map((f) => f.n);
    const n210 = [2, 1, 0].map((v) => v / Math.sqrt(5)) as [number, number, number];
    const n2m10 = [2, -1, 0].map((v) => v / Math.sqrt(5)) as [number, number, number];
    expect(angleDeg(n210, n2m10)).toBeCloseTo(53.13, 2);
    // the enantiomorphic (1 2 0) is not in the table: this pyritohedron has the cyclic permutations of (2 1 0) only
    expect(p.some((n) => Math.abs(n[0] - 1 / Math.sqrt(5)) < 1e-9 && Math.abs(n[1] - 2 / Math.sqrt(5)) < 1e-9 && n[2] === 0)).toBe(false);
  });
  it('are shapes 4 and 5 of the pyrite mineral on the Pyrite material, and the table validates', () => {
    expect(SHAPES[SHAPE_PYRITE_CUBE]).toMatchObject({ id: 4, mineral: 'pyrite', material: 'Pyrite' });
    expect(SHAPES[SHAPE_PYRITE_PYRITOHEDRON]).toMatchObject({ id: 5, mineral: 'pyrite', material: 'Pyrite' });
    expect(() => validateShapes(SHAPES)).not.toThrow();
  });
  it('the cube is a cube and the pyritohedron has its axial edges truncated by the cube faces', () => {
    const cube = SHAPES[SHAPE_PYRITE_CUBE];
    expect(shapeSignedGauge(cube, [1, 1, 1], [1, 1, 1])).toBe(0);
    expect(shapeSignedGauge(cube, [0, 0, 0], [1, 1, 1])).toBe(-1);
    const ph = SHAPES[SHAPE_PYRITE_PYRITOHEDRON];
    // the axial edge of the {210} dodecahedron is at 1.118 d: inside the cap at 1.06 d the cube face is the larger gauge
    expect(shapeSignedGauge(ph, [1.118, 0, 0], ph.growth!.ratio)).toBeGreaterThan(0);
    expect(shapeSignedGauge(ph, [1.0, 0, 0], ph.growth!.ratio)).toBeLessThan(0);
  });
});

describe('dolomite shape', () => {
  it('uses the Handbook hexagonal cell (a 4.812, c 16.020)', () => {
    expect([DOLOMITE_A, DOLOMITE_C]).toEqual([4.812, 16.02]);
  });
  it('indexing check: the cleavage rhombohedron is {10-14} in this cell (d 2.888, the 100 percent powder line), not {10-11} (d 4.03)', () => {
    const d = (h: number, k: number, l: number) => 1 / Math.sqrt(((4 / 3) * (h * h + h * k + k * k)) / DOLOMITE_A ** 2 + (l * l) / DOLOMITE_C ** 2);
    expect(d(1, 0, 4)).toBeCloseTo(2.886, 1);
    expect(Math.abs(d(1, 0, 4) - 2.886)).toBeLessThan(0.005);
    expect(d(1, 0, 1)).toBeGreaterThan(4);
  });
  it('rhombohedron: normals 43.9 degrees from c, neighbouring faces about 73.7 degrees apart (cleavage angle of dolomite, 73 deg 45 min from memory)', () => {
    const n = dolomiteNormal(1, 0, 4);
    expect(angleDeg(n, Z)).toBeGreaterThan(43.5);
    expect(angleDeg(n, Z)).toBeLessThan(44.5);
    const up = dolomiteFaces().filter((f) => f.family === 0 && f.n[2] > 0).map((f) => f.n);
    expect(up.length).toBe(3);
    expect(angleDeg(up[0], up[1])).toBeCloseTo(73.7, 0);
  });
  it('has 6 rhombohedron faces and a top cap: shape 6 of the dolomite mineral on the Dolomite material', () => {
    const f = dolomiteFaces();
    expect(f.length).toBe(7);
    expect(f.filter((x) => x.family === 1).map((x) => x.n)).toEqual([Z]);
    expect(SHAPES[SHAPE_DOLOMITE]).toMatchObject({ id: 6, mineral: 'dolomite', material: 'Dolomite' });
    expect(SHAPE_DOLOMITE).toBe(CrystalKind.Dolomite);
    // inversion symmetric rhombohedron: opposite normals exist
    const rh = f.filter((x) => x.family === 0);
    for (const a of rh) expect(rh.some((b) => dot(a.n, b.n) < -0.999999)).toBe(true);
  });
  it('adds rows to the generated WGSL', () => {
    const w = crystalShapeWgsl();
    expect(w).toContain(`const MIN_PYRITE: u32 = ${mineralIndex('pyrite')}u;`);
    expect(w).toContain('M_DOLOMITE');
    expect(w).toContain('M_PYRITE');
  });
});

describe('materials 12 to 14', () => {
  it('Dolomite 13 and Pyrite 14 are solid crystals; 12 is reserved for barite with no class', () => {
    expect(Material.Dolomite).toBe(13);
    expect(Material.Pyrite).toBe(14);
    expect(MATERIALS[13].name).toBe('Dolomite');
    expect(MATERIALS[14].name).toBe('Pyrite');
    expect(isCrystalMat(13) && isSolidMat(13) && isCrystalMat(14) && isSolidMat(14)).toBe(true);
    expect(MATERIALS[12].name).toBe('Barite');
    expect(MATERIALS[12].flags & (MatFlag.SOLID | MatFlag.CRYSTAL | MatFlag.WALL)).toBe(0);
    MATERIALS.forEach((m, i) => expect(m.id).toBe(i));
  });
});

describe('pyrite and dolomite rows', () => {
  it('the table is sound; both rows are track driven with parameters', () => {
    expect(validateMinerals(MINERALS)).toEqual([]);
    const py = MINERALS[mineralIndex('pyrite')], dol = MINERALS[mineralIndex('dolomite')];
    expect(py.solute).toBe('track');
    expect(py.habits).toEqual([CrystalKind.Pyrite, CrystalKind.PyritePyritohedron]);
    expect(py.nucleation?.primary?.substrate).toContain('Quartz');
    expect(py.nucleation?.primary?.substrate).toContain('wall');
    expect(dol.solute).toBe('track');
    expect(dol.habits).toEqual([CrystalKind.Dolomite]);
    expect(() => resolveParams({})).not.toThrow();
  });
  it('pyrite is an opaque metal with the brassy f0 of the Handbook reflectance: red above green above blue, 0.45 to 0.56', () => {
    const o = MINERALS[mineralIndex('pyrite')].optics!;
    expect(o.model).toBe('opaque-metal');
    const f0 = o.f0!;
    expect(f0[0]).toBeGreaterThan(f0[1]);
    expect(f0[1]).toBeGreaterThan(f0[2]);
    expect(f0[0]).toBeLessThanOrEqual(0.56);
    expect(f0[2]).toBeGreaterThanOrEqual(0.45);
  });
  it('dolomite has the mean of the Handbook indices (omega 1.679, epsilon 1.500) and a pale pink-tan absorption', () => {
    const o = MINERALS[mineralIndex('dolomite')].optics!;
    expect(o.ior).toBeCloseTo((2 * 1.679 + 1.5) / 3, 3);
    expect(o.iorE).toBe(1.5);
    expect(o.sigma[0]).toBeLessThan(o.sigma[2]);
  });
});

describe('keokuk late stages', () => {
  const names = keokuk.stages.map((s) => s.name);
  it('is valid and uses only known minerals; pyrite, calcite, dolomite come after the drusy quartz', () => {
    expect(PRESETS.keokuk).toBe(keokuk);
    expect(validatePreset(keokuk)).toEqual([]);
    expect(validateStageMinerals(keokuk.stages)).toEqual([]);
    expect(names.indexOf('late pyrite')).toBeGreaterThan(names.indexOf('drusy quartz'));
    expect(names.indexOf('dolomite crust')).toBeGreaterThan(names.indexOf('late calcite'));
  });
  it('pyrite grows in a reducing stage at a low drive; dolomite at a modest one; both below 100 degrees C', () => {
    const p = resolveParams(keokuk.params);
    const t0 = (name: string) => {
      let y = 0;
      for (const s of keokuk.stages) { if (s.name === name) return y + s.durationYears / 2; y += s.durationYears; }
      throw new Error(name);
    };
    const stageOf = (name: string) => keokuk.stages.find((s) => s.name === name)!;
    const py = compositionAt(keokuk, p, t0('late pyrite'));
    expect(py.redox).toBeLessThan(0.3);
    expect(py.drives.pyrite).toBeGreaterThan(0);
    expect(py.drives.pyrite).toBeLessThan(0.5);
    expect(py.tempC).toBeLessThan(100);
    const dol = compositionAt(keokuk, p, t0('dolomite crust'));
    expect(dol.drives.dolomite).toBeGreaterThan(0);
    expect(dol.tempC).toBeLessThan(100);
    for (const [id, comp, name] of [['pyrite', py, 'late pyrite'], ['dolomite', dol, 'dolomite crust']] as const) {
      const slot = mineralSlots({ table: MINERALS, stage: stageOf(name), comp, params: p, cellCm: 0.125, dt: p.yearsPerStep }).find((s) => s.mineral === mineralIndex(id))!;
      expect(slot.vel, id).toBeGreaterThan(0);
      expect(slot.spacing, id).toBeGreaterThan(0);
    }
    expect(presetDurationYears(keokuk)).toBeGreaterThan(0);
  });
});
