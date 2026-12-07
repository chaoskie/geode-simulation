import { describe, expect, it } from 'vitest';
import { activeHalves, applyHalf, dot, halvesTransform, mulMat, rotationAbout, sub, transpose, type V3 } from '../src/render/cut';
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

describe('halves A and B (issue 26)', () => {
  // deterministic spread of unit normals over the sphere, including negative x and z and the poles
  const normals: V3[] = [];
  for (let i = 0; i < 400; i++) {
    const z = 1 - 2 * ((i + 0.5) / 400), r = Math.sqrt(1 - z * z), a = i * 2.399963;
    normals.push([r * Math.cos(a), r * Math.sin(a), z]);
  }
  normals.push([1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]);
  const offsets = [-1.7, 0, 0.9];

  it('half A stays on the positive side of the normal and half B on the negative side when opened', () => {
    for (const n of normals) for (const offset of offsets) {
      const h = halvesTransform({ normal: n, offset }, 1, 4, 0.12, [0, 0, 1]);
      const cA = applyHalf(h, 'A', add3(scale3(n, offset), scale3(n, 2)));
      const cB = applyHalf(h, 'B', add3(scale3(n, offset), scale3(n, -2)));
      expect(dot(sub(cA, h.hinge), n)).toBeGreaterThan(0.1);
      expect(dot(sub(cB, h.hinge), n)).toBeLessThan(-0.1);
    }
  });
  it('flipping the plane (normal and offset negated) swaps the labels but puts each physical half at the same place', () => {
    for (const n of normals) for (const offset of offsets) {
      const h = halvesTransform({ normal: n, offset }, 0.8, 4, 0.12, [0, 0, 1]);
      const f = halvesTransform({ normal: scale3(n, -1), offset: -offset }, 0.8, 4, 0.12, [0, 0, 1]);
      for (const p of [[1.3, -0.4, 2.2], [-2, 1, 0.5]] as V3[]) {
        const onA = dot(n, p) > offset;
        close(applyHalf(h, onA ? 'A' : 'B', p), applyHalf(f, onA ? 'B' : 'A', p));
      }
    }
  });
  it('turns both cut faces to the viewer on the up side, for every normal', () => {
    for (const n of normals) {
      const h = halvesTransform({ normal: n, offset: 0.3 }, 1, 4, 0.12, [0, 0, 1]);
      close(mulMat(h.rotA, scale3(n, -1)), h.facing);
      close(mulMat(h.rotB, n), h.facing);
      expect(dot(h.facing, [0, 0, 1])).toBeGreaterThan(-1e-9);
    }
  });
  it('is the identity for every normal when closed', () => {
    for (const n of normals) {
      const h = halvesTransform({ normal: n, offset: 0.2 }, 0, 4, 0.12, [0, 0, 1]);
      close(applyHalf(h, 'A', [1, 2, 3]), [1, 2, 3]);
      close(applyHalf(h, 'B', [1, 2, 3]), [1, 2, 3]);
    }
  });
});

const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];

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

describe('activeHalves', () => {
  const cut = { plane: { normal: [1, 0, 0] as V3, offset: 0.4 }, open: 0.5 };
  it('is null for a whole geode, even with fixed halves', () => {
    expect(activeHalves(null, halvesTransform(cut.plane, 1, 4), 10)).toBeNull();
  });
  it('is the book opening of the cut when nothing is fixed', () => {
    expect(activeHalves(cut, null, 10)).toEqual(halvesTransform(cut.plane, cut.open, 4.2, 0.12, [0, 0, 1]));
  });
  it('is the fixed halves of an imported state, not a recomputation (exportState writes what the renderer draws)', () => {
    const fixed = halvesTransform({ normal: [0, 1, 0], offset: 0 }, 1, 9, 0.3, [0, 1, 0]);
    expect(activeHalves(cut, fixed, 10)).toBe(fixed);
  });
});
