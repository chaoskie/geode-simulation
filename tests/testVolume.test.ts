import { describe, expect, it } from 'vitest';
import { generateTestVolume } from '../src/render/testVolume';
import { CRYSTAL_WORDS, Material, cellCrystal, cellMaterial } from '../src/sim/layout';
import { quartzSignedGauge } from '../src/sim/crystalShape';

const N = 48;

// local = conj(q) rotate v, same as quatRotateInv in the shared WGSL
function rotateInv(q: number[], v: number[]): [number, number, number] {
  const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
  const tx = 2 * (qy * v[2] - qz * v[1]), ty = 2 * (qz * v[0] - qx * v[2]), tz = 2 * (qx * v[1] - qy * v[0]);
  return [v[0] + qw * tx + (qy * tz - qz * ty), v[1] + qw * ty + (qz * tx - qx * tz), v[2] + qw * tz + (qx * ty - qy * tx)];
}

describe('synthetic test volume', () => {
  const vol = generateTestVolume({ variant: 'parana', n: N, seed: 3 });
  const count = (v: typeof vol, m: number) => {
    let c = 0;
    for (const x of v.cell) if (cellMaterial(x) === m) c++;
    return c;
  };

  it('is deterministic', () => {
    const again = generateTestVolume({ variant: 'parana', n: N, seed: 3 });
    expect(again.cell).toEqual(vol.cell);
    expect(again.born).toEqual(vol.born);
    expect(again.timeline).toEqual(vol.timeline);
    expect(again.crystalCount).toBe(vol.crystalCount);
  });

  it('differs between seeds and variants', () => {
    expect(generateTestVolume({ variant: 'parana', n: N, seed: 4 }).cell).not.toEqual(vol.cell);
    expect(generateTestVolume({ variant: 'morocco', n: N, seed: 3 }).cell).not.toEqual(vol.cell);
  });

  it('has every layer, a hollow centre and air outside', () => {
    for (const m of [Material.Outside, Material.Host, Material.Celadonite, Material.Chalcedony, Material.Quartz, Material.Gas]) {
      expect(count(vol, m)).toBeGreaterThan(50);
    }
    expect(count(vol, Material.Fluid)).toBe(0);
    const c = Math.floor(N / 2);
    expect(cellMaterial(vol.cell[c + N * (c + N * c)])).toBe(Material.Gas);
    expect(cellMaterial(vol.cell[0])).toBe(Material.Outside);
  });

  it('agate born rises toward the cavity and quartz is younger than agate', () => {
    const c = Math.floor(N / 2);
    let last = -1, steps = 0;
    for (let x = 0; x < c; x++) {
      const i = x + N * (c + N * c);
      if (cellMaterial(vol.cell[i]) !== Material.Chalcedony) continue;
      expect(vol.born[i]).toBeGreaterThanOrEqual(last - 1e-3);
      last = vol.born[i];
      steps++;
    }
    expect(steps).toBeGreaterThan(3);
    let maxAgate = 0, minQuartz = Infinity;
    for (let i = 0; i < vol.cell.length; i++) {
      const m = cellMaterial(vol.cell[i]);
      if (m === Material.Chalcedony) maxAgate = Math.max(maxAgate, vol.born[i]);
      if (m === Material.Quartz) minQuartz = Math.min(minQuartz, vol.born[i]);
    }
    expect(minQuartz).toBeGreaterThan(maxAgate * 0.99);
  });

  it('owns quartz cells only inside the owning crystal (shared gauge)', () => {
    expect(vol.crystalCount).toBeGreaterThan(20);
    let checked = 0;
    const f = vol.crystalsF;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = vol.cell[x + N * (y + N * z)];
      if (cellMaterial(v) !== Material.Quartz) continue;
      const id = cellCrystal(v);
      expect(id).toBeGreaterThan(0);
      expect(id).toBeLessThanOrEqual(vol.crystalCount);
      const o = id * CRYSTAL_WORDS;
      const l = rotateInv([f[o + 4], f[o + 5], f[o + 6], f[o + 7]], [x + 0.5 - f[o], y + 0.5 - f[o + 1], z + 0.5 - f[o + 2]]);
      expect(quartzSignedGauge(l, { m: f[o + 8], r: f[o + 9], z: f[o + 10] })).toBeLessThanOrEqual(1e-4);
      checked++;
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('writes unit quaternions, alive flags and chemistry', () => {
    const f = vol.crystalsF, u = vol.crystalsU;
    for (let id = 1; id <= vol.crystalCount; id++) {
      const o = id * CRYSTAL_WORDS;
      expect(Math.hypot(f[o + 4], f[o + 5], f[o + 6], f[o + 7])).toBeCloseTo(1, 4);
      expect(u[o + 13]).toBe(1);
      expect(u[o + 3]).toBe(0);
      expect(f[o + 8]).toBeGreaterThan(0.5);
    }
    // like the simulation: little iron at nucleation (the iron of later zones comes from the timeline), half dose
    let dose = 0;
    for (let id = 1; id <= vol.crystalCount; id++) if ((u[id * CRYSTAL_WORDS + 12] >>> 24) === 128) dose++;
    expect(dose / vol.crystalCount).toBeGreaterThan(0.9);
    // the timeline carries the iron that makes the late zones violet (about 34 ppm at the end, like the parana preset)
    const lastFe = vol.timeline[(4096 - 1) * 4 + 2];
    expect(lastFe).toBeGreaterThan(25);
  });

  it('puts water at the bottom of the cavity when asked', () => {
    const w = generateTestVolume({ variant: 'parana', n: N, seed: 3, water: true });
    expect(count(w, Material.Fluid)).toBeGreaterThan(50);
    let maxY = -1;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (cellMaterial(w.cell[x + N * (y + N * z)]) === Material.Fluid) maxY = Math.max(maxY, y);
    }
    expect(maxY).toBeLessThan(N / 2);
    expect(count(w, Material.Gas)).toBeGreaterThan(50);
  });

  it('morocco has a smaller hollow than parana', () => {
    const m = generateTestVolume({ variant: 'morocco', n: N, seed: 3 });
    const frac = (v: typeof vol) => count(v, Material.Gas) / (count(v, Material.Gas) + count(v, Material.Chalcedony) + count(v, Material.Quartz));
    expect(frac(m)).toBeLessThan(frac(vol));
    expect(count(m, Material.Gas)).toBeGreaterThan(5);
  });
});
