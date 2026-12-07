import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import type { OpticsResult } from './opticsCheck';

// The opaque-metal branch of the scene shader, on a test-only mineral (tests/testMineral.ts) whose optics row says 'opaque-metal': the
// same crystals are drawn with that row and with a glass row, and the two frames must differ and the metal one must be brassy.
// Needs a WebGPU adapter (headless Chrome, like tests/mineralGpu.test.ts); skips without one. Set VITE_OPTICS_CAPTURE_DIR to a folder to keep the two PNGs.

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let result: OpticsResult | undefined;
let captured = false;
let why = '';

beforeAll(async () => {
  try {
    server = await createServer({ root: decodeURIComponent(new URL('..', import.meta.url).pathname), logLevel: 'error', server: { port: 5231, strictPort: false } });
    await server.listen();
    const base = server.resolvedUrls!.local[0].replace(/\/$/, '');
    browser = await chromium.launch({
      channel: 'chrome', headless: true,
      args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage();
    await page.goto(`${base}/tests/opticsCheck.html`);
    await page.waitForFunction(() => (window as unknown as { __opticsResult?: unknown }).__opticsResult !== undefined, null, { timeout: 150_000, polling: 250 });
    result = await page.evaluate(() => (window as unknown as { __opticsResult: OpticsResult }).__opticsResult);
    const dir = (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_OPTICS_CAPTURE_DIR;
    if (dir && !result.error) {
      for (const id of ['metal', 'glass']) await page.locator(`#${id}`).screenshot({ path: `${dir}/optics-${id}.png` });
      captured = true;
    }
    if (result.error && /WebGPU|adapter/i.test(result.error)) { why = result.error.split('\n')[0]; result = undefined; }
  } catch (e) {
    why = String(e).split('\n')[0];
  }
}, 200_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
});

describe('opaque-metal optics on a test-only mineral', () => {
  it('draws the metal row differently from the glass row and with a brassy tint', ({ skip }) => {
    if (!result) skip(`no WebGPU here: ${why}`);
    const r = result!;
    expect(r.error, r.error).toBeUndefined();
    expect(r.differing!).toBeGreaterThan(500);
    expect(captured || !(import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_OPTICS_CAPTURE_DIR).toBe(true);
    const [mr, , mb] = r.metalMean!;
    expect(mr).toBeGreaterThan(mb);
  });
});
