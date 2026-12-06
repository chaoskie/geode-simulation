import { describe, expect, it } from 'vitest';
import { halvesTransform, type V3 } from '../src/render/cut';
import {
  DRAIN_K, IDENTITY, bubbleFractionOf, buildCavityCloud, drainStep, drainTime, holdSeconds, levelAfter, openingBand, spillHeight, tiltMatrix,
  upInModel, waterLevelAlong, wholeWaterLevel, worldHeight,
} from '../src/render/water';

const N = 48, SIZE = 12; // cm; one cell is 0.25 cm
const CM = SIZE / N;

/** A grid with an ellipsoidal cavity (semi axes in cm), Fluid below `fluidTopY` (cm) and Gas above it, Host elsewhere. */
function grid(axes: V3, fluidTopY: number): Uint32Array {
  const cells = new Uint32Array(N * N * N).fill(1);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5 - N / 2) * CM, py = (y + 0.5 - N / 2) * CM, pz = (z + 0.5 - N / 2) * CM;
    if ((px / axes[0]) ** 2 + (py / axes[1]) ** 2 + (pz / axes[2]) ** 2 <= 1) cells[x + N * (y + N * z)] = py < fluidTopY ? 0 : 7;
  }
  return cells;
}

describe('cavity cloud', () => {
  const cells = grid([3, 3, 3], 1.5);
  const cloud = buildCavityCloud(cells, N, SIZE, 1e9); // every cell
  it('counts Fluid and Gas cells and their share', () => {
    const fluid = cells.reduce((a, c) => a + ((c & 255) === 0 ? 1 : 0), 0), gas = cells.reduce((a, c) => a + ((c & 255) === 7 ? 1 : 0), 0);
    expect(cloud.fluidCells).toBe(fluid);
    expect(cloud.gasCells).toBe(gas);
    expect(cloud.count).toBe(fluid + gas);
    expect(cloud.waterFraction).toBeCloseTo(fluid / (fluid + gas), 12);
    expect(bubbleFractionOf(cloud)).toBeCloseTo(gas / (fluid + gas), 12);
  });
  it('thins a large cavity to about the point budget', () => {
    const thin = buildCavityCloud(cells, N, SIZE, 500);
    expect(thin.count).toBeLessThan(cloud.count);
    expect(thin.count).toBeGreaterThan(100);
    expect(thin.spacingCm).toBeGreaterThan(CM);
    expect(thin.waterFraction).toBeCloseTo(cloud.waterFraction, 12); // the share is counted on all cells
  });
  it('an explicit bubble fraction wins, and is clamped', () => {
    expect(bubbleFractionOf(cloud, 0.03)).toBe(0.03);
    expect(bubbleFractionOf(cloud, 2)).toBe(1);
  });
  it('has no bubble in a grid without cavity', () => {
    const none = buildCavityCloud(new Uint32Array(N * N * N).fill(1), N, SIZE);
    expect(none.count).toBe(0);
    expect(bubbleFractionOf(none)).toBe(0);
  });
});

describe('water level and tilt', () => {
  const R = 3;
  const sphere = buildCavityCloud(grid([R, R, R], 99), N, SIZE, 1e9);
  // volume fraction of a sphere below height h: 1/2 + 3/4 (h/R) - 1/4 (h/R)^3
  const sphereFrac = (h: number) => 0.5 + 0.75 * (h / R) - 0.25 * (h / R) ** 3;
  it('matches the analytic level of a sphere', () => {
    for (const f of [0.1, 0.5, 0.9, 0.99]) {
      const h = waterLevelAlong(sphere, [0, 1, 0], f);
      expect(Math.abs(sphereFrac(h) - f)).toBeLessThan(0.02);
    }
  });
  it('is above the whole cavity when full and below it when empty', () => {
    expect(waterLevelAlong(sphere, [0, 1, 0], 1)).toBeGreaterThan(R - 0.3);
    expect(waterLevelAlong(sphere, [0, 1, 0], 0)).toBeLessThan(-R + 0.3);
  });
  it('rises with the water volume', () => {
    let last = -Infinity;
    for (let f = 0; f <= 1.0001; f += 0.1) { const h = waterLevelAlong(sphere, [0, 1, 0], f); expect(h).toBeGreaterThanOrEqual(last); last = h; }
  });
  it('does not depend on the tilt for a sphere', () => {
    const up = wholeWaterLevel(sphere, IDENTITY, 0.05);
    for (const [ax, az] of [[0.4, 0], [0, 1.1], [2, -0.7]]) expect(Math.abs(wholeWaterLevel(sphere, tiltMatrix(ax, az), 0.05) - up)).toBeLessThan(0.15);
  });
  const stone = buildCavityCloud(grid([4, 2, 2], 99), N, SIZE, 1e9); // long along x
  it('puts the surface where the volume says for a tilted ellipsoid, and the bubble at the top', () => {
    const flat = wholeWaterLevel(stone, IDENTITY, 0.1);
    const stood = wholeWaterLevel(stone, tiltMatrix(0, Math.PI / 2), 0.1); // stands on its end: the long axis is vertical
    expect(flat).toBeGreaterThan(1); // a 10 % bubble of a flat 2 cm half height: the surface is close to the top
    expect(stood).toBeGreaterThan(1.8 * flat); // and much higher when standing on end
    // the bubble (cells above the level) sits at the world top: its mean height is above the mean of the water
    for (const t of [tiltMatrix(0.5, 0.9), tiltMatrix(1.4, -2)]) {
      const level = wholeWaterLevel(stone, t, 0.1);
      let air = 0, water = 0, nAir = 0, nWater = 0;
      for (let i = 0; i < stone.count; i++) {
        const y = worldHeight(t, [stone.pts[i * 3], stone.pts[i * 3 + 1], stone.pts[i * 3 + 2]]);
        if (y > level) { air += y; nAir++; } else { water += y; nWater++; }
      }
      expect(Math.abs(nAir / stone.count - 0.1)).toBeLessThan(0.02);
      expect(air / nAir).toBeGreaterThan(water / nWater);
    }
  });
  it('world up in the model frame follows the tilt', () => {
    expect(upInModel(IDENTITY)).toEqual([0, 1, 0]);
    const u = upInModel(tiltMatrix(0, Math.PI / 2));
    expect(u[0]).toBeCloseTo(1, 9); expect(u[1]).toBeCloseTo(0, 9);
    for (const [ax, az] of [[0.3, 0.8], [-1, 2]]) expect(Math.hypot(...upInModel(tiltMatrix(ax, az)))).toBeCloseTo(1, 9);
  });
});

describe('what a cut half keeps', () => {
  const R = 3;
  const cloud = buildCavityCloud(grid([R, R, R], 99), N, SIZE, 1e9);
  const level = wholeWaterLevel(cloud, IDENTITY, 0.012);
  const spill = (normal: V3, side: 'A' | 'B', open: number) => {
    const h = halvesTransform({ normal, offset: 0 }, open, 0.42 * SIZE, 0.12, [0, 0, 1]);
    return spillHeight(openingBand(cloud, normal, 0, side), side === 'A' ? h.rotA : h.rotB, h.hinge);
  };
  it('a bowl lying cut face up holds its water up to the rim, the cap above it holds none', () => {
    // plane y = 0, A is the half above it, B the bowl below it
    const bowl = spill([0, 1, 0], 'B', 0), cap = spill([0, 1, 0], 'A', 0);
    expect(level).toBeGreaterThan(R * 0.8); // nearly full
    expect(Math.min(level, bowl)).toBeLessThan(0.05);
    expect(Math.min(level, bowl)).toBeGreaterThan(-0.4); // up to the rim at y = 0
    expect(cap).toBeGreaterThan(-0.05); // opening faces down: nothing below its lowest cell
  });
  it('a half on its edge keeps nothing but the dregs below the opening', () => {
    // plane x = 0: the opening reaches down to the bottom of the cavity
    for (const side of ['A', 'B'] as const) expect(spill([1, 0, 0], side, 0)).toBeLessThan(-R + 0.4);
  });
  it('a bowl tipped over by the book opening loses what it held', () => {
    expect(spill([0, 1, 0], 'B', 1)).toBeLessThan(spill([0, 1, 0], 'B', 0) - R * 0.5);
  });
  it('a plane that misses the cavity opens nothing', () => {
    const band = openingBand(cloud, [0, 1, 0], 5, 'A');
    expect(band.length).toBe(0);
    expect(spillHeight(band, IDENTITY, [0, 0, 0])).toBe(Infinity);
  });
  it('the band is thin and on the right side', () => {
    const a = openingBand(cloud, [0, 1, 0], 0, 'A'), b = openingBand(cloud, [0, 1, 0], 0, 'B');
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    for (let i = 1; i < a.length; i += 3) { expect(a[i]).toBeGreaterThanOrEqual(0); expect(a[i]).toBeLessThanOrEqual(cloud.spacingCm + 1e-6); }
    for (let i = 1; i < b.length; i += 3) { expect(b[i]).toBeLessThan(0); expect(b[i]).toBeGreaterThanOrEqual(-cloud.spacingCm - 1e-6); }
  });
  it('the tilt of the whole is part of the pose', () => {
    // a vertical plane x = 0 through a geode rolled by 90 degrees about z is a horizontal plane in the world
    const band = openingBand(cloud, [1, 0, 0], 0, 'B');
    const upright = spillHeight(band, IDENTITY, [0, 0, 0]);
    const rolled = spillHeight(band, IDENTITY, [0, 0, 0], tiltMatrix(0, Math.PI / 2));
    expect(upright).toBeLessThan(-R + 0.4);
    expect(Math.abs(rolled)).toBeLessThan(0.4);
  });
});

describe('draining', () => {
  it('never rises, never passes the target and stays put without time', () => {
    expect(drainStep(1, 2, 1)).toBe(1);
    expect(drainStep(3, 1, 0)).toBe(3);
    let l = 4;
    for (let i = 0; i < 400; i++) { const n = drainStep(l, 1, 0.05); expect(n).toBeLessThanOrEqual(l); expect(n).toBeGreaterThanOrEqual(1); l = n; }
    expect(l).toBe(1);
  });
  it('takes seconds, not an instant: a 3 cm head drains in 2.5 s and a deeper one takes longer', () => {
    expect(drainTime(3)).toBeCloseTo(2.5, 6);
    expect(drainTime(6)).toBeGreaterThan(drainTime(3));
    expect(drainTime(6)).toBeLessThan(6);
    // just before the end there is still water, at the end there is none
    expect(drainStep(4, 1, drainTime(3) * 0.9)).toBeGreaterThan(1);
    expect(drainStep(4, 1, drainTime(3) + 1e-6)).toBe(1);
  });
  it('is fast when the head is large and slows down near the end (Torricelli)', () => {
    const a = 6 - drainStep(6, 0, 0.1), b = drainStep(6, 0, 3) - drainStep(6, 0, 3.1);
    expect(a).toBeGreaterThan(b * 1.5);
    // sqrt(head) falls linearly in time
    const s = (t: number) => Math.sqrt(drainStep(6, 0, t));
    expect(s(0.5) - s(1)).toBeCloseTo(s(1) - s(1.5), 9);
    expect(s(0) - s(1)).toBeCloseTo(DRAIN_K / 2, 9);
  });
  it('splitting a step does not change the result', () => {
    expect(drainStep(drainStep(5, 1, 0.7), 1, 0.9)).toBeCloseTo(drainStep(5, 1, 1.6), 9);
  });
  it('a saw keeps the water line for a moment, a crack does not wait as long', () => {
    expect(holdSeconds('saw')).toBeGreaterThan(holdSeconds('crack'));
    expect(levelAfter(2, 0, holdSeconds('saw') * 0.99, holdSeconds('saw'))).toBe(2);
    expect(levelAfter(2, 0, holdSeconds('saw') + 0.5, holdSeconds('saw'))).toBeLessThan(2);
    expect(levelAfter(2, 0, holdSeconds('saw') + 20, holdSeconds('saw'))).toBe(0);
  });
});
