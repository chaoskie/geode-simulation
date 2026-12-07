// Geometry of a cut geode: the plane, and the rigid transforms that open the two halves like a book.
// All lengths in cm, measured from the centre of the grid box.
export type V3 = [number, number, number];
/** Row-major 3x3 matrix. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export type CutStyle = 'crack' | 'saw';
export interface CutPlane { normal: V3; offset: number } // plane: dot(normal, p) = offset

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function mulMat(m: Mat3, v: V3): V3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
export const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Rodrigues rotation matrix about a unit axis. */
export function rotationAbout(axis: V3, angle: number): Mat3 {
  const [x, y, z] = axis;
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

export interface Halves {
  normal: V3; // unit plane normal
  offset: number;
  hinge: V3; // a point on the spine line (cm), on the far side of the plane as seen from `facing`
  hingeAxis: V3; // spine direction, in the plane
  facing: V3; // direction both cut faces point to when fully open (the viewer sits on this side)
  /** Rotation of half A (the side dot(n, p) > offset) and half B, local to world about the hinge. */
  rotA: Mat3;
  rotB: Mat3;
}

/**
 * Opening like a book: half A (n.p > offset) rotates +open*90 degrees about the spine, half B -open*90 degrees, so at
 * open = 1 both cut faces point along `facing` and the halves lie side by side. `radius` is the nodule radius: the spine
 * sits at the edge of the plane, radius * (1 + gap) from its centre.
 *
 * Definition of A and B (issue 26): A is always the half on the positive side of the plane normal, B the negative side, and
 * the opened halves stay on their own sides: A ends up at +n of the spine, B at -n, for every normal (flipping the normal
 * swaps the labels, never the physical half). The spine is on the far side of the plane (-facing), seen from the viewer who
 * sits on `facing`. The first version put it on the near side, which swung each half across to the opposite side and made
 * `keep: 'A'` show the half at the left or the right depending on the sign of the normal.
 */
export function halvesTransform(plane: CutPlane, open: number, radius: number, gap = 0.12, up: V3 = [0, 1, 0]): Halves {
  const n = norm(plane.normal);
  let hh = cross(up, n);
  if (Math.hypot(...hh) < 1e-3) hh = cross([1, 0, 0], n);
  hh = norm(hh);
  const facing = norm(cross(n, hh));
  const rho = radius * (1 + gap);
  const hinge = sub(scale(n, plane.offset), scale(facing, rho));
  const ang = Math.max(0, Math.min(1, open)) * (Math.PI / 2);
  return { normal: n, offset: plane.offset, hinge, hingeAxis: hh, facing, rotA: rotationAbout(hh, ang), rotB: rotationAbout(hh, -ang) };
}

/**
 * The half transforms the renderer draws a cut with: the fixed ones of an imported state when there are any, else the book opening
 * of the cut (the hinge the viewer and exports use: radius 0.42 of the grid, gap 0.12, up +z). Null for the whole geode.
 */
export function activeHalves(cut: { plane: CutPlane; open: number } | null, fixed: Halves | null, sizeCm: number): Halves | null {
  if (!cut) return null;
  return fixed ?? halvesTransform(cut.plane, cut.open, 0.42 * sizeCm, 0.12, [0, 0, 1]);
}

export function applyHalf(h: Halves, which: 'A' | 'B', p: V3): V3 {
  const r = which === 'A' ? h.rotA : h.rotB;
  return add(mulMat(r, sub(p, h.hinge)), h.hinge);
}
