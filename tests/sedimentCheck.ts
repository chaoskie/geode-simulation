// Page logic of tests/sedimentCheck.html: drives the sediment path of the bulk reservoir (issue 79) on the real kernels with a known
// budget, and reports the GPU ledger and the deposit. Driven by tests/sedimentGpu.test.ts (headless Chrome with WebGPU); the result is
// left in window.__sedimentResult.
//
// The test reservoir holds the dissolved silica exactly at amorphous saturation (no wall growth from the monomer) and settles a fixed
// amount of silica each step, so every layer cell that forms comes from the sediment path.

window.__noSimCheckMain = true; // keep src/sim/check.ts from starting its own page run when it is imported for the metric functions

import type { BulkTimeline } from '../src/sim/bulkFluid';
import type { Preset } from '../src/sim/presets';

const [{ initGpu }, { floorBias, snapshot }, { getPreset, flat }, { Simulation }, { amorphousSilicaSolubilityPpm }, { Material, isLayerMat }] = await Promise.all([
  import('../src/gpu'), import('../src/sim/check'), import('../src/sim/presets'), import('../src/sim/simulation'), import('../src/sim/chemistry'),
  import('../src/sim/layout'),
]);

export interface SedimentRun {
  n: number;
  cellCm: number;
  /** GPU ledger in cells: laid down, waiting in the pool, every budget handed in. */
  deposited: number;
  pool: number;
  budget: number;
  /** The same after the first stage (the carry case only). */
  firstStage?: { deposited: number; pool: number; budget: number };
  /** Layer cells that turned solid, and the fluid cells at the start. */
  layerCells: number;
  fluidCells0: number;
  floorBias: (number | null)[];
  hash: string;
}
export interface SedimentResult { error?: string; saturated?: SedimentRun; again?: SedimentRun; fine?: SedimentRun; carry?: SedimentRun }
declare global { interface Window { __sedimentResult?: SedimentResult; __noSimCheckMain?: boolean } }

const T_C = 118;
const STEPS_PER_STAGE = 60;
/** Silica settled per step in the test reservoir, ppm of the fluid volume (about 0.1 of the fluid volume over a stage). */
export const SED_PPM_PER_STEP = 1700;

/** A sphere-like cavity with one chalcedony stage at saturation (or a quartz stage first, with no layer phase to take the sediment). */
function testPreset(carry: boolean): Preset {
  const base = getPreset('quartz-geode');
  const egg = getPreset('thunderegg');
  const yearsPerStep = 1000;
  const chalcedony = {
    ...egg.stages[3], name: 'test chalcedony', durationYears: STEPS_PER_STAGE * yearsPerStep, levelBands: true,
    temperatureC: flat(T_C, 'test'), silicaPpm: flat(amorphousSilicaSolubilityPpm(T_C), 'test: amorphous saturation'),
  };
  const quartz = { ...egg.stages[4], name: 'test quartz', durationYears: STEPS_PER_STAGE * yearsPerStep, temperatureC: flat(T_C, 'test'), silicaPpm: flat(amorphousSilicaSolubilityPpm(T_C), 'test') };
  return { ...base, id: 'sediment-test', params: { ...base.params, yearsPerStep }, end: 'drain', stages: carry ? [quartz, chalcedony] : [chalcedony] };
}

/**
 * A reservoir that settles SED_PPM_PER_STEP every step of the run, with the monomer at amorphous saturation from `wetFrom` on and no
 * dissolved silica before (so the quartz stage of the carry case grows nothing and leaves the cavity open).
 */
function testBulk(total: number, yearsPerStep: number, wetFrom: number): BulkTimeline {
  const M = amorphousSilicaSolubilityPpm(T_C);
  const rate = SED_PPM_PER_STEP / yearsPerStep;
  const at = (t: number) => {
    const c = Math.min(Math.max(t, 0), total);
    return { M: c >= wetFrom ? M : 0, C: 0, D: rate * c, W: 0, I: rate * c, Mi: M * Math.max(0, c - wetFrom) };
  };
  return {
    at,
    between: (t0: number, t1: number) => ({ sediment: at(t1).D - at(t0).D, meanM: t1 > t0 ? (at(t1).Mi - at(t0).Mi) / (t1 - t0) : at(t0).M, washout: 0, inflow: at(t1).I - at(t0).I }),
    segments: 1,
    total,
  };
}

async function run(device: GPUDevice, carry: boolean, gridN: number): Promise<SedimentRun> {
  const preset = testPreset(carry);
  const total = preset.stages.reduce((a, s) => a + s.durationYears, 0);
  const sim = await Simulation.create(device, preset, 1, { gridN }, { bulk: testBulk(total, 1000, carry ? preset.stages[0].durationYears : 0) });
  let fluidCells0 = 0;
  for (const c of sim.cavity.cell) if ((c & 0xff) === Material.Fluid) fluidCells0++;
  let firstStage: SedimentRun['firstStage'];
  if (carry) {
    sim.step(STEPS_PER_STAGE);
    await sim.idle();
    const l = await sim.sedimentLedger();
    firstStage = { deposited: l.depositedCells, pool: l.poolCells, budget: l.budgetCells };
  }
  // stop before the drain at the end, so the ledger and the cells are those of the last step
  while (sim.stepCount < sim.totalSteps - 1) sim.step(Math.min(50, sim.totalSteps - 1 - sim.stepCount));
  await sim.idle();
  const l = await sim.sedimentLedger();
  const snap = await snapshot(sim);
  let layerCells = 0;
  for (const c of snap.cell) if (isLayerMat(c & 0xff)) layerCells++;
  let h = 0x811c9dc5;
  for (const c of snap.cell) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  const ends: number[] = [];
  let acc = 0;
  for (const st of preset.stages) { acc += st.durationYears; ends.push(acc); }
  const out: SedimentRun = {
    n: sim.grid.n, cellCm: sim.cellCm, deposited: l.depositedCells, pool: l.poolCells, budget: l.budgetCells, firstStage,
    layerCells, fluidCells0, floorBias: floorBias(snap, ends), hash: h.toString(16),
  };
  sim.dispose();
  return out;
}

try {
  const gpu = await initGpu();
  window.__sedimentResult = {
    saturated: await run(gpu.device, false, 96),
    again: await run(gpu.device, false, 96),
    fine: await run(gpu.device, false, 128),
    carry: await run(gpu.device, true, 96),
  };
} catch (e) {
  window.__sedimentResult = { error: String((e as Error)?.stack ?? e) };
}
