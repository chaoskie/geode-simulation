// Page logic of tests/eventCheck.html: runs the septarian with a second cavity event on the real kernels and reports what each event
// opened (issue 55). Driven by tests/eventGpu.test.ts (headless Chrome with WebGPU); the result is left in window.__eventResult.

import { initGpu } from '../src/gpu';
import { Material, isLayerMat, isCrystalMat } from '../src/sim/layout';
import { readBuffer, Simulation } from '../src/sim/simulation';
import { eventPreset } from './eventPreset';

export interface EventSide {
  /** Fluid cells before any event. */
  fluidAtStart: number;
  /** Cells of event 1 that are host just before it, and of those, the ones no longer host right after it. */
  ev1Host: number;
  ev1Opened: number;
  /** Cells of event 2 that hold a deposit (layer or crystal) just before it, and of those, the ones that are fluid right after it. */
  ev2Deposit: number;
  ev2DepositOpened: number;
  /** Cells of event 2 that are host just before it, and of those, the ones no longer host right after it. */
  ev2Host: number;
  ev2HostOpened: number;
  /** Outside cells that changed at any event. */
  outsideChanged: number;
}
export interface EventResult { error?: string; cuts?: EventSide; keeps?: EventSide }
declare global { interface Window { __eventResult?: EventResult } }

async function run(device: GPUDevice, cuts: boolean): Promise<EventSide> {
  const sim = await Simulation.create(device, eventPreset(cuts), 1, { gridN: 96 });
  const [e1, e2] = sim.events.events;
  const mask = sim.events.mask;
  const n3 = sim.grid.n ** 3;
  const read = async () => new Uint32Array(await readBuffer(device, sim.state.cell, n3 * 4));
  const out: EventSide = { fluidAtStart: 0, ev1Host: 0, ev1Opened: 0, ev2Deposit: 0, ev2DepositOpened: 0, ev2Host: 0, ev2HostOpened: 0, outsideChanged: 0 };
  const c0 = await read();
  for (let i = 0; i < n3; i++) if ((c0[i] & 0xff) === Material.Fluid) out.fluidAtStart++;
  sim.step(e1.step);
  const a = await read();
  sim.step(1);
  const b = await read();
  sim.step(e2.step - e1.step - 1);
  const c = await read();
  sim.step(1);
  const d = await read();
  for (let i = 0; i < n3; i++) {
    const ma = a[i] & 0xff, mb = b[i] & 0xff, mc = c[i] & 0xff, md = d[i] & 0xff;
    if ((ma === Material.Outside) !== (mb === Material.Outside) || (mc === Material.Outside) !== (md === Material.Outside)) out.outsideChanged++;
    if (mask[i] & e1.bit && ma === Material.Host) { out.ev1Host++; if (mb !== Material.Host) out.ev1Opened++; }
    if (mask[i] & e2.bit) {
      if (mc === Material.Host) { out.ev2Host++; if (md !== Material.Host) out.ev2HostOpened++; }
      if (isLayerMat(mc) || isCrystalMat(mc)) { out.ev2Deposit++; if (md === Material.Fluid) out.ev2DepositOpened++; }
    }
  }
  sim.dispose();
  return out;
}

(async () => {
  try {
    const gpu = await initGpu();
    window.__eventResult = { cuts: await run(gpu.device, true), keeps: await run(gpu.device, false) };
  } catch (e) {
    window.__eventResult = { error: String((e as Error)?.stack ?? e) };
  }
})();
