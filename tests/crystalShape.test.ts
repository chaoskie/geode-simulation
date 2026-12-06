import { describe, expect, it } from 'vitest';
import {
  CALCITE_SCALENO_CAP, calciteRhombFaces, calciteScalenoFaces, crystalShapeWgsl, crystalSignedGauge, quartzFaces, quartzSignedGauge,
} from '../src/sim/crystalShape';

describe('quartz shape', () => {
  const s = { m: 1, r: 1.1, z: 0.9 };
  it('has 6 prism, 6 rhombohedral and 1 base face with unit normals', () => {
    const f = quartzFaces();
    expect(f.length).toBe(13);
    for (const { n } of f) expect(Math.hypot(...n)).toBeCloseTo(1, 6);
  });
  it('contains the origin and a point up the c-axis, not one beyond the tip', () => {
    expect(quartzSignedGauge([0, 0, 0], s)).toBeLessThan(0);
    // the tip on the c-axis is at min over r/z faces of d / cos(51.79°) = 0.9 / 0.6185 = 1.455
    expect(quartzSignedGauge([0, 0, 1.4], s)).toBeLessThan(0);
    expect(quartzSignedGauge([0, 0, 1.5], s)).toBeGreaterThan(0);
  });
  it('prism width is set by m', () => {
    expect(quartzSignedGauge([0.99, 0, 0.1], s)).toBeLessThan(0);
    expect(quartzSignedGauge([1.01, 0, 0.1], s)).toBeGreaterThan(0);
  });
});

describe('calcite shapes', () => {
  const deg = (x: number) => (Math.acos(Math.max(-1, Math.min(1, x))) * 180) / Math.PI;
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  it('the cleavage rhombohedron has 6 unit faces, 44.6 degrees from c and 74.9 degrees apart', () => {
    const f = calciteRhombFaces();
    expect(f.length).toBe(6);
    for (const { n } of f) expect(Math.hypot(...n)).toBeCloseTo(1, 6);
    const up = f.filter((x) => x.n[2] > 0);
    expect(up.length).toBe(3);
    for (const { n } of up) expect(deg(n[2])).toBeCloseTo(44.64, 1);
    // textbook: 74 deg 55 min between the cleavage faces
    expect(deg(dot(up[0].n, up[1].n))).toBeCloseTo(74.92, 1);
  });
  it('the scalenohedron has 12 steep v faces (69 degrees from c) and 6 e faces', () => {
    const f = calciteScalenoFaces();
    expect(f.length).toBe(18);
    const v = f.filter((x) => x.family === 0);
    expect(v.length).toBe(12);
    for (const { n } of v) expect(Math.abs(deg(Math.abs(n[2])) - 69.0)).toBeLessThan(0.3);
    expect(f.filter((x) => x.family === 1).length).toBe(6);
  });
  it('is point symmetric (inversion) and 3-fold about c', () => {
    for (const faces of [calciteRhombFaces(), calciteScalenoFaces()]) {
      for (const { n } of faces) {
        expect(faces.some((o) => Math.hypot(o.n[0] + n[0], o.n[1] + n[1], o.n[2] + n[2]) < 1e-6)).toBe(true);
        const a = (2 * Math.PI) / 3;
        const r = [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a), n[2]];
        expect(faces.some((o) => Math.hypot(o.n[0] - r[0], o.n[1] - r[1], o.n[2] - r[2]) < 1e-6)).toBe(true);
      }
    }
  });
  it('the rhombohedron tip on the c-axis is at d / cos(44.64 deg), the scalenohedron tip is longer and capped', () => {
    const d = 1;
    const tip = d / Math.cos((44.64 * Math.PI) / 180);
    const s = { m: d, r: d, z: d };
    expect(crystalSignedGauge(1, [0, 0, tip - 0.02], s)).toBeLessThan(0);
    expect(crystalSignedGauge(1, [0, 0, tip + 0.02], s)).toBeGreaterThan(0);
    // pure v tip at d / cos(69 deg); the cap e at 1.8 d truncates it to 1.8 d / cos(44.64 deg)
    const sv = { m: d, r: d * CALCITE_SCALENO_CAP, z: d };
    const capTip = (d * CALCITE_SCALENO_CAP) / Math.cos((44.64 * Math.PI) / 180);
    const vTip = d / Math.cos((69.0 * Math.PI) / 180);
    expect(Math.min(capTip, vTip)).toBeGreaterThan(2);
    expect(crystalSignedGauge(2, [0, 0, 0], sv)).toBeLessThan(0);
    expect(crystalSignedGauge(2, [0, 0, Math.min(capTip, vTip) + 0.05], sv)).toBeGreaterThan(0);
  });
  it('quartz through the kind switch is unchanged and the WGSL exposes the switch next to the qz functions', () => {
    const s = { m: 1, r: 1.1, z: 0.9 };
    expect(crystalSignedGauge(0, [0.3, 0.2, 0.5], s)).toBe(quartzSignedGauge([0.3, 0.2, 0.5], s));
    const w = crystalShapeWgsl();
    for (const name of ['fn qzGauge', 'fn qzRay', 'fn qzNormal', 'fn crystalGauge', 'fn crystalRay', 'fn crystalNormal', 'fn crystalRayN', 'fn crystalFaceNormal']) expect(w).toContain(name);
  });
});
