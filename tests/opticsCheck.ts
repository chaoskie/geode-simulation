// Page logic of tests/opticsCheck.html: grows the test-only mineral (tests/testMineral.ts) and draws its octahedra twice through the
// real scene shader, once with the opaque-metal optics of the test row and once with the calcite model, so a capture shows the metal
// branch next to the glass one. Driven by tests/opticsGpu.test.ts (headless Chrome with WebGPU); the result is left in window.__opticsResult.

import { initGpu } from '../src/gpu';
import { applyHalf, halvesTransform, type CutPlane } from '../src/render/cut';
import { LOOKS } from '../src/render/look';
import { Renderer } from '../src/render/renderer';
import { Simulation } from '../src/sim/simulation';
import { TEST_MINERALS, TEST_MINERALS_GLASS, TEST_SHAPES, testitePreset } from './testMineral';

export interface OpticsResult {
  error?: string;
  /** PNG data URLs of the sawn face with the metal and with the glass optics. */
  metal?: string;
  glass?: string;
  /** Mean 8-bit colour of each capture. */
  metalMean?: [number, number, number];
  glassMean?: [number, number, number];
  /** Pixels of the two captures that differ. */
  differing?: number;
  /** Renderer construction plus first frame (scene module and pipeline compile), ms. */
  firstFrameMs?: number;
}
declare global { interface Window { __opticsResult?: OpticsResult } }

const W = 960, H = 540;

async function draw(gpu: Awaited<ReturnType<typeof initGpu>>, sim: Simulation, minerals: typeof TEST_MINERALS): Promise<{ data: Uint8ClampedArray; png: string; ms: number }> {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const t0 = performance.now();
  const r = new Renderer(gpu, canvas, { offscreen: true, minerals, shapes: TEST_SHAPES });
  r.autoResize = false;
  r.resize(W, H);
  r.setLook(LOOKS.quartz);
  r.setState(sim.state);
  const plane: CutPlane = { normal: [1, 0, 0], offset: 0 };
  r.setCut(plane, 'saw', 1);
  const cm = sim.state.grid.sizeCm;
  const h = halvesTransform(plane, 1, 0.42 * cm, 0.12, [0, 0, 1]);
  const target = applyHalf(h, 'A', [h.normal[0] * h.offset, h.normal[1] * h.offset, h.normal[2] * h.offset]);
  r.setCamera({ yaw: 0.1, pitch: 0.12, distance: 0.8 * cm, target: [target[0], target[1] - 0.04 * cm, target[2]], fovDeg: 35 });
  const { width, height, data } = await r.capture();
  const ms = performance.now() - t0;
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  c.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0);
  return { data, png: c.toDataURL('image/png'), ms };
}

(async () => {
  try {
    const gpu = await initGpu();
    const sim = await Simulation.create(gpu.device, testitePreset, 1, { gridN: 96 }, { minerals: TEST_MINERALS, shapes: TEST_SHAPES });
    while (!sim.done) sim.step(20);
    await sim.idle();
    const metal = await draw(gpu, sim, TEST_MINERALS);
    const glass = await draw(gpu, sim, TEST_MINERALS_GLASS);
    let differing = 0;
    const mean = (d: Uint8ClampedArray): [number, number, number] => {
      let n = 0; const s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
      return [s[0] / n, s[1] / n, s[2] / n];
    };
    for (let i = 0; i < metal.data.length; i += 4) {
      if (metal.data[i] !== glass.data[i] || metal.data[i + 1] !== glass.data[i + 1] || metal.data[i + 2] !== glass.data[i + 2]) differing++;
    }
    for (const [id, png] of [['metal', metal.png], ['glass', glass.png]]) {
      const img = document.createElement('img');
      img.id = id; img.src = png; document.body.appendChild(img);
      await img.decode();
    }
    window.__opticsResult = { metal: metal.png, glass: glass.png, metalMean: mean(metal.data), glassMean: mean(glass.data), differing, firstFrameMs: metal.ms };
  } catch (e) {
    window.__opticsResult = { error: String((e as Error)?.stack ?? e) };
  }
})();
