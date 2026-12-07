// Checks whether a (headless) Chrome finds a WebGPU adapter on this machine.
import { chromium } from 'playwright';
const variants = [
  { name: 'chrome headless, vulkan', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'] },
  { name: 'chrome headless, vulkan+default-angle', headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--ignore-gpu-blocklist'] },
  { name: 'chrome headless, plain unsafe', headless: true, args: ['--enable-unsafe-webgpu'] },
  { name: 'chrome headed (wayland)', headless: false, args: ['--enable-unsafe-webgpu', '--ozone-platform=wayland', '--enable-features=Vulkan'] },
];
for (const v of variants) {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: v.headless, args: v.args });
    const page = await browser.newPage();
    await page.goto('file:///tmp/');
    const r = await page.evaluate(async () => {
      if (!navigator.gpu) return 'no navigator.gpu';
      const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!a) return 'no adapter';
      const i = a.info || {};
      return `OK vendor=${i.vendor} arch=${i.architecture} desc=${i.description} fallback=${i.isFallbackAdapter}`;
    });
    console.log(v.name, '=>', r);
  } catch (e) { console.log(v.name, 'ERR', String(e).slice(0, 200)); }
  finally { await browser?.close(); }
}
