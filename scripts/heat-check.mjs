// Headless heat treatment captures: grows a preset once, then renders it at several heat treatment temperatures
// (window.__geode.setHeat, display only) in a druse close-up and on a sawn cut face. Output: hillclimb/runs/heat/ (gitignored).
//
//   node scripts/heat-check.mjs [--preset parana-amethyst] [--temps 0,250,400,500,600] [--views druse,face] [--port 5260]
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'hillclimb', 'runs', 'heat');
mkdirSync(outDir, { recursive: true });
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const preset = opt('preset', 'parana-amethyst');
const temps = opt('temps', '0,250,400,500,600').split(',').map(Number);
const views = opt('views', 'druse,face').split(',');
const PORT = Number(opt('port', 5260));

const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') { console.log('console error:', m.text()); failed = true; } });
  page.on('pageerror', (e) => { console.log('page error:', e.message); failed = true; });
  await page.goto(`http://localhost:${PORT}/?auto=1&preset=${preset}&offscreen=1&scale=1`);
  await page.waitForFunction(() => window.__geode, null, { timeout: 15 * 60_000 });
  await page.evaluate(() => window.__geode.ready);
  for (const view of views) {
    await page.evaluate((view) => {
      const g = window.__geode;
      if (view === 'druse') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'crack'); g.setCamera('closeup'); }
      else { g.crack({ normal: [1, 0, 0], offset: 0 }, 'saw'); g.setCamera('cut-face'); }
    }, view);
    for (const t of temps) {
      await page.evaluate((t) => window.__geode.setHeat(t), t);
      const dataUrl = await page.evaluate(() => window.__geode.screenshot());
      const file = join(outDir, `${preset}-${view}-${t}C.png`);
      writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
      console.log(file);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
