import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';

// Shared start-up of the headless Chrome GPU tests that need a real GPU (tests/eventGpu.test.ts, tests/sedimentGpu.test.ts). It asks for
// the adapter on a blank page first, so a machine without a hardware WebGPU adapter (a CI runner: no adapter, or a software one that
// would run the kernels for minutes) skips in about a second instead of waiting for the check page to time out.

export interface GpuPage {
  server: ViteDevServer;
  browser: Browser;
  page: Page;
  /** Empty when the page is ready; otherwise why the test should skip. */
  why: string;
}

interface AdapterInfo { isFallbackAdapter?: boolean; vendor?: string; architecture?: string; device?: string; description?: string }

/** Whether the adapter looks like a software rasteriser (SwiftShader, llvmpipe) or a fallback adapter. */
export function isSoftwareAdapter(info: AdapterInfo): boolean {
  if (info.isFallbackAdapter) return true;
  return /swiftshader|llvmpipe|lavapipe|software|softpipe/i.test([info.vendor, info.architecture, info.device, info.description].join(' '));
}

export async function openGpuPage(port: number, checkPage: string): Promise<GpuPage> {
  const server = await createServer({ root: decodeURIComponent(new URL('..', import.meta.url).pathname), logLevel: 'error', server: { port, strictPort: false } });
  await server.listen();
  const base = server.resolvedUrls!.local[0].replace(/\/$/, '');
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/tests/gpuProbe.html`);
    const probe = await page.evaluate(async (): Promise<{ ok: boolean; why: string; info?: AdapterInfo }> => {
      const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<{ info?: Record<string, unknown>; isFallbackAdapter?: boolean } | null> } }).gpu;
      if (!gpu) return { ok: false, why: 'this browser has no WebGPU' };
      const adapter = await gpu.requestAdapter();
      if (!adapter) return { ok: false, why: 'no WebGPU adapter' };
      const info = (adapter.info ?? {}) as Record<string, unknown>;
      return {
        ok: true, why: '',
        info: {
          isFallbackAdapter: Boolean(adapter.isFallbackAdapter ?? info.isFallbackAdapter),
          vendor: String(info.vendor ?? ''), architecture: String(info.architecture ?? ''), device: String(info.device ?? ''), description: String(info.description ?? ''),
        },
      };
    });
    if (!probe.ok) return { server, browser, page, why: probe.why };
    if (isSoftwareAdapter(probe.info!)) {
      return { server, browser, page, why: `only a software WebGPU adapter (${probe.info!.vendor} ${probe.info!.architecture} ${probe.info!.description})`.trim() };
    }
    await page.goto(`${base}${checkPage}`);
    return { server, browser, page, why: '' };
  } catch (e) {
    await browser.close();
    await server.close();
    throw e;
  }
}
