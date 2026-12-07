import { describe, expect, it } from 'vitest';
import { bleachShare } from '../src/render/heat';
import {
  CELESTINE_A, CELESTINE_B, CELESTINE_C, SHAPES, SHAPE_CELESTINE, angleDeg, celestineFaces, celestineNormal, crystalShapeWgsl, shapeDef, validateShapes,
} from '../src/sim/crystalShape';
import { CrystalKind, MATERIALS, Material, MatFlag, isCrystalMat, isSolidMat } from '../src/sim/layout';
import { MINERALS, mineralIndex, mineralSlots, validateMinerals, validateStageMinerals } from '../src/sim/minerals';
import { resolveParams } from '../src/sim/params';
import { PRESETS, presetDurationYears, validatePreset } from '../src/sim/presets';
import { celestine } from '../src/sim/presets/celestine';
import { compositionAt } from '../src/sim/timeline';

const Z: [number, number, number] = [0, 0, 1];

describe('celestine shape', () => {
  it('uses the Handbook cell in Pnma (a 8.359, b 5.352, c 6.866)', () => {
    expect([CELESTINE_A, CELESTINE_B, CELESTINE_C]).toEqual([8.359, 5.352, 6.866]);
  });

  it('{210} normals follow Miller indices: 38.0 degrees from a, 76.0 degrees between (210) and (2-10)', () => {
    const n = celestineNormal(2, 1, 0);
    expect((Math.atan2(n[1], n[0]) * 180) / Math.PI).toBeCloseTo(37.99, 1);
    expect(angleDeg(celestineNormal(2, 1, 0), celestineNormal(2, -1, 0))).toBeCloseTo(75.98, 1);
    // the Pbnm reading of the same indices would give a different prism (docs/research/pressure-temperature.md section 7)
    const wrong = angleDeg([2 / CELESTINE_C, 1 / CELESTINE_A, 0], [2 / CELESTINE_C, -1 / CELESTINE_A, 0]);
    expect(Math.abs(wrong - 75.98)).toBeGreaterThan(5);
  });

  it('terminations: {101} tilts 39.4 degrees from c, {011} 52.1 degrees', () => {
    expect(angleDeg(celestineNormal(1, 0, 1), Z)).toBeCloseTo(39.4, 1);
    expect(angleDeg(celestineNormal(0, 1, 1), Z)).toBeCloseTo(52.06, 1);
    expect(angleDeg(celestineNormal(1, 0, 1), celestineNormal(-1, 0, 1))).toBeCloseTo(78.8, 1);
    expect(angleDeg(celestineNormal(0, 1, 1), celestineNormal(0, -1, 1))).toBeCloseTo(104.13, 1);
  });

  it('prism faces are parallel to c', () => {
    const prism = celestineFaces().filter((f) => f.family === 0 && f.n[2] === 0);
    expect(prism.length).toBe(4);
  });

  it('has 4 prism faces, 2 {101}, 2 {011} and a base, as shape id 3 of the celestine mineral on the Celestine material', () => {
    const f = celestineFaces();
    expect(f.length).toBe(9);
    expect(f.filter((x) => x.family === 1).length).toBe(2);
    expect(f.filter((x) => x.family === 2).length).toBe(2);
    expect(SHAPE_CELESTINE).toBe(CrystalKind.Celestine);
    expect(SHAPES[3]).toMatchObject({ id: 3, mineral: 'celestine', material: 'Celestine' });
    expect(() => validateShapes(SHAPES)).not.toThrow();
    expect(shapeDef(3).faces.length).toBe(9);
  });

  it('adds rows to the generated WGSL', () => {
    const w = crystalShapeWgsl();
    expect(w).toContain('const MIN_CELESTINE: u32 = 6u;');
    expect(w).toContain('M_CELESTINE');
  });
});

describe('celestine material', () => {
  it('is id 11 in the roadmap order, a solid crystal; id 10 is reserved with no class', () => {
    expect(Material.Celestine).toBe(11);
    expect(MATERIALS[11].name).toBe('Celestine');
    expect(isCrystalMat(11) && isSolidMat(11)).toBe(true);
    expect(MATERIALS[10].flags & (MatFlag.SOLID | MatFlag.CRYSTAL | MatFlag.WALL)).toBe(0);
  });
});

describe('celestine mineral row', () => {
  const row = MINERALS[mineralIndex('celestine')];
  it('is the seventh row (after the six existing ones) and the table is sound', () => {
    expect(mineralIndex('celestine')).toBe(6);
    expect(validateMinerals(MINERALS)).toEqual([]);
  });
  it('is track driven, no transport, with parameters for rate and nucleation', () => {
    expect(row.solute).toBe('track');
    expect(row.driveTrack).toBe('celestine');
    expect(row.habits).toEqual([CrystalKind.Celestine]);
    expect(row.rate.kind).toBe('arrhenius');
    expect(row.nucleation?.spacingParam).toBe('celestineSpacingCm');
  });
  it('has the Handbook refractive index (1.62 to 1.63), pale blue absorption (red most) and a heat bleach around 200 degrees C', () => {
    const o = row.optics!;
    expect(o.ior).toBeGreaterThanOrEqual(1.62);
    expect(o.ior).toBeLessThanOrEqual(1.63);
    expect(o.sigma[0]).toBeGreaterThan(o.sigma[1]);
    expect(o.sigma[1]).toBeGreaterThanOrEqual(o.sigma[2]);
    expect((o.heatBleachC![0] + o.heatBleachC![1]) / 2).toBe(200);
  });
  it('heat bleach: untouched at 0 and below 150, half at 200, gone at 250 and above', () => {
    const r = [150, 250] as const;
    expect(bleachShare(r, 0)).toBe(1);
    expect(bleachShare(r, 120)).toBe(1);
    expect(bleachShare(r, 200)).toBeCloseTo(0.5, 9);
    expect(bleachShare(r, 250)).toBe(0);
    expect(bleachShare(r, 600)).toBe(0);
  });
});

describe('celestine preset', () => {
  it('is listed, valid and uses only known minerals', () => {
    expect(PRESETS.celestine).toBe(celestine);
    expect(validatePreset(celestine)).toEqual([]);
    expect(validateStageMinerals(celestine.stages)).toEqual([]);
  });
  it('grows celestine at a low drive below 200 degrees C in its last stage and seeds it on a wall', () => {
    const st = celestine.stages[celestine.stages.length - 1];
    expect(st.minerals?.[0].id).toBe('celestine');
    const p = resolveParams(celestine.params);
    const comp = compositionAt(celestine, p, presetDurationYears(celestine) - 1000);
    expect(comp.drives.celestine).toBeGreaterThan(0);
    expect(comp.drives.celestine).toBeLessThan(1);
    expect(comp.tempC).toBeLessThan(200);
    const slot = mineralSlots({ table: MINERALS, stage: st, comp, params: p, cellCm: 0.125, dt: p.yearsPerStep }).find((s) => s.mineral === mineralIndex('celestine'))!;
    expect(slot.vel).toBeGreaterThan(0);
    expect(slot.drive).toBe(comp.drives.celestine);
    expect(slot.form).toBe(CrystalKind.Celestine);
    expect(slot.spacing).toBeGreaterThan(0);
  });
});
