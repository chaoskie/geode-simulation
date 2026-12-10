import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EventResult } from './eventCheck';
import { openGpuPage, type GpuPage } from './gpuPage';

// Cavity events on the real kernels (issue 55): the septarian body starts closed, its cavity opens in one step at the fringe stage, and
// a second narrow crack network opens later, cutting the lining only when it is told to. Needs a hardware WebGPU adapter: runs headless
// Chrome like scripts/sim-check.mjs and skips at once (tests/gpuPage.ts) when there is no adapter or only a software one.

let ctx: GpuPage | undefined;
let result: EventResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    ctx = await openGpuPage(5240, '/tests/eventCheck.html');
    why = ctx.why;
    if (why) return;
    await ctx.page.waitForFunction(() => (window as unknown as { __eventResult?: unknown }).__eventResult !== undefined, null, { timeout: 120_000, polling: 250 });
    result = await ctx.page.evaluate(() => (window as unknown as { __eventResult: EventResult }).__eventResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 180_000);

afterAll(async () => {
  await ctx?.browser.close();
  await ctx?.server.close();
});

describe('cavity events on the GPU', () => {
  it('open the deferred cavity in one step, and cut the lining only when the event cuts deposits', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    expect(result!.error, result!.error).toBeUndefined();
    for (const side of [result!.cuts!, result!.keeps!]) {
      expect(side.fluidAtStart).toBe(0);
      expect(side.ev1Host).toBeGreaterThan(1000);
      expect(side.ev1Opened).toBe(side.ev1Host);
      expect(side.ev2Host).toBeGreaterThan(0);
      expect(side.ev2HostOpened).toBe(side.ev2Host);
      expect(side.outsideChanged).toBe(0);
    }
    expect(result!.cuts!.ev2Deposit).toBeGreaterThan(0);
    // a cut crystal still contains the cut cells in its polyhedron, so growth in the same step reclaims a few of them at once (the
    // sealing of a cut crystal, docs/sim-model.md "Cavity events"): most, not all, are fluid after the step
    expect(result!.cuts!.ev2DepositOpened).toBeGreaterThan(0.9 * result!.cuts!.ev2Deposit);
    expect(result!.keeps!.ev2Deposit).toBeGreaterThan(0);
    expect(result!.keeps!.ev2DepositOpened).toBe(0);
  });
});
