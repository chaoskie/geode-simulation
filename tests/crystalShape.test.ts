import { describe, expect, it } from 'vitest';
import { quartzFaces, quartzSignedGauge } from '../src/sim/crystalShape';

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
