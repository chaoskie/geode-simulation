import { describe, expect, it } from 'vitest';
import { cavityIsEnclosed, generateCavity, mulberry32, valueNoise, type CavitySpec } from '../src/sim/cavity';
import { Material } from '../src/sim/layout';
import { PRESETS } from '../src/sim/presets';

const sphere: CavitySpec = {
  boxCm: 20,
  nodule: { radiiCm: [8, 8, 8], bumpAmp: 0, bumpFreq: 2 },
  cavity: { shape: 'sphere', radiiCm: [5, 5, 5], noiseAmp: 0, noiseFreq: 3 },
};
const same = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i]);
const ball = (r: number) => (4 / 3) * Math.PI * r ** 3;

describe('cavity generator', { timeout: 30_000 }, () => {
  it('is deterministic for the same seed and differs for another seed (noise on)', () => {
    const spec: CavitySpec = { ...sphere, nodule: { ...sphere.nodule, bumpAmp: 0.08 }, cavity: { ...sphere.cavity, noiseAmp: 0.05 } };
    const a = generateCavity(spec, 48, 7);
    const b = generateCavity(spec, 48, 7);
    const c = generateCavity(spec, 48, 8);
    expect(same(a.cell, b.cell)).toBe(true);
    expect(same(a.cell, c.cell)).toBe(false);
  });
  it('has the analytic volumes for a sphere in a sphere (within 3 %)', () => {
    const g = generateCavity(sphere, 96, 1);
    expect(g.cavityVolumeCm3 / ball(5)).toBeGreaterThan(0.97);
    expect(g.cavityVolumeCm3 / ball(5)).toBeLessThan(1.03);
    expect((g.cavityVolumeCm3 + g.hostVolumeCm3) / ball(8)).toBeGreaterThan(0.97);
    expect((g.cavityVolumeCm3 + g.hostVolumeCm3) / ball(8)).toBeLessThan(1.03);
    expect(g.counts.cavity + g.counts.host + g.counts.outside).toBe(96 ** 3);
    expect(cavityIsEnclosed(g)).toBe(true);
  });
  it('writes only fluid, host and outside, with crystal id 0 and born -1', () => {
    const g = generateCavity(sphere, 32, 1);
    const allowed = new Set<number>([Material.Fluid, Material.Host, Material.Outside]);
    for (const c of g.cell) expect(allowed.has(c)).toBe(true);
    expect(g.born.every((v) => v === -1)).toBe(true);
  });
  it('a flattened floor removes the lower part of the cavity', () => {
    const full = generateCavity(sphere, 64, 1);
    const cut = generateCavity({ ...sphere, cavity: { ...sphere.cavity, floorLevel: -0.5 } }, 64, 1);
    const half = generateCavity({ ...sphere, cavity: { ...sphere.cavity, floorLevel: 0 } }, 64, 1);
    expect(cut.cavityVolumeCm3).toBeLessThan(full.cavityVolumeCm3);
    expect(half.cavityVolumeCm3 / full.cavityVolumeCm3).toBeGreaterThan(0.47);
    expect(half.cavityVolumeCm3 / full.cavityVolumeCm3).toBeLessThan(0.53);
    // the floor is flat: no fluid below the cut plane
    const n = 64, h = 20 / n;
    for (let y = 0; y < n; y++) {
      const py = ((y + 0.5) / n - 0.5) * 20;
      if (py > -0.5 * 5 - h) continue;
      for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) expect(cut.cell[x + n * (y + n * z)] & 0xff).not.toBe(Material.Fluid);
    }
  });
  it('lens cavity has the volume of two intersecting caps', () => {
    const a = 5, b = 2;
    const g = generateCavity({ ...sphere, cavity: { shape: 'lens', radiiCm: [a, b, a], noiseAmp: 0, noiseFreq: 3 } }, 96, 1);
    const R = (a * a + b * b) / (2 * b);
    const capH = b;
    const cap = (Math.PI * capH * capH * (3 * R - capH)) / 3;
    expect(g.cavityVolumeCm3 / (2 * cap)).toBeGreaterThan(0.93);
    expect(g.cavityVolumeCm3 / (2 * cap)).toBeLessThan(1.07);
  });
  it('every preset produces an enclosed cavity at n = 96', () => {
    for (const p of Object.values(PRESETS)) {
      const g = generateCavity(p.cavity, 96, 3);
      expect(g.counts.cavity, p.id).toBeGreaterThan(5000);
      expect(cavityIsEnclosed(g), p.id).toBe(true);
    }
  });
});

describe('random helpers', () => {
  it('mulberry32 repeats and stays in [0, 1)', () => {
    const a = mulberry32(5), b = mulberry32(5);
    for (let i = 0; i < 100; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('value noise is bounded and a pure function of its arguments', () => {
    for (let i = 0; i < 200; i++) {
      const v = valueNoise(i * 0.37, i * 0.11, i * 0.73, 3);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(v).toBe(valueNoise(i * 0.37, i * 0.11, i * 0.73, 3));
    }
  });
});
