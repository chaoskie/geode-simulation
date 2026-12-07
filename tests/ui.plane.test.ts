import { describe, expect, it } from 'vitest';
import { orbitBasis, type OrbitCamera } from '../src/render/camera';
import { dot, halvesTransform, type V3 } from '../src/render/cut';
import {
  cameraDirection, defaultPlaneNormal, exteriorGoal, fitDistance, halvesGoal, lerpCamera, outlinePoints, planeFrom, planeReach,
  projectToPixels, rotateNormal, shortestAngle, xrayPlane, easeInOutCubic, NO_TILT, tiltByDrag, xrayPlaneTilted,
} from '../src/ui/plane';

const cam: OrbitCamera = { yaw: 0.6, pitch: 0.3, distance: 36, target: [0, 0, 0], fovDeg: 35 };

describe('plane choice', () => {
  it('defaults to a plane through the centre that faces the camera', () => {
    const n = defaultPlaneNormal(cam);
    expect(n[1]).toBe(0);
    const d = cameraDirection(cam);
    // horizontal component of the view direction, so the disc is seen face on from a slightly raised camera
    expect(dot(n, [d[0], 0, d[2]])).toBeGreaterThan(0.999 * Math.hypot(d[0], d[2]));
  });
  it('the x-ray plane faces the camera exactly', () => {
    const p = xrayPlane(cam);
    const d = cameraDirection(cam);
    expect(dot(p.normal, d)).toBeCloseTo(1, 9);
    expect(p.offset).toBe(0);
  });
  it('drag right turns the normal toward the screen right, drag up lifts it', () => {
    const b = orbitBasis(cam);
    const n = defaultPlaneNormal(cam);
    const right = rotateNormal(n, b, 40, 0);
    expect(dot(right, b.right)).toBeGreaterThan(dot(n, b.right));
    const up = rotateNormal(n, b, 0, -40);
    expect(dot(up, b.up)).toBeGreaterThan(dot(n, b.up));
    expect(Math.hypot(...up)).toBeCloseTo(1, 9);
  });
  it('clamps the slider to the reach', () => {
    const p = planeFrom([0, 0, 2], 5, 3);
    expect(p.offset).toBe(3);
    expect(p.normal).toEqual([0, 0, 1]);
    expect(planeFrom([1, 0, 0], -0.5, 4).offset).toBe(-2);
    expect(planeReach([7.4, 7.0, 7.2])).toBeCloseTo(5.6, 9);
  });
});

describe('plane outline', () => {
  it('lies in the plane and closes', () => {
    const plane = planeFrom([0.3, 0.8, 0.5], 0.4, 5);
    const pts = outlinePoints(plane, 7);
    for (const p of pts) expect(dot(p, plane.normal)).toBeCloseTo(plane.offset, 9);
    expect(pts[0][0]).toBeCloseTo(pts[pts.length - 1][0], 9);
  });
  it('projects the target to the middle of the canvas and rejects points behind the camera', () => {
    const b = orbitBasis(cam);
    const c = projectToPixels([0, 0, 0], b, 800, 600)!;
    expect(c.x).toBeCloseTo(400, 6);
    expect(c.y).toBeCloseTo(300, 6);
    expect(c.depth).toBeCloseTo(36, 6);
    const behind: V3 = [b.eye[0] - b.fwd[0] * 5, b.eye[1] - b.fwd[1] * 5, b.eye[2] - b.fwd[2] * 5];
    expect(projectToPixels(behind, b, 800, 600)).toBeNull();
  });
  it('a face-on disc projects to a circle: its widest and tallest extents are equal', () => {
    const b = orbitBasis({ ...cam, pitch: 0 });
    const plane = { normal: cameraDirection({ yaw: cam.yaw, pitch: 0 }), offset: 0 };
    const px = outlinePoints(plane, 7).map((p) => projectToPixels(p, b, 900, 900)!);
    const w = Math.max(...px.map((p) => p.x)) - Math.min(...px.map((p) => p.x));
    const hgt = Math.max(...px.map((p) => p.y)) - Math.min(...px.map((p) => p.y));
    expect(w / hgt).toBeCloseTo(1, 2);
  });
});

describe('camera views', () => {
  const plane = { normal: [0.8, 0.1, 0.6] as V3, offset: 0.5 };
  it('the halves camera sits on the side the cut faces point to and looks at the spine', () => {
    const g = halvesGoal(plane, 16, 1.6);
    const h = halvesTransform(plane, 1, 0.42 * 16, 0.12, [0, 0, 1]);
    expect(g.target).toEqual(h.hinge);
    const dir = cameraDirection({ yaw: g.yaw, pitch: g.pitch - 0.12 });
    expect(dot(dir, h.facing)).toBeGreaterThan(0.999);
  });
  it('matches the default view of the hooks for the default plane', () => {
    const g = halvesGoal({ normal: [1, 0, 0], offset: 0 }, 16, 1.6);
    expect(g.yaw).toBeCloseTo(0, 9);
    expect(g.pitch).toBeCloseTo(0.12, 9);
    expect(g.distance).toBeCloseTo(2.25 * 16, 6);
  });
  it('backs off on a phone-shaped canvas so the halves still fit', () => {
    expect(fitDistance(0.46, 2.25, 2.1)).toBeGreaterThan(fitDistance(1.6, 2.25, 2.1) * 2);
    expect(exteriorGoal(16, 0.46).distance).toBeGreaterThan(exteriorGoal(16, 1.6).distance);
  });
  it('frames the subject in the free part of the canvas, away from panels', () => {
    const full = exteriorGoal(16, 1.6, 0, 0);
    const left = exteriorGoal(16, 1.6, 0, 0, { left: 0.3, right: 0, top: 0, bottom: 0 });
    // yaw 0: camera right is +X; panel on the left pushes the subject right, so the camera looks left of it
    expect(left.target[0]).toBeLessThan(full.target[0]);
    expect(left.distance).toBeGreaterThanOrEqual(full.distance);
    const bottom = exteriorGoal(16, 1.6, 0, 0, { left: 0, right: 0, top: 0, bottom: 0.3 });
    expect(bottom.target[1]).toBeLessThan(full.target[1]);
    const halves = halvesGoal({ normal: [1, 0, 0], offset: 0 }, 16, 1.6, { left: 0, right: 0.3, top: 0, bottom: 0 });
    const plain = halvesGoal({ normal: [1, 0, 0], offset: 0 }, 16, 1.6);
    expect(halves.distance).toBeGreaterThan(plain.distance);
    expect(halves.target[0]).toBeGreaterThan(plain.target[0]);
  });
  it('interpolates angles the short way and eases between 0 and 1', () => {
    expect(shortestAngle(3, -3)).toBeCloseTo(2 * Math.PI - 6, 9);
    const a = exteriorGoal(16, 1.6, 3.0), b = { ...a, yaw: -3.0 };
    expect(Math.cos(lerpCamera(a, b, 0.5).yaw)).toBeCloseTo(-1, 6);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 9);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
  });
});

describe('tilting an enhydro', () => {
  const rot = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const orthonormal = (m: number[]) => {
    const rows: V3[] = [[m[0], m[1], m[2]], [m[3], m[4], m[5]], [m[6], m[7], m[8]]];
    rows.forEach((a, i) => rows.forEach((b, j) => expect(dot(a, b)).toBeCloseTo(i === j ? 1 : 0, 9)));
  };
  it('a right drag rolls the top toward the right of the screen, a down drag toward the viewer', () => {
    for (const yaw of [0, 0.7, -2.1]) {
      const b = orbitBasis({ ...cam, yaw, pitch: 0 });
      const right = tiltByDrag(NO_TILT, { yaw }, 30, 0);
      const top = rot(right, [0, 1, 0]); // where the model top points in the world
      expect(dot(top, b.right)).toBeGreaterThan(0.1);
      expect(Math.abs(top[1])).toBeLessThan(1);
      const down = rot(tiltByDrag(NO_TILT, { yaw }, 0, 30), [0, 1, 0]);
      expect(dot(down, cameraDirection({ yaw, pitch: 0 }))).toBeGreaterThan(0.1);
    }
  });
  it('stays a rotation over a long drag and is the identity for no drag', () => {
    let t = NO_TILT;
    for (let i = 0; i < 500; i++) t = tiltByDrag(t, { yaw: 0.4 }, 3, -2);
    orthonormal(t);
    expect(tiltByDrag(NO_TILT, { yaw: 0.4 }, 0, 0).map((v) => Math.round(v * 1e9) / 1e9 + 0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });
  it('the x-ray window in the model frame is the camera facing plane of the world', () => {
    const t = tiltByDrag(tiltByDrag(NO_TILT, cam, 40, 25), cam, -10, 60);
    const p = xrayPlaneTilted(cam, t);
    const world = rot(t, p.normal);
    const want = cameraDirection(cam);
    world.forEach((v, i) => expect(v).toBeCloseTo(want[i], 9));
    xrayPlaneTilted(cam, NO_TILT).normal.forEach((v, i) => expect(v).toBeCloseTo(xrayPlane(cam).normal[i], 12));
  });
});
