import { describe, expect, it } from 'vitest';
import { applyHalf, dot, halvesTransform, mulMat, rotationAbout, sub, transpose, type V3 } from '../src/render/cut';
import { orbitBasis, orbitFromView, viewBasis } from '../src/render/camera';

const close = (a: V3, b: V3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

describe('halves transform', () => {
  const plane = { normal: [1, 0, 0] as V3, offset: 0.4 };
  it('is the identity when closed', () => {
    const h = halvesTransform(plane, 0, 4);
    const p: V3 = [1, 2, 3];
    close(applyHalf(h, 'A', p), p);
    close(applyHalf(h, 'B', p), p);
  });
  it('rotates matrices orthonormally', () => {
    const r = rotationAbout([0, 1, 0], 0.7);
    close(mulMat(transpose(r), mulMat(r, [1, 2, 3])), [1, 2, 3]);
  });
  it('points both cut faces toward the viewer when fully open', () => {
    const h = halvesTransform(plane, 1, 4);
    // outward normal of half A's cut face is -n, of half B's is +n
    const nA = mulMat(h.rotA, [-1, 0, 0]);
    const nB = mulMat(h.rotB, [1, 0, 0]);
    close(nA, h.facing);
    close(nB, h.facing);
    expect(Math.abs(dot(h.facing, plane.normal))).toBeLessThan(1e-9);
  });
  it('keeps points on the plane on the spine plane and puts the halves side by side', () => {
    const h = halvesTransform(plane, 1, 4);
    const pc = applyHalf(h, 'A', [plane.offset, 0, 0]); // a point of the cut face of A
    expect(dot(sub(pc, h.hinge), h.facing)).toBeCloseTo(0, 6);
    const cA = applyHalf(h, 'A', [plane.offset + 2, 0, 0]);
    const cB = applyHalf(h, 'B', [plane.offset - 2, 0, 0]);
    // centres of the two halves end up on opposite sides of the spine along the old normal direction
    expect(dot(sub(cA, h.hinge), plane.normal) * dot(sub(cB, h.hinge), plane.normal)).toBeLessThan(0);
  });
  it('handles a plane normal parallel to up', () => {
    const h = halvesTransform({ normal: [0, 1, 0], offset: 0 }, 1, 4);
    expect(Math.hypot(...h.hingeAxis)).toBeCloseTo(1, 6);
    expect(Math.abs(dot(h.hingeAxis, [0, 1, 0]))).toBeLessThan(1e-9);
  });
});

describe('camera', () => {
  it('orbit basis is orthonormal and looks at the target', () => {
    const b = orbitBasis({ yaw: 0.3, pitch: 0.4, distance: 20, target: [1, 2, 3], fovDeg: 40 });
    expect(Math.hypot(...b.fwd)).toBeCloseTo(1, 6);
    expect(dot(b.fwd, b.right)).toBeCloseTo(0, 6);
    expect(dot(b.fwd, b.up)).toBeCloseTo(0, 6);
    expect(Math.hypot(...sub(b.eye, [1, 2, 3]))).toBeCloseTo(20, 5);
  });
  it('round-trips a look-at camera through orbit parameters', () => {
    const v = { eye: [5, 6, 7] as V3, target: [0, 1, 0] as V3 };
    const o = orbitFromView(v);
    const b = orbitBasis(o);
    close(b.eye, v.eye);
    const b2 = viewBasis(v);
    close(b.fwd, b2.fwd);
  });
});
