import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { OpalResult } from './opalCheck';
import { openGpuPage, type GpuPage } from './gpuPage';

// The opal rule of issue 59 on the real kernels (tests/opalCheck.ts): opal-A older than the CPU cut-off is opal-CT at the end of the run,
// whatever the step batching, and opal-CT is laid down directly only on Mg nuclei. Needs a hardware WebGPU adapter; skips without one.

let ctx: GpuPage | undefined;
let result: OpalResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    ctx = await openGpuPage(5244, '/tests/opalCheck.html');
    why = ctx.why;
    if (why) return;
    await ctx.page.waitForFunction(() => (window as unknown as { __opalResult?: unknown }).__opalResult !== undefined, null, { timeout: 150_000, polling: 250 });
    result = await ctx.page.evaluate(() => (window as unknown as { __opalResult: OpalResult }).__opalResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 180_000);

afterAll(async () => {
  await ctx?.browser.close();
  await ctx?.server.close();
});

describe('opal on the GPU (issue 59)', () => {
  it('relabels exactly the opal-A born before the cut-off, independent of the batching', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    expect(result!.error, result!.error).toBeUndefined();
    const r = result!.aged!;
    expect(r.limit).toBeGreaterThan(0);
    expect(r.opalA).toBeGreaterThan(100);
    expect(r.opalCT).toBeGreaterThan(100);
    expect(r.chalcedony).toBe(0);
    expect(r.wrong).toBe(0);
    expect(result!.batched!.hash).toBe(r.hash);
  });
  it('ageing after the run converts the rest and moves no cell', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    const a = result!.after!, r = result!.aged!;
    expect(a.opalA).toBe(0);
    expect(a.opalCT).toBe(r.opalA + r.opalCT);
  });
  it('lays down opal-CT below amorphous saturation only on Mg nuclei', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    expect(result!.direct!.opalCT).toBeGreaterThan(100);
    expect(result!.direct!.opalA).toBe(0);
    const n = result!.noNuclei!;
    expect(n.opalA + n.opalCT + n.chalcedony).toBe(0);
  });
});
