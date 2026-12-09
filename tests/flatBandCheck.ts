// Page logic of tests/flatBandCheck.html: runs the thunderegg on the real kernels, once as it is and once with the fluid block removed from
// the water-level stage (so the flat-band gate settleW is 0 there), and reports the floor bias and deposit share of each stage (issue 52).
// Driven by tests/flatBandGpu.test.ts (headless Chrome with WebGPU); the result is left in window.__flatBandResult.

window.__noSimCheckMain = true; // keep src/sim/check.ts from starting its own page run when it is imported for the metric functions

const [{ initGpu }, { floorBias, snapshot, stageVolume }, { getPreset }, { Simulation }, { compositionAt }] = await Promise.all([
  import('../src/gpu'), import('../src/sim/check'), import('../src/sim/presets'), import('../src/sim/simulation'), import('../src/sim/timeline'),
]);

export interface FlatBandSide {
  /** Share of the steps of the water-level stage (index 2) in which the packed gate is open, from the CPU timeline. */
  gateOpenShare: number;
  floorBias: (number | null)[];
  /** Deposit of each stage as a share of the cavity volume. */
  volume: number[];
  steps: number;
  runMs: number;
}
export interface FlatBandResult { error?: string; open?: FlatBandSide; shut?: FlatBandSide }
declare global { interface Window { __flatBandResult?: FlatBandResult } }

/** The water-level stage of the thunderegg. */
export const FLAT_STAGE = 2;

async function run(device: GPUDevice, gateShut: boolean): Promise<FlatBandSide> {
  const base = getPreset('thunderegg');
  const preset = gateShut ? { ...base, stages: base.stages.map((s, i) => (i === FLAT_STAGE ? { ...s, fluid: undefined } : s)) } : base;
  const sim = await Simulation.create(device, preset, 1, { gridN: 96 });
  let open = 0, n = 0;
  for (let s = 0; s < sim.totalSteps; s++) {
    const c = compositionAt(preset, sim.params, (s + 0.5) * sim.yearsPerStep);
    if (c.stage !== FLAT_STAGE) continue;
    n++;
    if (c.fluid.settleWeight > 0) open++;
  }
  const t0 = performance.now();
  while (!sim.done) sim.step(50);
  await sim.idle();
  const runMs = performance.now() - t0;
  const snap = await snapshot(sim);
  const ends: number[] = [];
  let acc = 0;
  for (const st of preset.stages) { acc += st.durationYears; ends.push(acc); }
  const out = { gateOpenShare: open / Math.max(1, n), floorBias: floorBias(snap, ends), volume: stageVolume(snap, ends).volume, steps: sim.totalSteps, runMs };
  sim.dispose();
  return out;
}

try {
  const gpu = await initGpu();
  window.__flatBandResult = { open: await run(gpu.device, false), shut: await run(gpu.device, true) };
} catch (e) {
  window.__flatBandResult = { error: String((e as Error)?.stack ?? e) };
}
