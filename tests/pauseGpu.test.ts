import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PauseResult } from './pauseCheck';
import { openGpuPage, type GpuPage } from './gpuPage';

// Pause and resume on the real kernels (issue 72): a geode halted at every stage end, measured and read back as a cut does, and then
// grown on, must end in exactly the state of one grown straight through. Needs a hardware WebGPU adapter (headless Chrome, like
// tests/eventGpu.test.ts); skips at once without one.

let ctx: GpuPage | undefined;
let result: PauseResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    ctx = await openGpuPage(5242, '/tests/pauseCheck.html');
    why = ctx.why;
    if (why) return;
    await ctx.page.waitForFunction(() => (window as unknown as { __pauseResult?: unknown }).__pauseResult !== undefined, null, { timeout: 90_000, polling: 250 });
    result = await ctx.page.evaluate(() => (window as unknown as { __pauseResult: PauseResult }).__pauseResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 120_000);

afterAll(async () => {
  await ctx?.browser.close();
  await ctx?.server.close();
});

describe('pause and resume on the GPU (parana-amethyst, n=96)', () => {
  it('a run halted at every stage end ends in the same state as one grown straight through', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    const { error, straight, halted, halts, fills } = result!;
    expect(error, error).toBeUndefined();
    expect(halts!.length).toBeGreaterThan(1);
    // the geode fills up stage by stage, so each halt shows more than the one before
    for (let i = 1; i < fills!.length; i++) expect(fills![i]).toBeGreaterThanOrEqual(fills![i - 1]);
    expect(halted).toBe(straight);
  });
});
