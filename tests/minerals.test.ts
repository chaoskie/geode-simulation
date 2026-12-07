import { describe, expect, it } from 'vitest';
import { cellsPerStep } from '../src/sim/calibration';
import { amorphousSilicaSolubilityPpm, arrheniusFactor, quartzSolubilityAtPressurePpm } from '../src/sim/chemistry';
import { SHAPES, SHAPE_MINERALS, crystalShapeWgsl, validateShapes } from '../src/sim/crystalShape';
import { Material } from '../src/sim/layout';
import {
  MINERALS, MINERAL_SLOTS, MIN_NONE, SLOT_BYTES, SLOT_FIELDS, mineralIndex, mineralSlots, mineralWgsl, packSlots, slotStructWgsl, stageMinerals,
  validateMinerals, validateStageMinerals,
} from '../src/sim/minerals';
import { defaultParams, resolveParams } from '../src/sim/params';
import { flat } from '../src/sim/presets/types';
import { HIDDEN_PRESETS, PRESETS, presetDurationYears, type Stage } from '../src/sim/presets';
import { compositionAt } from '../src/sim/timeline';
import { MINERAL_BLOCK_OFFSET, UNIFORM_BYTES, UNIFORM_SLOT } from '../src/sim/simulation';
import nucleateWgsl from '../src/sim/gpu/nucleate.wgsl?raw';
import growthWgsl from '../src/sim/gpu/growth.wgsl?raw';
import { OCTAHEDRON, TESTITE, TEST_MINERALS, TEST_SHAPES, testitePreset } from './testMineral';

const ALL = { ...PRESETS, ...HIDDEN_PRESETS };
const f32 = Math.fround;

describe('mineral table', () => {
  it('is sound: unique ids, known materials, sources, solubility for silica minerals, habits for crystals', () => {
    expect(validateMinerals(MINERALS)).toEqual([]);
  });
  it('keeps the indices the kernels and the renderer name: quartz 0, calcite 1', () => {
    expect(mineralIndex('quartz')).toBe(0);
    expect(mineralIndex('calcite')).toBe(1);
  });
  it('is linked to the shape table: every shape names a crystal mineral of the table and every crystal mineral has a shape', () => {
    expect(SHAPE_MINERALS).toEqual(['quartz', 'calcite', 'celestine', 'pyrite', 'dolomite']);
    expect(() => validateShapes(SHAPES)).not.toThrow();
    for (const m of MINERALS.filter((x) => x.growth === 'crystal')) {
      expect(SHAPES.some((s) => s.mineral === m.id), m.id).toBe(true);
      for (const h of m.habits) expect(SHAPES[h].mineral, `${m.id} habit ${h}`).toBe(m.id);
    }
    expect(() => validateShapes([{ ...SHAPES[0], mineral: 'chalcedony' }, ...SHAPES.slice(1)])).toThrow(/not a crystal mineral/);
  });
  it('the layer rows are the silica layers and the carbonate fringe, with the materials they deposit', () => {
    const layers = Object.fromEntries(MINERALS.filter((m) => m.growth === 'layer').map((m) => [m.id, m.material]));
    expect(layers).toEqual({ 'calcite-fringe': 'FibrousCalcite', chalcedony: 'Chalcedony', celadonite: 'Celadonite', 'opal-ct': 'OpalCT' });
  });
  it('rows have a source; crystal rows have optics with a source and layer rows have none (issue 47)', () => {
    for (const m of MINERALS) {
      expect(m.src.length, m.id).toBeGreaterThan(0);
      if (m.growth === 'crystal') { expect(m.optics, m.id).not.toBeNull(); expect(m.optics!.src.length, m.id).toBeGreaterThan(0); } else expect(m.optics, m.id).toBeNull();
    }
  });
  it('quartz is the amethyst model and calcite the calcite model, with the old look defaults', () => {
    const q = MINERALS.find((m) => m.id === 'quartz')!.optics!;
    const c = MINERALS.find((m) => m.id === 'calcite')!.optics!;
    expect(q.model).toBe('amethyst');
    expect(q.ior).toBe(1.546);
    expect(q.bleachC).toBe(0.33);
    expect(c.model).toBe('calcite');
    expect(c.ior).toBeCloseTo((2 * 1.658 + 1.486) / 3, 1);
    expect(c.iorE).toBe(1.486);
  });
});

describe('mineral block', () => {
  it('fits the uniform slot, starts on a 16 byte boundary, and the slot struct is generated from the field list', () => {
    expect(MINERAL_BLOCK_OFFSET % 16).toBe(0);
    expect(UNIFORM_BYTES).toBe(MINERAL_BLOCK_OFFSET + MINERAL_SLOTS * SLOT_BYTES);
    expect(UNIFORM_BYTES).toBeLessThanOrEqual(UNIFORM_SLOT);
    expect(UNIFORM_SLOT % 256).toBe(0);
    expect(SLOT_BYTES % 16).toBe(0);
    const w = slotStructWgsl();
    for (const [name, type] of SLOT_FIELDS) expect(w).toContain(`  ${name}: ${type},`);
    expect(w).toContain(`const MN_SLOTS: u32 = ${MINERAL_SLOTS}u;`);
  });
  it('packs empty slots as MIN_NONE', () => {
    const dv = new DataView(new ArrayBuffer(MINERAL_SLOTS * SLOT_BYTES));
    packSlots(dv, 0, []);
    for (let s = 0; s < MINERAL_SLOTS; s++) expect(dv.getUint32(s * SLOT_BYTES, true)).toBe(MIN_NONE);
  });

  // The old uniform fields, computed the way packUniform did before the table (ceqQ, ceqA, velL, velQ, velC, velCal, nucleation
  // coefficients, cones, spacing, habit). Every stage of every preset, at the start, middle and end of the stage, must give the same
  // float32 values in the slots: the GPU run is then bit-identical, which tests/../scripts/sim-check.mjs confirms with the hashes.
  it('reproduces the legacy uniform values of every stage of every preset exactly', () => {
    let checked = 0;
    for (const preset of Object.values(ALL)) {
      const p = resolveParams(preset.params);
      const dt = p.yearsPerStep;
      const cellCm = preset.cavity.boxCm / p.gridN;
      let start = 0;
      preset.stages.forEach((stage, si) => {
        for (const f of [0.01, 0.5, 0.99]) {
          const t = start + stage.durationYears * f;
          const comp = compositionAt(preset, p, t);
          expect(comp.stage).toBe(si);
          const slots = mineralSlots({ table: MINERALS, stage, comp, params: p, cellCm, dt });
          const by = (id: string) => slots.find((s) => s.mineral === mineralIndex(id));
          const velL = cellsPerStep(p, comp.tempC, cellCm);
          const velC = (p.calciteRateScale * arrheniusFactor(comp.tempC, p.calciteEaKJ) * (dt / 1000)) / cellCm;
          const has = (ph: string) => stage.phases.includes(ph as never);
          const eq = (a: number | undefined, b: number) => expect(f32(a ?? NaN), `${preset.id}/${stage.name}`).toBe(f32(b));

          const q = by('quartz');
          expect(!!q).toBe(has('quartz'));
          if (q) {
            eq(q.ceq, quartzSolubilityAtPressurePpm(comp.tempC, comp.pressureBar));
            eq(q.vel, velL * p.quartzRateFactor);
            eq(q.nucP, p.nucleationDensity); eq(q.nucS, p.secondaryNucleation); eq(q.sqzS, p.secondarySqz); eq(q.nucL, p.lateNucleation);
            eq(q.coneP, Math.cos((p.cAxisConeDeg * Math.PI) / 180)); eq(q.coneS, Math.cos((p.secondaryConeDeg * Math.PI) / 180));
            eq(q.disp, p.growthDispersion);
            expect(q.form).toBe(0);
            expect(q.spacing).toBe(0);
          }
          const c = by('calcite');
          expect(!!c).toBe(has('calcite'));
          if (c) {
            const wall = stage.calciteSubstrate === 'wall';
            eq(c.drive, comp.calcite);
            eq(c.vel, wall ? velC : velL * p.quartzRateFactor);
            eq(c.nucP, p.calciteNucleation);
            eq(c.coneP, Math.cos((p.secondaryConeDeg * Math.PI) / 180));
            expect(c.spacing).toBe(Math.max(0, Math.round(p.calciteSpacingCm / cellCm)));
            expect(c.form).toBe(1 + comp.calciteHabit);
            expect(c.disp).toBe(0);
            // substrate: quartz crystals, and every wall material when the stage says 'wall'
            expect((c.subP & (1 << Material.Quartz)) !== 0).toBe(true);
            expect((c.subP & (1 << Material.Host)) !== 0).toBe(wall);
            expect((c.subP & (1 << Material.FibrousCalcite)) !== 0).toBe(wall);
          }
          const fr = by('calcite-fringe');
          expect(!!fr).toBe(has('calciteFringe'));
          if (fr) { eq(fr.vel, velC); eq(fr.drive, comp.calcite); }

          const layer = slots.filter((s) => MINERALS[s.mineral].growth === 'layer' && MINERALS[s.mineral].solute === 'silica-amorphous');
          const wantLayer = has('celadonite') || has('chalcedony') || has('opal');
          expect(layer.length, `${preset.id}/${stage.name}`).toBe(wantLayer ? 1 : 0);
          if (layer[0]) {
            eq(layer[0].ceq, amorphousSilicaSolubilityPpm(comp.tempC));
            eq(layer[0].vel, velL);
            eq(layer[0].bandHi, has('opal') ? p.opalThreshold : 0);   // without opal-CT the high material is the low one, so the threshold does not matter
            // the kernel's old chain: opal above the threshold if the phase is on, else chalcedony, else celadonite, else opal
            const lo = has('chalcedony') ? Material.Chalcedony : has('celadonite') ? Material.Celadonite : Material.OpalCT;
            const hi = has('opal') ? Material.OpalCT : lo;
            expect(layer[0].form).toBe(lo | (hi << 8));
          }
          // slots come in table order and there are at most MINERAL_SLOTS
          expect(slots.length).toBeLessThanOrEqual(MINERAL_SLOTS);
          expect(slots.map((s) => s.mineral)).toEqual([...slots.map((s) => s.mineral)].sort((a, b) => a - b));
          checked++;
        }
        start += stage.durationYears;
      });
      expect(start).toBe(presetDurationYears(preset));
    }
    expect(checked).toBeGreaterThan(40);
  });
});

describe('stage minerals', () => {
  const base = PRESETS['quartz-geode'].stages[0];
  it('phases imply minerals, a stage entry adds to them and overrides them by id', () => {
    expect(stageMinerals({ ...base, phases: ['chalcedony', 'quartz'] }).map((m) => m.id)).toEqual(['chalcedony', 'quartz']);
    const s: Stage = { ...base, phases: ['calcite'], calciteHabit: 'scalenohedron', minerals: [{ id: 'calcite', wall: true }, { id: 'testite' }] };
    expect(stageMinerals(s)).toEqual([{ id: 'calcite', habit: 1, wall: true }, { id: 'testite' }]);
  });
  it('validation names unknown minerals, bad habits and stages with too many minerals', () => {
    expect(validateStageMinerals(Object.values(ALL).flatMap((p) => p.stages))).toEqual([]);
    expect(validateStageMinerals([{ ...base, minerals: [{ id: 'nope' }] }])).toEqual([expect.stringMatching(/unknown mineral "nope"/)]);
    expect(validateStageMinerals([{ ...base, minerals: [{ id: 'calcite', habit: 5 }] }])).toEqual([expect.stringMatching(/habit 5/)]);
    const many: Stage = { ...base, phases: ['chalcedony', 'quartz', 'calcite', 'calciteFringe'], minerals: [{ id: 'testite', drive: base.calcite }] };
    expect(validateStageMinerals([many], TEST_MINERALS)).toEqual([expect.stringMatching(/more than 4/)]);
    // all four of the built-in kinds at once (silica layers share one slot) still fit
    expect(validateStageMinerals([{ ...many, minerals: [] }], MINERALS)).toEqual([]);
  });
});

describe('a mineral needs a row and a shape, not kernel code', () => {
  it('the test table and shape table are sound', () => {
    expect(validateMinerals(TEST_MINERALS)).toEqual([]);
    expect(() => validateShapes(TEST_SHAPES, TEST_MINERALS)).not.toThrow();
    expect(validateStageMinerals(testitePreset.stages, TEST_MINERALS)).toEqual([]);
  });
  it('the slot of the test mineral comes from its row: drive from the stage entry, rate, density, bare wall substrate and its shape', () => {
    const p = resolveParams(testitePreset.params);
    const stage = testitePreset.stages[0];
    const comp = compositionAt(testitePreset, p, 1000);
    expect(comp.drives.testite).toBe(1);
    const cellCm = testitePreset.cavity.boxCm / 96;
    const [s] = mineralSlots({ table: TEST_MINERALS, stage, comp, params: p, cellCm, dt: p.yearsPerStep });
    expect(s.mineral).toBe(mineralIndex('testite', TEST_MINERALS));
    expect(s.drive).toBe(1);
    expect(s.form).toBe(OCTAHEDRON.id);
    expect(f32(s.nucP)).toBe(f32(p.calciteNucleation));
    expect(f32(s.vel)).toBe(f32((p.calciteRateScale * arrheniusFactor(comp.tempC, p.calciteEaKJ) * (p.yearsPerStep / 1000)) / cellCm));
    expect(s.spacing).toBe(Math.round(0.4 / cellCm));
    expect((s.subP & (1 << Material.Host)) !== 0).toBe(true);
    expect(TESTITE.nucleation?.primary?.bare).toBe(true);
  });
  it('the generated WGSL gains rows, not functions', () => {
    const fns = (s: string) => (s.match(/^fn \w+/gm) ?? []).join(',');
    expect(fns(mineralWgsl(TEST_MINERALS))).toBe(fns(mineralWgsl()));
    expect(fns(crystalShapeWgsl(TEST_SHAPES, TEST_MINERALS))).toBe(fns(crystalShapeWgsl()));
    expect(mineralWgsl(TEST_MINERALS)).toContain(`const MINERAL_N: u32 = ${MINERALS.length + 1}u;`);
    expect(crystalShapeWgsl(TEST_SHAPES, TEST_MINERALS)).toContain(`const MIN_TESTITE: u32 = ${MINERALS.length}u;`);
    expect(crystalShapeWgsl(TEST_SHAPES, TEST_MINERALS)).toContain('const SHAPE_MATERIAL = array<u32, 8>(M_QUARTZ, M_CALCITE, M_CALCITE, M_CELESTINE, M_PYRITE, M_PYRITE, M_DOLOMITE, M_CALCITE);');
  });
  it('the defaults of the parameters it uses are inside their ranges (the test preset resolves)', () => {
    expect(() => resolveParams(testitePreset.params)).not.toThrow();
    expect(defaultParams().gridN).toBe(128);
  });
});

describe('review checks on the tables', () => {
  const calciteDef = MINERALS.find((m) => m.id === 'calcite')!;
  const celestineDef = MINERALS.find((m) => m.id === 'celestine')!;
  const stage = (minerals: Stage['minerals']): Stage => ({ ...PRESETS.celestine.stages[0], phases: [], minerals });

  it('a track mineral entry without a drive track is a validation error; with one, or for the calcite track, it passes', () => {
    expect(validateStageMinerals([stage([{ id: 'celestine' }])]).join('|')).toMatch(/celestine.*needs a drive track/);
    expect(validateStageMinerals([stage([{ id: 'celestine', drive: flat(0.1, 'test') }])])).toEqual([]);
    expect(validateStageMinerals([stage([{ id: 'calcite' }])])).toEqual([]);
    expect(validateStageMinerals([stage([{ id: 'calcite-fringe' }])])).toEqual([]);
    expect(validateStageMinerals([stage([{ id: 'pyrite' }])]).length).toBe(1);
  });

  it('nucleate.wgsl sizes its channel arrays from MINERAL_SLOTS, with no literal 8', () => {
    expect(slotStructWgsl()).toContain(`const MN_CHANNELS: u32 = ${2 * MINERAL_SLOTS}u;`);
    expect(nucleateWgsl).toContain('array<f32, MN_CHANNELS>');
    expect(nucleateWgsl).not.toMatch(/array<f32, \d+>/);
    expect(nucleateWgsl).not.toMatch(/c < 8u|ch == 8u|ch = 8u/);
  });

  it('a seed wins its cell over a track layer: growth skips cells nucleation wrote before it lays the fringe', () => {
    const seeded = growthWgsl.indexOf('if (delta[i] != 0u) { return; }');
    const track = growthWgsl.indexOf('SOL_TRACK || u.mn[s].drive');
    expect(seeded).toBeGreaterThan(0);
    expect(track).toBeGreaterThan(seeded);
  });

  it('crosses minerals with shapes: a habit must exist, belong to the mineral and carry its material', () => {
    expect(() => validateShapes(SHAPES, MINERALS)).not.toThrow();
    expect(() => validateShapes(SHAPES, [...MINERALS, { ...celestineDef, id: 'quartz-twin', habits: [99] }])).toThrow(/not in the shape table/);
    expect(() => validateShapes(SHAPES, MINERALS.map((m) => (m === calciteDef ? { ...m, habits: [...m.habits, SHAPES.findIndex((s) => s.mineral === 'celestine')] } : m)))).toThrow(/belongs to celestine/);
    expect(() => validateShapes(SHAPES, MINERALS.map((m) => (m === celestineDef ? { ...m, material: 'Calcite' as const } : m)))).toThrow(/has material Celestine, the mineral has Calcite/);
  });
});
