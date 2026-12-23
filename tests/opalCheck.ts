// Page logic of tests/opalCheck.html: the opal rule of issue 59 on the real kernels. Driven by tests/opalGpu.test.ts (headless Chrome with
// WebGPU); the result is left in window.__opalResult.

window.__noSimCheckMain = true; // keep src/sim/check.ts from starting its own page run

import type { Preset, Stage } from '../src/sim/presets';

const [{ initGpu }, { fnv, snapshot }, { getPreset, flat, stage }, { Simulation }, { amorphousSilicaSolubilityPpm }, { Material }] = await Promise.all([
  import('../src/gpu'), import('../src/sim/check'), import('../src/sim/presets'), import('../src/sim/simulation'), import('../src/sim/chemistry'), import('../src/sim/layout'),
]);

export interface OpalRun {
  opalA: number;
  opalCT: number;
  chalcedony: number;
  /** Opal cells whose name does not follow from their born time and the CPU cut-off. */
  wrong: number;
  limit: number;
  hash: string;
}
export interface OpalResult { error?: string; aged?: OpalRun; batched?: OpalRun; after?: OpalRun; direct?: OpalRun; noNuclei?: OpalRun }
declare global { interface Window { __opalResult?: OpalResult; __noSimCheckMain?: boolean } }

const YEARS = 80_000;
const opal = (tC: number, sAm: number, extra: Partial<Stage> = {}): Stage => stage({
  name: 'opal', durationYears: YEARS, durationSrc: 'test', phases: ['opal'], temperatureC: flat(tC, 'test'), silicaPpm: flat(sAm * amorphousSilicaSolubilityPpm(tC), 'test'), ...extra,
});
const presetOf = (s: Stage, extra: Partial<Preset> = {}): Preset => ({ ...getPreset('quartz-geode'), id: 'opal-test', end: 'drain', params: { yearsPerStep: 400, rechargePerKyr: 0.4 }, stages: [s], ...extra });

async function run(device: GPUDevice, preset: Preset, batch: number): Promise<OpalRun> {
  const sim = await Simulation.create(device, preset, 1, { gridN: 96 });
  while (!sim.done) sim.step(batch);
  await sim.idle();
  const s = await snapshot(sim);
  const limit = sim.opal!.bornLimit(sim.totalYears, true);
  const out: OpalRun = { opalA: 0, opalCT: 0, chalcedony: 0, wrong: 0, limit, hash: fnv(s) };
  s.cell.forEach((c, i) => {
    const m = c & 0xff;
    if (m === Material.OpalA) { out.opalA++; if (s.born[i] < limit) out.wrong++; }
    if (m === Material.OpalCT) { out.opalCT++; if (s.born[i] >= limit) out.wrong++; }
    if (m === Material.Chalcedony) out.chalcedony++;
  });
  sim.dispose();
  return out;
}

try {
  const { device } = await initGpu();
  // at 110 °C half converts in about 39 kyr, so an 80 kyr stage ends with both kinds
  const hot = presetOf(opal(110, 2.2));
  window.__opalResult = {
    aged: await run(device, hot, 50),
    batched: await run(device, hot, 7),
    after: await run(device, { ...hot, postFormationAgeing: { years: 1e6, tempC: 150, src: 'test' } }, 50),
    direct: await run(device, presetOf(opal(100, 0.9, { mgNuclei: true })), 50),
    noNuclei: await run(device, presetOf(opal(100, 0.9)), 50),
  };
} catch (e) {
  window.__opalResult = { error: String((e as Error)?.stack ?? e) };
}
