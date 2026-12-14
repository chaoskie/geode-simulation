import { describe, expect, it } from 'vitest';
import { HL_BORN, HL_CAVITY, HL_ON, highlightActive, highlightUniform, sameHighlight } from '../src/render/highlight';
import { MATERIALS, MatFlag, Material } from '../src/sim/layout';
import { PRESETS as PRESET_MAP } from '../src/sim/presets';
import { presetDurationYears } from '../src/sim/presets/types';
import { stageStarts } from '../src/sim/timeline';
import { describeGeode, type Zone } from '../src/ui/describe';
import { CRYSTAL_MATERIALS, haltHighlight, stageBornRange, stageHighlight, zoneHighlight } from '../src/ui/highlight';

const PRESETS = Object.values(PRESET_MAP);
const has = (mask: number, name: keyof typeof Material) => ((mask >>> Material[name]) & 1) === 1;

describe('zoneHighlight', () => {
  it('maps every zone that is a place to the materials its text measures', () => {
    expect(zoneHighlight('host')!.materials).toBe(1 << Material.Host);
    const rim = zoneHighlight('rim')!.materials;
    expect(['Celadonite', 'Chalcedony', 'OpalCT'].every((n) => has(rim, n as keyof typeof Material))).toBe(true);
    expect(has(rim, 'Host')).toBe(false);
    const bands = zoneHighlight('bands')!.materials;
    expect(has(bands, 'Chalcedony') && has(bands, 'OpalCT') && !has(bands, 'Celadonite')).toBe(true);
    expect(zoneHighlight('fringe')!.materials).toBe(1 << Material.FibrousCalcite);
    expect(zoneHighlight('calcite')!.materials).toBe(1 << Material.Calcite);
    expect(zoneHighlight('celestine')!.materials).toBe(1 << Material.Celestine);
  });
  it('covers every crystal material of the table for the crystals zone, and nothing else', () => {
    const want = MATERIALS.filter((m) => (m.flags & MatFlag.CRYSTAL) !== 0).map((m) => m.id);
    expect(want).toContain(Material.Quartz);
    expect(want).toContain(Material.Celestine);
    for (const m of MATERIALS) expect(has(CRYSTAL_MATERIALS, m.name)).toBe(want.includes(m.id));
    expect(zoneHighlight('crystals')!.materials).toBe(CRYSTAL_MATERIALS);
  });
  it('shows the hollow as the cavity surfaces, and has no highlight for time on a finished geode', () => {
    expect(zoneHighlight('hollow')).toEqual({ materials: 0, cavity: true });
    expect(zoneHighlight('time')).toBeNull();
    expect(zoneHighlight('time', { preset: PRESETS[0], halt: null })).toBeNull();
  });
  it('shows the stage just grown in the time zone of a geode cut while growing (issue 72)', () => {
    const p = PRESETS[0];
    const [lo, hi] = stageBornRange(p, 1);
    const mid = { stage: 1, stageEnd: false, time: (lo + hi) / 2 };
    expect(zoneHighlight('time', { preset: p, halt: mid })).toEqual(haltHighlight(p, mid));
    expect(haltHighlight(p, mid).born).toEqual([lo, (lo + hi) / 2]);
    expect(haltHighlight(p, { stage: 1, stageEnd: true, time: hi }).born).toEqual([lo, hi]);
    expect(haltHighlight(p, mid).materials).toBe(stageHighlight(p, 1).materials);
    // other zones do not depend on the halt
    expect(zoneHighlight('bands', { preset: p, halt: mid })).toEqual(zoneHighlight('bands'));
  });
  it('has an answer for every zone describeGeode can produce', () => {
    const ids: Zone['id'][] = ['host', 'rim', 'bands', 'crystals', 'fringe', 'calcite', 'celestine', 'hollow', 'time'];
    const m = { fillFraction: 0.5, volumesCm3: { Celadonite: 1, Chalcedony: 5, Quartz: 5, Calcite: 2, Celestine: 2, FibrousCalcite: 2 }, crystalsNucleated: 10, crystalsSurviving: 4, meanCrystalLengthCm: 1, maxCrystalLengthCm: 2, rimThicknessCm: 0.5, rimThicknessMaxCm: 1, enhydroWaterFraction: 0, endMode: 'drained', sealed: false, cavityVolumeCm3: 20, totalYears: 1e5, time: 1e5 };
    for (const p of PRESETS) for (const z of describeGeode(m as never, p, 'saw').zones) expect(ids).toContain(z.id);
  });
});

describe('stage born ranges', () => {
  it('tile the timeline of every preset, stage after stage', () => {
    for (const p of PRESETS) {
      const starts = stageStarts(p);
      let end = 0;
      p.stages.forEach((_, i) => {
        const [lo, hi] = stageBornRange(p, i);
        expect(lo).toBe(starts[i]);
        expect(lo).toBe(end);
        expect(hi).toBeGreaterThan(lo);
        end = hi;
      });
      expect(end).toBeCloseTo(presetDurationYears(p), 6);
    }
  });
  it('rejects a stage outside the preset', () => {
    expect(() => stageBornRange(PRESETS[0], -1)).toThrow();
    expect(() => stageBornRange(PRESETS[0], PRESETS[0].stages.length)).toThrow();
  });
  it('highlights everything that grew in the stage, never the host rock', () => {
    const h = stageHighlight(PRESETS[0], 0);
    expect(h.born).toEqual(stageBornRange(PRESETS[0], 0));
    expect(has(h.materials, 'Host')).toBe(false);
    expect(has(h.materials, 'Chalcedony') && has(h.materials, 'Quartz')).toBe(true);
    expect(has(h.materials, 'Fluid') || has(h.materials, 'Gas')).toBe(false);
  });
});

describe('highlight uniform', () => {
  it('is all zero when nothing is highlighted, so the renderer draws exactly as before', () => {
    expect(highlightUniform(null)).toEqual({ mask: 0, lo: 0, hi: 0, flags: 0 });
    expect(highlightUniform({ materials: 0 })).toEqual({ mask: 0, lo: 0, hi: 0, flags: 0 });
    expect(highlightActive({ materials: 0 })).toBe(false);
  });
  it('packs the mask as unsigned bits and sets the flags', () => {
    expect(highlightUniform({ materials: 1 << 31 }).mask).toBe(2147483648);
    expect(highlightUniform({ materials: 6 }).flags).toBe(HL_ON);
    expect(highlightUniform({ materials: 6, born: [10, 20] })).toEqual({ mask: 6, lo: 10, hi: 20, flags: HL_ON | HL_BORN });
    expect(highlightUniform({ materials: 0, cavity: true }).flags).toBe(HL_ON | HL_CAVITY);
  });
  it('compares by what the shader sees', () => {
    expect(sameHighlight(null, { materials: 0 })).toBe(true);
    expect(sameHighlight({ materials: 2 }, { materials: 2 })).toBe(true);
    expect(sameHighlight({ materials: 2 }, { materials: 2, born: [0, 1] })).toBe(false);
  });
});
