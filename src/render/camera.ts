// Orbit camera and its mouse / touch controller. Lengths in cm from the grid centre, +Y up.
import { add, cross, norm, scale, sub, type V3 } from './cut';

export interface OrbitCamera {
  yaw: number; // radians, 0 looks down -Z from +Z
  pitch: number; // radians, positive looks down from above
  distance: number;
  target: V3;
  fovDeg: number;
}
export interface ViewCamera { eye: V3; target: V3; up?: V3; fovDeg?: number }

export interface CameraBasis { eye: V3; right: V3; up: V3; fwd: V3; tanHalfFov: number }

export const defaultOrbit = (): OrbitCamera => ({ yaw: 0.5, pitch: 0.25, distance: 22, target: [0, 0, 0], fovDeg: 35 });

export function orbitBasis(o: OrbitCamera): CameraBasis {
  const cp = Math.cos(o.pitch);
  const dir: V3 = [cp * Math.sin(o.yaw), Math.sin(o.pitch), cp * Math.cos(o.yaw)];
  return viewBasis({ eye: add(o.target, scale(dir, o.distance)), target: o.target, fovDeg: o.fovDeg });
}

export function viewBasis(v: ViewCamera): CameraBasis {
  const fwd = norm(sub(v.target, v.eye));
  const upRef = v.up ?? [0, 1, 0];
  let right = cross(fwd, upRef);
  if (Math.hypot(...right) < 1e-4) right = cross(fwd, [0, 0, 1]);
  right = norm(right);
  const up = cross(right, fwd);
  return { eye: v.eye, right, up, fwd, tanHalfFov: Math.tan((((v.fovDeg ?? 35) * Math.PI) / 180) / 2) };
}

/** Orbit parameters that reproduce a look-at camera (up is taken as +Y). */
export function orbitFromView(v: ViewCamera): OrbitCamera {
  const d = sub(v.eye, v.target);
  const distance = Math.hypot(...d) || 1;
  return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(Math.max(-1, Math.min(1, d[1] / distance))), distance, target: v.target, fovDeg: v.fovDeg ?? 35 };
}

const PITCH_LIMIT = 1.5;

/** Drag to orbit, shift/right/middle-drag or two-finger drag to pan, wheel or pinch to zoom. */
export class OrbitController {
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private dispose: (() => void)[] = [];
  constructor(private canvas: HTMLCanvasElement, private get: () => OrbitCamera, private set: (o: OrbitCamera) => void, private onChange: () => void = () => {}) {
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, opt?: AddEventListenerOptions) => {
      canvas.addEventListener(t, f as EventListener, opt);
      this.dispose.push(() => canvas.removeEventListener(t, f as EventListener));
    };
    on('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.pinch = this.pinchDistance();
    });
    on('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (this.pointers.size === 1) {
        if (e.shiftKey || e.buttons & 6) this.pan(dx, dy); else this.orbit(dx, dy);
      } else if (this.pointers.size >= 2) {
        const d = this.pinchDistance();
        if (this.pinch > 0 && d > 0) this.zoom(this.pinch / d);
        this.pinch = d;
        this.pan(dx / this.pointers.size, dy / this.pointers.size);
      }
    });
    const up = (e: PointerEvent) => { this.pointers.delete(e.pointerId); this.pinch = this.pinchDistance(); };
    on('pointerup', up);
    on('pointercancel', up);
    on('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    on('contextmenu', (e) => e.preventDefault());
  }
  private pinchDistance() {
    const pts = [...this.pointers.values()];
    return pts.length >= 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0;
  }
  private orbit(dx: number, dy: number) {
    const o = this.get();
    o.yaw -= dx * 0.008;
    o.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, o.pitch + dy * 0.008));
    this.set(o); this.onChange();
  }
  private pan(dx: number, dy: number) {
    const o = this.get();
    const b = orbitBasis(o);
    const k = (2 * o.distance * b.tanHalfFov) / Math.max(1, this.canvas.clientHeight);
    o.target = add(o.target, add(scale(b.right, -dx * k), scale(b.up, dy * k)));
    this.set(o); this.onChange();
  }
  private zoom(f: number) {
    const o = this.get();
    o.distance = Math.max(2.5, Math.min(80, o.distance * f));
    this.set(o); this.onChange();
  }
  destroy() { this.dispose.forEach((d) => d()); }
}
