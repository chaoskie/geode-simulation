import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import type { MineralResult } from './mineralCheck';

// A mineral that exists only in a test (a table row plus an octahedron shape, tests/testMineral.ts) must nucleate and grow on the real
// kernels with no new WGSL. This needs a WebGPU adapter: it runs headless Chrome the way scripts/sim-check.mjs does and skips when
// Chrome or a GPU is not there (a CI box without one). See docs/sim-model.md, "Mineral table".

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let result: MineralResult | undefined;
let why = '';

beforeAll(async () => {
  try {
    server = await createServer({ root: decodeURIComponent(new URL('..', import.meta.url).pathname), logLevel: 'error', server: { port: 5230, strictPort: false } });
    await server.listen();
    const base = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({
      channel: 'chrome', headless: true,
      args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage();
    await page.goto(`${base}/tests/mineralCheck.html`);
    await page.waitForFunction(() => (window as unknown as { __mineralResult?: unknown }).__mineralResult !== undefined, null, { timeout: 120_000, polling: 250 });
    result = await page.evaluate(() => (window as unknown as { __mineralResult: MineralResult }).__mineralResult);
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 180_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

describe('a test-only mineral on the GPU', () => {
  it('nucleates and grows with its own shape and no kernel change', ({ skip }) => {
    if (!result) skip(`no WebGPU here: ${why}`);
    const r = result!;
    expect(r.error, r.error).toBeUndefined();
    expect(r.steps).toBe(20);
    // every crystal is a testite octahedron (shape 7) and there are many of them
    expect(r.nucleated).toBeGreaterThan(50);
    expect(r.byShape).toEqual({ 7: r.nucleated });
    // they own cells of their material and have grown beyond the seed size (0.75 cells)
    expect(r.calciteCells).toBeGreaterThan(0);
    expect(r.maxSize).toBeGreaterThan(1.5);
  });
});
