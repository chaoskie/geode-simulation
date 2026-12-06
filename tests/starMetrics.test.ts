import { describe, expect, it } from 'vitest';
import { generateCavity, type CavitySpec } from '../src/sim/cavity';
import { Material, packCell } from '../src/sim/layout';
import { crackFraction, gridLobes, gridRadiusProfile, starMetrics } from '../src/sim/starMetrics';
import { septarianCavity, thundereggCavity } from './cavityFixtures';

const sphere: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [7.5, 7.5, 7.5], bumpAmp: 0, bumpFreq: 2 },
  cavity: { shape: 'sphere', radiiCm: [5, 5, 5], noiseAmp: 0, noiseFreq: 3 },
};

describe('star metrics on the grid', { timeout: 60_000 }, () => {
  it('dodecahedron fixture: about 4 to 6 lobes averaged over three cuts', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = generateCavity(thundereggCavity, 96, seed);
      const m = starMetrics(g.cell, 96, g.centreCells);
      expect(m.coreLobes).toBeGreaterThanOrEqual(3.5);
      expect(m.coreLobes).toBeLessThanOrEqual(6.5);
      for (const l of m.lobesPerCut) expect(l).toBeGreaterThanOrEqual(1);
    }
  });

  it('septarian fixture gives a positive value', () => {
    const g = generateCavity(septarianCavity, 96, 1);
    expect(starMetrics(g.cell, 96, g.centreCells).coreLobes).toBeGreaterThan(0);
  });

  it('a round cavity has 0 lobes', () => {
    const g = generateCavity(sphere, 96, 1);
    expect(starMetrics(g.cell, 96, g.centreCells).coreLobes).toBe(0);
    expect(gridLobes(gridRadiusProfile(g.cell, 96, g.centreCells, 2))).toBe(0);
  });

  it('crackFraction of a sphere in a sphere is the analytic ratio (within 3 %)', () => {
    const g = generateCavity(sphere, 96, 1);
    const ratio = (5 / 7.5) ** 3;
    expect(Math.abs(crackFraction(g.cell) / ratio - 1)).toBeLessThan(0.03);
  });

  it('infill does not change the metrics: only Host and Outside cells are not cavity', () => {
    const g = generateCavity(thundereggCavity, 64, 2);
    const before = starMetrics(g.cell, 64, g.centreCells);
    const filled = g.cell.map((c, i) => ((c & 0xff) === Material.Fluid ? packCell(i % 2 ? Material.Chalcedony : Material.Quartz, 3) : c));
    expect(starMetrics(filled, 64, g.centreCells)).toEqual(before);
  });
});
