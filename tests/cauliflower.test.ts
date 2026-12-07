import { describe, expect, it } from 'vitest';
import { cauliflowerField, cauliflowerLobes, cavityIsEnclosed, generateCavity, type CavitySpec } from '../src/sim/cavity';
import { isOutsideMat } from '../src/sim/layout';
import { PRESETS, getPreset, validatePreset } from '../src/sim/presets';

const same = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('cauliflower lobes', () => {
  const spec = getPreset('keokuk').cavity.cauliflower!;
  it('draw 5 to 12 spheres, deterministic per seed, all containing the origin, farthest reach 1', () => {
    const counts = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const a = cauliflowerLobes(spec, seed), b = cauliflowerLobes(spec, seed);
      expect(a).toEqual(b);
      expect(a.length).toBeGreaterThanOrEqual(5);
      expect(a.length).toBeLessThanOrEqual(12);
      counts.add(a.length);
      for (const l of a) expect(Math.hypot(...l.c)).toBeLessThanOrEqual(l.r + 1e-12);
      expect(Math.max(...a.map((l) => Math.hypot(...l.c) + l.r))).toBeCloseTo(1, 10);
      expect(cauliflowerField(a, 1, 0, 0, 0)).toBeLessThan(0);
    }
    expect(counts.size).toBeGreaterThan(3);
    expect(cauliflowerLobes(spec, 1)).not.toEqual(cauliflowerLobes(spec, 2));
  });
  it('clamps the lobe range to 5..12', () => {
    expect(cauliflowerLobes({ ...spec, lobes: [1, 1] }, 3).length).toBe(5);
    expect(cauliflowerLobes({ ...spec, lobes: [30, 40] }, 3).length).toBe(12);
  });
});

describe('keokuk preset', { timeout: 60_000 }, () => {
  const p = getPreset('keokuk');
  it('is listed and validates; stages are rind, megaquartz, drusy quartz, then late pyrite, calcite and dolomite at burial temperatures', () => {
    expect(Object.keys(PRESETS)).toContain('keokuk');
    expect(validatePreset(p)).toEqual([]);
    expect(p.stages.map((s) => s.phases[0])).toEqual(['chalcedony', 'quartz', 'quartz', undefined, 'calcite', undefined]);
    for (const s of p.stages) for (const [, t] of s.temperatureC!.pts) { expect(t).toBeGreaterThanOrEqual(30); expect(t).toBeLessThanOrEqual(90); }
  });
  it('cavity is deterministic, enclosed, knobbly and varies with the seed (seeds 1 to 4)', () => {
    const vols: number[] = [];
    for (let seed = 1; seed <= 4; seed++) {
      const a = generateCavity(p.cavity, 96, seed), b = generateCavity(p.cavity, 96, seed);
      expect(same(a.cell, b.cell)).toBe(true);
      expect(cavityIsEnclosed(a)).toBe(true);
      expect(a.counts.cavity).toBeGreaterThan(8000);
      vols.push(a.counts.cavity);
    }
    expect(new Set(vols).size).toBeGreaterThan(1);
    expect(same(generateCavity(p.cavity, 48, 1).cell, generateCavity(p.cavity, 48, 2).cell)).toBe(false);
  });
  it('the nodule is not a sphere: its volume is below the bounding ball and the lobes break the symmetry', () => {
    const g = generateCavity(p.cavity, 96, 1);
    const ball = (4 / 3) * Math.PI * 7 ** 3;
    const vol = g.cavityVolumeCm3 + g.hostVolumeCm3;
    expect(vol).toBeLessThan(0.8 * ball);
    expect(vol).toBeGreaterThan(0.25 * ball);
  });
  it('a plain ellipsoid spec is not affected by the optional field', () => {
    const plain: CavitySpec = { boxCm: 16, nodule: { radiiCm: [6, 6, 6], bumpAmp: 0, bumpFreq: 2 }, cavity: { shape: 'sphere', radiiCm: [4, 4, 4], noiseAmp: 0, noiseFreq: 3 } };
    expect(same(generateCavity(plain, 32, 1).cell, generateCavity({ ...plain, cauliflower: undefined }, 32, 1).cell)).toBe(true);
  });
  it('a cauliflower cavity without a cauliflower spec throws', () => {
    expect(() => generateCavity({ ...p.cavity, cauliflower: undefined }, 16, 1)).toThrow();
  });
});

describe('cauliflower knobs', { timeout: 60_000 }, () => {
  const base = getPreset('keokuk');
  const without = (): CavitySpec => {
    const c: CavitySpec = JSON.parse(JSON.stringify(base.cavity));
    delete c.cauliflower!.knobs;
    return c;
  };
  it('are part of the keokuk preset, change the outline, and are off when unset', () => {
    expect(base.cavity.cauliflower!.knobs).toBeDefined();
    expect(same(generateCavity(without(), 48, 1).cell, generateCavity(without(), 48, 1).cell)).toBe(true);
    expect(same(generateCavity(without(), 48, 1).cell, generateCavity(base.cavity, 48, 1).cell)).toBe(false);
  });
  it('make the surface rougher: more outside/non-outside boundary faces than the smooth outline', () => {
    const faces = (spec: CavitySpec) => {
      const n = 96, g = generateCavity(spec, n, 1);
      const out = (i: number) => isOutsideMat(g.cell[i] & 0xff);
      let f = 0;
      for (let z = 1; z < n - 1; z++) for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
        const i = x + n * (y + n * z), o = out(i);
        if (o !== out(i + 1)) f++;
        if (o !== out(i + n)) f++;
        if (o !== out(i + n * n)) f++;
      }
      return f;
    };
    expect(faces(base.cavity)).toBeGreaterThan(faces(without()) * 1.15);
  });
});
