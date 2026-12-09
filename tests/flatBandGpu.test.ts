import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FlatBandResult } from './flatBandCheck';
import { openGpuPage, type GpuPage } from './gpuPage';

// The flat-band gate on the real kernels (issue 52): the thunderegg at n=96, with the gate as it is and with the water-level stage's fluid
// block removed (settleW = 0 there). With the gate open the level-band stage must lay its deposit on floors (floor bias clearly positive,
// a large share of the cavity); with it shut the same stage must come out without a floor bias. This catches a gate packed as zero, a
// kernel that misreads the field, and a preset change that lets another stage eat the core. Needs a hardware WebGPU adapter (headless
// Chrome, like tests/eventGpu.test.ts); skips at once without one. Hillclimb targets for the full grid: hillclimb/targets.json.

let ctx: GpuPage | undefined;
let result: FlatBandResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    ctx = await openGpuPage(5241, '/tests/flatBandCheck.html');
    why = ctx.why;
    if (why) return;
    await ctx.page.waitForFunction(() => (window as unknown as { __flatBandResult?: unknown }).__flatBandResult !== undefined, null, { timeout: 90_000, polling: 250 });
    result = await ctx.page.evaluate(() => (window as unknown as { __flatBandResult: FlatBandResult }).__flatBandResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 120_000);

afterAll(async () => {
  await ctx?.browser.close();
  await ctx?.server.close();
});

describe('flat-band gate on the GPU (thunderegg, n=96)', () => {
  it('lays level bands on floors when the gate is open and none when it is shut', ({ skip }) => {
    if (!result) skip(`no hardware WebGPU here: ${why}`);
    const { open, shut, error } = result!;
    expect(error, error).toBeUndefined();
    // the gate is open on part of the water-level stage in the run as it is, and shut through all of it in the copy
    expect(open!.gateOpenShare).toBeGreaterThan(0.2);
    expect(shut!.gateOpenShare).toBe(0);
    // gate open: the level-band stage settles on floors (target 0.4..1 at n=128; measured 0.43 at n=96, and 0.09 with the gate shut), takes most of the cavity
    // (target 0.4..0.8, measured 0.62) and the wall stage before it stays a thin rind (target 0.03..0.3, measured 0.16)
    expect(open!.floorBias[2]).toBeGreaterThan(0.25);
    expect(open!.volume[2]).toBeGreaterThan(0.4);
    expect(open!.volume[2]).toBeLessThan(0.8);
    expect(open!.volume[1]).toBeGreaterThan(0.03);
    expect(open!.volume[1]).toBeLessThan(0.3);
    // the wall stage has its own gate shut and keeps no floor bias in either run
    expect(Math.abs(open!.floorBias[1]!)).toBeLessThan(0.3);
    // gate shut: the same stage grows wall-parallel, with no floor bias to speak of
    expect(Math.abs(shut!.floorBias[2]!)).toBeLessThan(0.2);
    expect(open!.floorBias[2]! - shut!.floorBias[2]!).toBeGreaterThan(0.25);
  });
});
