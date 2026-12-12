import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SedimentResult } from './sedimentCheck';
import { openGpuPage, type GpuPage } from './gpuPage';

// The sediment path of the bulk reservoir (issue 79) on the real kernels. tests/sedimentCheck.ts runs a cavity whose reservoir holds the
// monomer exactly at amorphous saturation and settles a fixed amount each step, so the wall cannot grow from the monomer and every layer
// cell comes from the sediment. Checks: the GPU ledger adds up (laid down + pool = every budget), the deposit grows at local saturation
// and lands on floors, a stage with no layer phase carries the whole budget forward, the result is deterministic, and the grid size does
// not change the deposited volume. Needs a hardware WebGPU adapter (headless Chrome); skips at once without one.

let ctx: GpuPage | undefined;
let result: SedimentResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    ctx = await openGpuPage(5243, '/tests/sedimentCheck.html');
    why = ctx.why;
    if (why) return;
    await ctx.page.waitForFunction(() => (window as unknown as { __sedimentResult?: unknown }).__sedimentResult !== undefined, null, { timeout: 150_000, polling: 250 });
    result = await ctx.page.evaluate(() => (window as unknown as { __sedimentResult: SedimentResult }).__sedimentResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 180_000);

afterAll(async () => {
  await ctx?.browser.close();
  await ctx?.server.close();
});

describe('sediment path on the GPU (issue 79)', () => {
  it('lays the whole budget on floors at local saturation, within its budget, deterministically', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    expect(result!.error, result!.error).toBeUndefined();
    const r = result!.saturated!;
    // the budget is about 0.1 of the fluid volume over the stage (1700 ppm per step for 59 steps at 1e-6 of the volume per ppm)
    expect(r.budget / r.fluidCells0).toBeGreaterThan(0.08);
    expect(r.budget / r.fluidCells0).toBeLessThan(0.1);
    // exact integer ledger: what was laid down plus what waits is every budget handed in
    expect(r.deposited + r.pool).toBe(r.budget);
    expect(r.deposited).toBeGreaterThan(0.95 * r.budget);
    // the monomer sits at saturation, so the only layer cells are sediment: never more than the sediment laid down
    expect(r.layerCells).toBeLessThanOrEqual(Math.ceil(r.deposited) + 1);
    expect(r.layerCells).toBeGreaterThan(0.5 * r.deposited);
    // and it lies on floors (sinks of the levelBands stage)
    expect(r.floorBias[0]).toBeGreaterThan(0.8);
    expect(result!.again!.hash).toBe(r.hash);
  });

  it('carries the budget forward while no cell can take it, and lays it down later', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    const c = result!.carry!;
    expect(c.firstStage!.deposited).toBe(0);
    expect(c.firstStage!.budget).toBeGreaterThan(0);
    expect(c.firstStage!.pool).toBe(c.firstStage!.budget);
    expect(c.deposited + c.pool).toBe(c.budget);
    expect(c.deposited).toBeGreaterThan(0.95 * c.budget);
  });

  it('the grid resolution does not multiply the deposited volume', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    const a = result!.saturated!, b = result!.fine!;
    expect(b.n).toBeGreaterThan(a.n);
    const vol = (r: typeof a) => r.deposited * r.cellCm ** 3;
    expect(vol(b) / vol(a)).toBeGreaterThan(0.9);
    expect(vol(b) / vol(a)).toBeLessThan(1.1);
  });
});
