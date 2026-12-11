// Highlight of part of the geode (issue 73): which cells the "What you see" panel points at. Display only, the renderer
// dims the rest and outlines this part; the simulation never sees it.

/** What to highlight. A shaded point is in it when its material is in `materials` (bit m = material id m) and, when `born` is
 * set, its born time (years) lies in the range; or, with `cavity`, when it is a surface seen inside the open cavity. */
export interface Highlight {
  materials: number;
  born?: readonly [number, number];
  cavity?: boolean;
}

export const HL_ON = 1, HL_BORN = 2, HL_CAVITY = 4;

/** True when the highlight can select anything at all. */
export function highlightActive(h: Highlight | null | undefined): h is Highlight {
  return !!h && ((h.materials >>> 0) !== 0 || !!h.cavity);
}

/** The uniform vec4 `hl` of the scene shader: material mask (as u32 bits), born lo, born hi, flags. All zero when off. */
export function highlightUniform(h: Highlight | null | undefined): { mask: number; lo: number; hi: number; flags: number } {
  if (!highlightActive(h)) return { mask: 0, lo: 0, hi: 0, flags: 0 };
  const flags = HL_ON | (h.born ? HL_BORN : 0) | (h.cavity ? HL_CAVITY : 0);
  return { mask: h.materials >>> 0, lo: h.born?.[0] ?? 0, hi: h.born?.[1] ?? 0, flags };
}

export function sameHighlight(a: Highlight | null | undefined, b: Highlight | null | undefined): boolean {
  const ua = highlightUniform(a), ub = highlightUniform(b);
  return ua.mask === ub.mask && ua.lo === ub.lo && ua.hi === ub.hi && ua.flags === ub.flags;
}
