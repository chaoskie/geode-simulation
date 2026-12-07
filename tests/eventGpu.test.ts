import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import type { EventResult } from './eventCheck';

// Cavity events on the real kernels (issue 55): the septarian body starts closed, its cavity opens in one step at the fringe stage, and
// a second narrow crack network opens later, cutting the lining only when it is told to. Needs a WebGPU adapter: runs headless Chrome
// like scripts/sim-check.mjs and skips when Chrome or a GPU is not there.

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let result: EventResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    server = await createServer({ root: decodeURIComponent(new URL('..', import.meta.url).pathname), logLevel: 'error', server: { port: 5240, strictPort: false } });
    await server.listen();
    const base = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({
      channel: 'chrome', headless: true,
      args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage();
    await page.goto(`${base}/tests/eventCheck.html`);
    await page.waitForFunction(() => (window as unknown as { __eventResult?: unknown }).__eventResult !== undefined, null, { timeout: 120_000, polling: 250 });
    result = await page.evaluate(() => (window as unknown as { __eventResult: EventResult }).__eventResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 180_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

describe('cavity events on the GPU', () => {
  it('open the deferred cavity in one step, and cut the lining only when the event cuts deposits', ({ skip }) => {
    if (!result) skip(`no WebGPU here: ${why}`);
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
