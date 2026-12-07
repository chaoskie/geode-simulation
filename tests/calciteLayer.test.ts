import { describe, expect, it } from 'vitest';
import { Material, MATERIALS, isBandedMat, isLayerMat, isSolidMat, isWallMat, isCrystalMat } from '../src/sim/layout';
import { materialWgsl } from '../src/sim/materials';
import { mineralWgsl } from '../src/sim/minerals';
import { paramDef, resolveParams } from '../src/sim/params';
import { HIDDEN_PRESETS, PHASE_BIT, getPreset, presetIds, validatePreset } from '../src/sim/presets';
import { compositionAt, stageStarts } from '../src/sim/timeline';
import growthSrc from '../src/sim/gpu/growth.wgsl?raw';
import nucleateSrc from '../src/sim/gpu/nucleate.wgsl?raw';

describe('FibrousCalcite material', () => {
  it('is id 9, a solid wall layer that is not banded and not a crystal', () => {
    expect(Material.FibrousCalcite).toBe(9);
    expect(MATERIALS[9].name).toBe('FibrousCalcite');
    expect(MATERIALS[9].cls).toBe('layer');
    expect(isSolidMat(9) && isWallMat(9) && isLayerMat(9)).toBe(true);
    expect(isBandedMat(9)).toBe(false);
    expect(isCrystalMat(9)).toBe(false);
  });
  it('is generated into the WGSL table', () => {
    expect(materialWgsl()).toContain('const M_FIBROUSCALCITE: u32 = 9u;');
  });
  it('is written by the growth kernel only', () => {
    // the track layer loop writes the material of its mineral (MINERAL_MATERIAL), and the table gives the fringe that material
    expect(growthSrc).toContain('packCell(MINERAL_MATERIAL[m], 0u)');
    expect(mineralWgsl()).toMatch(/MINERAL_MATERIAL = array<u32, \d+>\([^)]*M_FIBROUSCALCITE/);
    expect(nucleateSrc).not.toContain('M_FIBROUSCALCITE');
    expect(nucleateSrc).not.toContain('MINERAL_MATERIAL');
  });
});

describe('carbonate parameters', () => {
  it('have sources, ranges and are flagged uncertain', () => {
    for (const k of ['calciteRateScale', 'calciteEaKJ']) {
      const d = paramDef(k);
      expect(d.source.length).toBeGreaterThan(0);
      expect(d.uncertain).toBe(true);
      expect(d.default).toBeGreaterThanOrEqual(d.min);
      expect(d.default).toBeLessThanOrEqual(d.max);
    }
    expect(() => resolveParams({ calciteEaKJ: 200 })).toThrow(RangeError);
  });
});

describe('septarian-check preset', () => {
  const p = getPreset('septarian-check');
  it('validates, is not listed and uses a crack cavity', () => {
    expect(validatePreset(p)).toEqual([]);
    expect(presetIds()).not.toContain('septarian-check');
    expect(HIDDEN_PRESETS['septarian-check']).toBe(p);
    expect(p.cavity.cavity.shape).toBe('crack');
  });
  it('runs a fringe stage then a wall-substrate calcite stage', () => {
    const params = resolveParams(p.params);
    const starts = stageStarts(p);
    const a = compositionAt(p, params, starts[0] + 10);
    const b = compositionAt(p, params, starts[1] + 10);
    expect(a.phases).toBe(PHASE_BIT.calciteFringe);
    expect(a.calciteWall).toBe(0);
    expect(a.calcite).toBeGreaterThan(0);
    expect(b.phases).toBe(PHASE_BIT.calcite);
    expect(b.calciteWall).toBe(1);
  });
  it('existing presets keep the default quartz substrate', () => {
    for (const id of presetIds().filter((id) => id !== 'septarian')) {
      const c = compositionAt(getPreset(id), resolveParams(), 1);
      expect(c.calciteWall).toBe(0);
      expect(c.phases & PHASE_BIT.calciteFringe).toBe(0);
    }
  });
});
