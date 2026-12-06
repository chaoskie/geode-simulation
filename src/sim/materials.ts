// WGSL generated from the material table of layout.ts (MATERIALS). The sim header, the distance field and the scene shader
// all include materialWgsl(), so a material class is decided in one place. See docs/sim-model.md, "Material classes".

import { MATERIALS, MAX_MATERIALS, MatFlag } from './layout';

/** Constant name of a material id in WGSL: M_FLUID, M_HOST, M_CELADONITE, M_CHALCEDONY, M_OPALCT, M_QUARTZ, ... */
export const materialConst = (name: string) => `M_${name.toUpperCase()}`;

/**
 * WGSL for the material table: one `M_<NAME>` constant per row, `MAT_N` (rows in use), `MAT_FLAGS` (32 words, unused rows 0) and
 * the class helpers. Every helper takes a material id (the low 8 bits of a cell, `cell & 255u`) and is false for an id outside the table.
 */
export function materialWgsl(): string {
  const words = Array.from({ length: MAX_MATERIALS }, (_, i) => `${MATERIALS[i]?.flags ?? 0}u`);
  const ids = MATERIALS.map((m) => `const ${materialConst(m.name)}: u32 = ${m.id}u;`).join('\n');
  const flags = Object.entries(MatFlag).map(([k, v]) => `const MF_${k}: u32 = ${v}u;`).join('\n');
  // one 32 bit mask per flag (bit m set when material m has the flag): a helper is a shift and a mask, with no table load
  const mask = (bit: number) => MATERIALS.reduce((a, m) => ((m.flags & bit) !== 0 ? (a | (1 << m.id)) >>> 0 : a), 0);
  const masks = Object.entries(MatFlag).map(([k, v]) => `const MASK_${k}: u32 = ${mask(v)}u;`).join('\n');
  const helper = (fn: string, flag: string) => `fn ${fn}(m: u32) -> bool { return m < 32u && ((MASK_${flag} >> m) & 1u) != 0u; }`;
  return `// material table (generated from layout.ts MATERIALS)
${ids}
const MAT_N: u32 = ${MATERIALS.length}u;
${flags}
${masks}
const MAT_FLAGS = array<u32, ${MAX_MATERIALS}>(${words.join(', ')});
fn matFlags(m: u32) -> u32 { return select(0u, MAT_FLAGS[m & 31u], m < MAT_N); }
${helper('isSolid', 'SOLID')}
${helper('isWall', 'WALL')}
${helper('isCrystalMat', 'CRYSTAL')}
${helper('isLayer', 'LAYER')}
${helper('isVoid', 'VOID')}
${helper('isWater', 'WATER')}
${helper('isOutside', 'OUTSIDE')}
${helper('isBanded', 'BANDED')}
`;
}
