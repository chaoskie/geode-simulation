// Geometry of the cut plane choice and the camera moves around it. Pure functions, no DOM, no GPU.
// Lengths are cm from the centre of the grid box, +Y is up (see render/cut.ts and render/camera.ts).

import { orbitBasis, type CameraBasis, type OrbitCamera } from '../render/camera';
import { add, cross, dot, halvesTransform, mulMat, norm, rotationAbout, scale, transpose, type CutPlane, type Mat3, type V3 } from '../render/cut';
import { IDENTITY, mulMat3 } from '../render/water';

/** The renderer places the spine of a cut geode for a nodule radius of this fraction of the box (see Renderer.writeUniforms). */
export const RENDERER_NODULE_FRACTION = 0.42;
export const HALVES_GAP = 0.12;
const HALVES_UP: V3 = [0, 0, 1];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Unit vector from the orbit target to the eye. */
export function cameraDirection(o: Pick<OrbitCamera, 'yaw' | 'pitch'>): V3 {
  const cp = Math.cos(o.pitch);
  return [cp * Math.sin(o.yaw), Math.sin(o.pitch), cp * Math.cos(o.yaw)];
}

/** Default plane: through the centre, facing the camera. The normal follows the camera yaw and stays horizontal. */
export function defaultPlaneNormal(o: Pick<OrbitCamera, 'yaw'>): V3 {
  return [Math.sin(o.yaw), 0, Math.cos(o.yaw)];
}

/**
 * Trackball turn of the plane normal by a pointer drag of (dx, dy) pixels: right drag swings the normal about the
 * camera's up axis, down drag about its right axis, so the plane follows the finger.
 */
export function rotateNormal(n: V3, basis: Pick<CameraBasis, 'right' | 'up'>, dx: number, dy: number, radiansPerPixel = 0.008): V3 {
  let v = mulMat(rotationAbout(norm(basis.up), dx * radiansPerPixel), n);
  v = mulMat(rotationAbout(norm(basis.right), dy * radiansPerPixel), v);
  return norm(v);
}

/** The plane for a slider fraction (-1..1 of the usable range) and a normal. `reach` is the usable offset in cm. */
export function planeFrom(normal: V3, fraction: number, reach: number): CutPlane {
  return { normal: norm(normal), offset: clamp(fraction, -1, 1) * reach };
}

/** Points of a circle of `radius` lying in the plane, centred at the foot of the perpendicular from the origin. */
export function outlinePoints(plane: CutPlane, radius: number, segments = 96): V3[] {
  const n = norm(plane.normal);
  const ref: V3 = Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(n, ref));
  const v = cross(n, u);
  const c = scale(n, plane.offset);
  const pts: V3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(add(c, add(scale(u, Math.cos(a) * radius), scale(v, Math.sin(a) * radius))));
  }
  return pts;
}

/** Pixel position of a world point for a camera and canvas size, or null when it is behind the camera. */
export function projectToPixels(p: V3, basis: CameraBasis, width: number, height: number): { x: number; y: number; depth: number } | null {
  const rel: V3 = [p[0] - basis.eye[0], p[1] - basis.eye[1], p[2] - basis.eye[2]];
  const z = dot(rel, basis.fwd);
  if (z <= 1e-3) return null;
  const aspect = width / height;
  const x = dot(rel, basis.right) / (z * basis.tanHalfFov * aspect);
  const y = dot(rel, basis.up) / (z * basis.tanHalfFov);
  return { x: (x * 0.5 + 0.5) * width, y: (0.5 - y * 0.5) * height, depth: z };
}

export function projectOutline(plane: CutPlane, radius: number, o: OrbitCamera, width: number, height: number): ({ x: number; y: number } | null)[] {
  const basis = orbitBasis(o);
  return outlinePoints(plane, radius).map((p) => projectToPixels(p, basis, width, height));
}

// ---------- camera views ----------

export interface CameraGoal { yaw: number; pitch: number; distance: number; target: V3; fovDeg: number }

/** Fractions of the canvas covered by interface panels on each side. The geode is framed in what is left. */
export interface Insets { left: number; right: number; top: number; bottom: number }
export const NO_INSETS: Insets = { left: 0, right: 0, top: 0, bottom: 0 };

/** Distance at which a width of `fitWidth` x box size fits a canvas of this aspect (vertical fov 35 degrees). */
export function fitDistance(aspect: number, baseDistance: number, fitWidth: number, fovDeg = 35): number {
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  return Math.max(baseDistance, fitWidth / (2 * tan * Math.max(0.2, aspect)));
}

/**
 * Frames a subject of `fitWidth` x `fitHeight` (times the box size) in the free part of the canvas: backs the camera off
 * until it fits and moves the look-at point so the subject sits in the middle of the free rectangle.
 */
export function frame(
  aspect: number, insets: Insets, baseDistance: number, fitWidth: number, fitHeight: number, target: V3, yaw: number, sizeCm: number, fovDeg = 35,
): { distance: number; target: V3 } {
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  const freeW = Math.max(0.2, 1 - insets.left - insets.right), freeH = Math.max(0.2, 1 - insets.top - insets.bottom);
  const d = Math.max(baseDistance, fitWidth / (2 * tan * aspect * freeW), fitHeight / (2 * tan * freeH)) * sizeCm;
  const visW = 2 * d * tan * aspect, visH = 2 * d * tan;
  const cx = (insets.left - insets.right) / 2, cy = (insets.top - insets.bottom) / 2;
  const right: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const dx = -cx * visW, dy = -cy * visH;
  // the subject sits cx of the width to the right of the screen centre and cy of the height below it
  return { distance: d, target: [target[0] + right[0] * dx, target[1] - dy, target[2] + right[2] * dx] };
}

export function exteriorGoal(sizeCm: number, aspect: number, yaw = 0.6, pitch = 0.3, insets: Insets = NO_INSETS): CameraGoal {
  const f = frame(Math.max(0.2, aspect), insets, 2.3, 1.05, 1.05, [0, 0, 0], yaw, sizeCm);
  return { yaw, pitch, distance: f.distance, target: f.target, fovDeg: 35 };
}

/** The view of the opened halves for a plane: the viewer sits on the side the cut faces point to. */
export function halvesGoal(plane: CutPlane, sizeCm: number, aspect: number, insets: Insets = NO_INSETS): CameraGoal {
  const h = halvesTransform(plane, 1, RENDERER_NODULE_FRACTION * sizeCm, HALVES_GAP, HALVES_UP);
  const f = h.facing;
  const yaw = Math.atan2(f[0], f[2]);
  const fr = frame(Math.max(0.2, aspect), insets, 2.25, 2.1, 1.1, h.hinge, yaw, sizeCm);
  return {
    yaw,
    pitch: clamp(Math.asin(clamp(f[1], -1, 1)) + 0.12, -1.2, 1.2),
    distance: fr.distance,
    target: fr.target,
    fovDeg: 35,
  };
}

export function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function lerpCamera(a: CameraGoal, b: CameraGoal, t: number): CameraGoal {
  return {
    yaw: a.yaw + shortestAngle(a.yaw, b.yaw) * t,
    pitch: lerp(a.pitch, b.pitch, t),
    distance: lerp(a.distance, b.distance, t),
    target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t)],
    fovDeg: lerp(a.fovDeg, b.fovDeg, t),
  };
}

/** The x-ray plane: through the centre, facing the camera, so the far half shows its section. */
export function xrayPlane(o: Pick<OrbitCamera, 'yaw' | 'pitch'>): CutPlane {
  return { normal: cameraDirection(o), offset: 0 };
}

/**
 * The x-ray plane in the frame of a tilted geode (`tilt` is its model to world rotation): the window still faces the camera
 * in the world, so its normal in the model is the transpose of the tilt applied to the camera direction.
 */
export function xrayPlaneTilted(o: Pick<OrbitCamera, 'yaw' | 'pitch'>, tilt: Mat3): CutPlane {
  return { normal: norm(mulMat(transpose(tilt), cameraDirection(o))), offset: 0 };
}

/** Gram-Schmidt on the rows, so a long drag does not let the tilt matrix drift away from a rotation. */
export function orthonormalize(m: Mat3): Mat3 {
  const r0 = norm([m[0], m[1], m[2]]);
  const r1 = norm(add([m[3], m[4], m[5]], scale(r0, -dot(r0, [m[3], m[4], m[5]]))));
  const r2 = cross(r0, r1);
  return [...r0, ...r1, ...r2];
}

/**
 * Tilt of the geode by a pointer drag of (dx, dy) pixels, composed on the current tilt `tilt` (model to world). Gravity stays
 * world down, so only the two horizontal axes of the camera turn it: a right drag rolls the top toward the right of the
 * screen, a down drag nods the top toward the viewer. Turning about the vertical changes nothing for the water.
 */
export function tiltByDrag(tilt: Mat3, cam: Pick<OrbitCamera, 'yaw'>, dx: number, dy: number, radiansPerPixel = 0.008): Mat3 {
  const fwd: V3 = [-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)]; // horizontal view direction, away from the viewer
  const right: V3 = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
  let r = mulMat3(rotationAbout(fwd, dx * radiansPerPixel), tilt);
  r = mulMat3(rotationAbout(right, dy * radiansPerPixel), r);
  return orthonormalize(r);
}

export { IDENTITY as NO_TILT };

/** Largest offset that keeps the plane inside the nodule (cm), from the preset's nodule radii. */
export function planeReach(noduleRadiiCm: V3): number {
  return 0.8 * Math.min(...noduleRadiiCm);
}
