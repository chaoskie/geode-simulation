// Page logic of tests/mineralCheck.html: runs the test-only mineral (tests/testMineral.ts) on the real kernels and reports what it grew.
// Driven by tests/mineralGpu.test.ts (headless Chrome with WebGPU); the result is left in window.__mineralResult.

import { initGpu } from '../src/gpu';
import { CRYSTAL_WORDS } from '../src/sim/layout';
import { readBuffer, Simulation } from '../src/sim/simulation';
import { TEST_MINERALS, TEST_SHAPES, testitePreset } from './testMineral';

export interface MineralResult {
  error?: string;
  nucleated: number;
  /** Crystals by shape id (crystals word 3). */
  byShape: Record<string, number>;
  calciteCells: number;
  /** Largest and smallest prism half width (word 8) in cells over the crystals. */
  maxSize: number;
  minSize: number;
  steps: number;
}
declare global { interface Window { __mineralResult?: MineralResult } }

(async () => {
  try {
    const gpu = await initGpu();
    const sim = await Simulation.create(gpu.device, testitePreset, 1, { gridN: 96 }, { minerals: TEST_MINERALS, shapes: TEST_SHAPES });
    while (!sim.done) sim.step(20);
    await sim.idle();
    const m = await sim.metrics();
    const cr = new Uint32Array(await readBuffer(gpu.device, sim.state.crystals, (m.crystalsNucleated + 1) * CRYSTAL_WORDS * 4));
    const crf = new Float32Array(cr.buffer);
    const byShape: Record<string, number> = {};
    let maxSize = 0, minSize = Infinity;
    for (let id = 1; id <= m.crystalsNucleated; id++) {
      const kind = cr[id * CRYSTAL_WORDS + 3];
      byShape[kind] = (byShape[kind] ?? 0) + 1;
      maxSize = Math.max(maxSize, crf[id * CRYSTAL_WORDS + 8]);
      minSize = Math.min(minSize, crf[id * CRYSTAL_WORDS + 8]);
    }
    window.__mineralResult = { nucleated: m.crystalsNucleated, byShape, calciteCells: m.volumesCm3.Calcite, maxSize, minSize, steps: sim.stepCount };
  } catch (e) {
    window.__mineralResult = { error: String((e as Error)?.stack ?? e), nucleated: 0, byShape: {}, calciteCells: 0, maxSize: 0, minSize: 0, steps: 0 };
  }
})();
