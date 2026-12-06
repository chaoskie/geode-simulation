// Star and crack metrics read from the cell grid (S5, issue 37). Pure CPU code on a Uint32Array of cells, so it works on
// the initial cavity and on the final grown geode alike, and tests can run it without a GPU.
//
// What counts as cavity after infill: a cell that is neither Host nor Outside. The original cavity outline is what defines
// the star in a cut; infill (celadonite, agate, quartz, calcite, water, gas) only fills it, and host cells never change
// material, so the non-host, non-outside set is the original cavity at every time step.

import { countLobes } from './cavity';
import { Material } from './layout';

export interface StarMetrics {
  /** Mean number of star lobes over the three orthogonal central cuts (not an integer in general). */
  coreLobes: number;
  /** Lobe count of each cut (normals x, y, z). */
  lobesPerCut: [number, number, number];
  /** Cavity volume over nodule volume. */
  crackFraction: number;
}

const isCavity = (c: number) => {
  const m = c & 0xff;
  return m !== Material.Host && m !== Material.Outside;
};

/** Cavity cells over nodule cells (every cell that is not Outside). 0 when there is no nodule. */
export function crackFraction(cell: Uint32Array): number {
  let cav = 0, nod = 0;
  for (let i = 0; i < cell.length; i++) {
    if ((cell[i] & 0xff) === Material.Outside) continue;
    nod++;
    if (isCavity(cell[i])) cav++;
  }
  return nod ? cav / nod : 0;
}

/**
 * Cavity radius (in cells) per angle in the plane through `centre` with the given axis (0 x, 1 y, 2 z): the largest
 * distance along the ray whose cell is cavity, marching until the ray leaves the nodule or the grid.
 */
export function gridRadiusProfile(cell: Uint32Array, n: number, centre: [number, number, number], axis: 0 | 1 | 2, angles = 360): number[] {
  const a1 = (axis + 1) % 3, a2 = (axis + 2) % 3;
  const out: number[] = [];
  const step = 0.25;
  const p = [0, 0, 0];
  for (let a = 0; a < angles; a++) {
    const th = (2 * Math.PI * a) / angles, c = Math.cos(th), s = Math.sin(th);
    let hit = 0;
    for (let t = step; t < n; t += step) {
      p[axis] = centre[axis];
      p[a1] = centre[a1] + t * c;
      p[a2] = centre[a2] + t * s;
      const x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]);
      if (x < 0 || y < 0 || z < 0 || x >= n || y >= n || z >= n) break;
      const m = cell[x + n * (y + n * z)] & 0xff;
      if (m === Material.Outside) break;
      if (m !== Material.Host) hit = t;
    }
    out.push(hit);
  }
  return out;
}

/**
 * Lobes of one cut. The core radius is the smallest radius of the profile (the central void), so no spec is needed. A
 * profile whose spread is under `minContrast` of its maximum is round (sphere, lens, rough ellipsoid): 0 lobes.
 */
export function gridLobes(profile: number[], minContrast = 0.2): number {
  const mx = Math.max(...profile), mn = Math.min(...profile);
  if (!(mx > 0) || (mx - mn) / mx < minContrast) return 0;
  return countLobes(profile, mn);
}

export function starMetrics(cell: Uint32Array, n: number, centre: [number, number, number]): StarMetrics {
  const lobesPerCut = ([0, 1, 2] as const).map((ax) => gridLobes(gridRadiusProfile(cell, n, centre, ax))) as [number, number, number];
  return { coreLobes: (lobesPerCut[0] + lobesPerCut[1] + lobesPerCut[2]) / 3, lobesPerCut, crackFraction: crackFraction(cell) };
}
