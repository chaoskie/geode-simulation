// Which part of the cut geode an entry of the "What you see" panel points at (issue 73), and the born-time range of a
// timeline stage (for highlighting a stage, issue 72). Pure, no DOM and no GPU.

import { MATERIALS, MatFlag, Material } from '../sim/layout';
import { stageStarts } from '../sim/timeline';
import type { Preset } from '../sim/presets/types';
import type { Highlight } from '../render/highlight';
import type { Zone } from './describe';
import type { Halt } from './model';

const bits = (...names: (keyof typeof Material)[]) => names.reduce((a, n) => (a | (1 << Material[n])) >>> 0, 0);
const withFlag = (flag: number) => MATERIALS.reduce((a, m) => ((m.flags & flag) !== 0 ? (a | (1 << m.id)) >>> 0 : a), 0);

/** Every crystal material of the table (quartz, calcite, celestine, dolomite, pyrite, ...). */
export const CRYSTAL_MATERIALS = withFlag(MatFlag.CRYSTAL);
/** Every solid material: what a stage can have grown. */
export const SOLID_MATERIALS = withFlag(MatFlag.SOLID);

/**
 * The highlight of a zone of `describeGeode`, or null for a zone that is not a place (time). The material sets follow the
 * shares `describe.ts` measures for the same zone, so the text and the highlight speak of the same cells: the rim is the whole
 * lining (celadonite, opal-CT, chalcedony), the agate bands are the banded silica, the hollow is every surface seen inside the
 * open cavity, which on the section is the outline of the hollow. Time is a place only for a geode cut while growing: then
 * it is the stage that was just grown (`haltHighlight`).
 */
export function zoneHighlight(id: Zone['id'], ctx: { preset?: Preset; halt?: Halt | null } = {}): Highlight | null {
  switch (id) {
    case 'host': return { materials: bits('Host') };
    case 'rim': return { materials: bits('Celadonite', 'OpalCT', 'Chalcedony') };
    case 'bands': return { materials: bits('Chalcedony', 'OpalCT') };
    case 'fringe': return { materials: bits('FibrousCalcite') };
    case 'crystals': return { materials: CRYSTAL_MATERIALS };
    case 'calcite': return { materials: bits('Calcite') };
    case 'celestine': return { materials: bits('Celestine') };
    case 'hollow': return { materials: 0, cavity: true };
    // a geode cut while growing (issue 72): its time zone shows what grew in the stage the run stopped in, up to the halt
    case 'time': return ctx.preset && ctx.halt ? haltHighlight(ctx.preset, ctx.halt) : null;
  }
}

/** Born-time range [start, end] in simulated years of stage `i` of a preset (the stage ends of the timeline). */
export function stageBornRange(preset: Preset, i: number): [number, number] {
  const starts = stageStarts(preset);
  if (i < 0 || i >= starts.length) throw new Error(`stage ${i} out of range (${starts.length} stages)`);
  return [starts[i], starts[i] + preset.stages[i].durationYears];
}

/** Everything solid that grew in stage `i` (cells whose born time lies in the stage). */
export function stageHighlight(preset: Preset, i: number): Highlight {
  return { materials: (SOLID_MATERIALS & ~bits('Host')) >>> 0, born: stageBornRange(preset, i) };
}

/** What grew in the stage a halted run stopped in (or just finished), up to the halt time: the stage that was just grown. */
export function haltHighlight(preset: Preset, halt: Halt): Highlight {
  const h = stageHighlight(preset, halt.stage);
  const [lo, hi] = h.born!;
  return { ...h, born: [lo, Math.max(lo, Math.min(hi, halt.time))] };
}
