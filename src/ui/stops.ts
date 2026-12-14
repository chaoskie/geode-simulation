// Where a growing geode stops by itself before the end of its timeline (issue 72). Pure, so it is unit tested without a GPU.

import type { Halt, StopAfter } from './model';

/**
 * The step at which growth should halt next, or null when it runs to the end. `endSteps` are the stage end steps
 * (`stageEndSteps` in src/sim/timeline.ts); the end of the last stage is the end of the timeline, which finishes the run
 * rather than halting it, so it is never a stop.
 */
export function nextStop(stopAfter: StopAfter, endSteps: readonly number[], step: number, totalSteps: number): number | null {
  if (stopAfter === null) return null;
  const candidates = stopAfter === 'each' ? endSteps : endSteps.filter((_, i) => i === stopAfter);
  for (const b of candidates) if (b > step && b < totalSteps) return b;
  return null;
}

/** How many of `wanted` steps may run from `step` without passing the next stop. */
export function stepsBeforeStop(wanted: number, step: number, stop: number | null): number {
  return stop === null ? wanted : Math.max(0, Math.min(wanted, stop - step));
}

/** The halt record for a run stopped at `step` (years `time`). */
export function haltAt(endSteps: readonly number[], step: number, time: number, stageAtTime: number): Halt {
  const ended = endSteps.lastIndexOf(step);
  return ended >= 0 ? { stage: ended, stageEnd: true, time } : { stage: stageAtTime, stageEnd: false, time };
}

/**
 * The stop choice for a timeline of `stageCount` stages: a stop after a stage that no longer exists (free grow stages removed, issue 71),
 * or after the last one (that is the end of the timeline), falls back to running to the end.
 */
export function stopAfterFor(stopAfter: StopAfter, stageCount: number): StopAfter {
  return typeof stopAfter === 'number' && stopAfter >= stageCount - 1 ? null : stopAfter;
}
