// Page logic of tests/pauseCheck.html: grows one geode straight through and one halted at every stage end the way the interface halts it
// (issue 72): it stops stepping exactly on the boundary, reads the metrics and the full state back, as a cut does, then resumes in batches of
// another size. Both final states must hash the same. Driven by tests/pauseGpu.test.ts; the result is left in window.__pauseResult.

window.__noSimCheckMain = true; // keep src/sim/check.ts from starting its own page run when it is imported for its functions

const [{ initGpu }, { fnv, snapshot }, { getPreset }, { Simulation }, { stageEndSteps }] = await Promise.all([
  import('../src/gpu'), import('../src/sim/check'), import('../src/sim/presets'), import('../src/sim/simulation'), import('../src/sim/timeline'),
]);

export interface PauseResult {
  error?: string;
  preset?: string;
  straight?: string;
  halted?: string;
  /** Steps at which the halted run stopped. */
  halts?: number[];
  /** Fill fraction measured at each halt (a cut reads these). */
  fills?: number[];
}
declare global { interface Window { __pauseResult?: PauseResult } }

const PRESET = 'parana-amethyst';

async function straight(device: GPUDevice): Promise<string> {
  const sim = await Simulation.create(device, getPreset(PRESET), 1, { gridN: 96 });
  while (!sim.done) sim.step(50);
  await sim.idle();
  const h = fnv(await snapshot(sim));
  sim.dispose();
  return h;
}

async function halted(device: GPUDevice): Promise<{ hash: string; halts: number[]; fills: number[] }> {
  const preset = getPreset(PRESET);
  const sim = await Simulation.create(device, preset, 1, { gridN: 96 });
  const ends = stageEndSteps(preset, sim.yearsPerStep, sim.totalSteps).filter((s) => s < sim.totalSteps);
  const halts: number[] = [], fills: number[] = [];
  for (const end of ends) {
    while (sim.stepCount < end) sim.step(Math.min(37, end - sim.stepCount));
    await sim.idle();
    halts.push(sim.stepCount);
    fills.push((await sim.metrics()).fillFraction);
    await snapshot(sim);
  }
  while (!sim.done) sim.step(37);
  await sim.idle();
  const hash = fnv(await snapshot(sim));
  sim.dispose();
  return { hash, halts, fills };
}

try {
  const gpu = await initGpu();
  const a = await straight(gpu.device);
  const b = await halted(gpu.device);
  window.__pauseResult = { preset: PRESET, straight: a, halted: b.hash, halts: b.halts, fills: b.fills };
} catch (e) {
  window.__pauseResult = { error: String((e as Error)?.stack ?? e) };
}
