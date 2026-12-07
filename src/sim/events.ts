// Cavity events (issue 55, docs/sim-model.md "Cavity events"): the CPU side. From the preset and the generated cavity this plans which
// cells each event opens (a bit per event in a per-cell mask) and at which step, and gives the starting grid (a cavity opened by an
// event starts as host rock). Pure: a function of the preset, the grid and the seed only.

import { fbm, makeCrackField, type CavityGrid } from './cavity';
import { Material, cellIndex, isOutsideMat, packCell } from './layout';
import type { Preset } from './presets/types';
import { stageStarts } from './timeline';
import { presetDurationYears } from './presets/types';

export interface PlannedEvent {
  /** Stage index and name, for logs. */
  stage: number;
  stageName: string;
  /** Simulated year of the event (stage start + atFrac * duration). */
  timeYears: number;
  /** Step at whose start the event is applied: the first step with step * dt >= timeYears. */
  step: number;
  /** Bit of this event in the mask. */
  bit: number;
  cutsDeposits: boolean;
  /** Cells whose bit is set. */
  cells: number;
}

export interface EventPlan {
  events: PlannedEvent[];
  /** u32 per cell: bit k set when event k opens the cell. Empty (length 0) when the preset has no events. */
  mask: Uint32Array;
  /** Starting cell array (the generated cavity, with a deferred cavity turned into host). */
  cell: Uint32Array;
  /** Cavity cells that are fluid at t = 0. */
  initialFluid: number;
  /** Cells that are fluid at t = 0 or opened by some event (each counted once): the cavity of the run, the denominator of fillFraction. */
  cavityCells: number;
  /** Event cells with a face neighbour that is Outside or off the grid: the event would open the cavity to the air. Must be 0. */
  breaches: number;
  /** Why the run cannot use this plan (an event at or after the last step never fires; a breach); empty when it is sound. */
  problems: string[];
}

/** Seed of the crack field of event k (event that opens its own crack network); the deferred cavity keeps the cavity's own seed. */
const eventSeed = (seed: number, k: number) => (seed ^ Math.imul(k + 1, 0x632be5ab)) | 0;

export function planEvents(preset: Preset, cavity: CavityGrid, seed: number, yearsPerStep: number): EventPlan {
  const { n } = cavity.grid;
  const total = n * n * n;
  const cell = cavity.cell.slice();
  const starts = stageStarts(preset);
  const ruptures = preset.stages.map((s, i) => ({ s, i })).filter((x) => x.s.rupture);
  const events: PlannedEvent[] = [];
  const mask = ruptures.length ? new Uint32Array(total) : new Uint32Array(0);
  const box = preset.cavity.boxCm;
  const cc = preset.cavity.cavity.centreCm ?? [0, 0, 0];
  const cavityK = ruptures.findIndex((x) => x.s.rupture!.open === 'cavity');
  // the deferred cavity is planned first: its cells turn into host before any crack network of its own is drawn (validation keeps the
  // cavity event first in time, so a later crack may cross the opened cavity and cut its lining)
  const order = cavityK >= 0 ? [cavityK, ...ruptures.map((_, k) => k).filter((k) => k !== cavityK)] : ruptures.map((_, k) => k);
  const planned: PlannedEvent[] = [];
  order.forEach((k) => {
    const { s, i } = ruptures[k];
    const r = s.rupture!;
    const bit = (1 << k) >>> 0;
    const timeYears = starts[i] + (r.atFrac ?? 0) * s.durationYears;
    let count = 0;
    if (r.open === 'cavity') {
      for (let c = 0; c < total; c++) {
        if ((cell[c] & 0xff) !== Material.Fluid) continue;
        cell[c] = packCell(Material.Host);
        mask[c] |= bit;
        count++;
      }
    } else {
      const o = r.open;
      const field = makeCrackField(o.crack, o.scaleCm, eventSeed(seed, k));
      const amp = o.noiseAmp ?? 0, freq = (o.noiseFreq ?? 0) / (2 * o.scaleCm), ns = eventSeed(seed, k) ^ 0x3c3c3c3c;
      for (let z = 0; z < n; z++)
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const c = cellIndex(cavity.grid, x, y, z);
            if (isOutsideMat(cell[c] & 0xff)) continue;
            const px = ((x + 0.5) / n - 0.5) * box, py = ((y + 0.5) / n - 0.5) * box, pz = ((z + 0.5) / n - 0.5) * box;
            const nz = amp > 0 ? amp * fbm(px * freq, py * freq, pz * freq, ns) : 0;
            if (!field.inside(px - cc[0], py - cc[1], pz - cc[2], nz)) continue;
            mask[c] |= bit;
            count++;
          }
    }
    planned[k] = { stage: i, stageName: s.name, timeYears, step: Math.ceil(timeYears / yearsPerStep - 1e-9), bit, cutsDeposits: r.cutsDeposits === true, cells: count };
  });
  events.push(...planned);
  let initialFluid = 0, cavityCells = 0, breaches = 0;
  for (let c = 0; c < total; c++) {
    const fl = (cell[c] & 0xff) === Material.Fluid;
    if (fl) initialFluid++;
    if (fl || (mask.length && mask[c])) cavityCells++;
  }
  if (mask.length)
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          if (!mask[cellIndex(cavity.grid, x, y, z)]) continue;
          for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const xx = x + dx, yy = y + dy, zz = z + dz;
            if (xx < 0 || yy < 0 || zz < 0 || xx >= n || yy >= n || zz >= n || isOutsideMat(cell[cellIndex(cavity.grid, xx, yy, zz)] & 0xff)) { breaches++; break; }
          }
        }
  const totalSteps = Math.ceil(presetDurationYears(preset) / yearsPerStep);
  const problems: string[] = [];
  for (const e of events) if (e.step >= totalSteps) problems.push(`the rupture of stage ${e.stageName} falls at step ${e.step}, at or after the last step (${totalSteps}), so it never fires`);
  if (breaches) problems.push(`${breaches} cells of its cavity events touch the outside (a crack must stay inside the nodule)`);
  return { events, mask, cell, initialFluid, cavityCells, breaches, problems };
}
