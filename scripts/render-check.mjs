// Headless GPU render check (offscreen frames read back from the GPU, because headless Chrome loses the device on the
// canvas swap chain here): captures each test volume in three views (exterior, sawn cut face, cracked halves) to
// hillclimb/runs/render/ (gitignored) and prints frame timings. Starts `npx vite` on port 5199 unless one is running.
//
//   node scripts/render-check.mjs [--only parana] [--preset parana-amethyst,moroccan-agate] [--views exterior,cut-face,halves]
//                                 [--scale 0.5] [--size 1920x1080] [--water] [--tag name]
// Test volumes by default; --preset runs the real simulation to the end of its timeline first.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'hillclimb', 'runs', 'render');
mkdirSync(outDir, { recursive: true });

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const only = opt('only', null);
const views = opt('views', 'exterior,cut-face,halves').split(',');
const scale = Number(opt('scale', 1));
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const tag = opt('tag', '');
const water = args.includes('--water');
const presets = opt('preset', null);
const variants = presets ? presets.split(',') : only ? [only] : ['parana', 'morocco'];
const PORT = 5199;
const url = `http://localhost:${PORT}`;

async function up() { try { return (await fetch(url)).ok; } catch { return false; } }

let vite = null;
// npx starts vite as a grandchild, so kill the whole process group
const killVite = () => { try { if (vite) process.kill(-vite.pid); } catch { /* already gone */ } };
if (!(await up())) {
  vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore', detached: true });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await up())) { killVite(); throw new Error('vite did not start'); }
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  for (const variant of variants) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { console.log(`[${variant}] console ${m.type()}: ${m.text()}`); if (m.type() === 'error') failed = true; } });
    page.on('pageerror', (e) => { console.log(`[${variant}] page error: ${e.message}`); failed = true; });
    await page.goto(`${url}/?auto=1&${presets ? 'preset' : 'test'}=${variant}&offscreen=1&scale=${scale}${water ? '&water=1' : ''}`);
    await page.waitForFunction(() => window.__geode, null, { timeout: presets ? 15 * 60_000 : 60_000 });
    await page.evaluate(() => window.__geode.ready);
    if (presets) console.log(variant, 'crystals', JSON.stringify(await page.evaluate(() => window.__geode.crystalStats())));
    for (const view of views) {
      await page.evaluate(({ view }) => {
        const g = window.__geode;
        if (view === 'exterior') { g.crack(null); g.setCamera('exterior'); }
        else if (view === 'cut-face') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'saw'); g.setCamera('cut-face'); }
        else if (view === 'halves') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'crack'); g.setCamera('halves'); }
        else if (view === 'halves-saw') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'saw'); g.setCamera('halves'); }
        else if (view === 'closeup') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'saw'); g.setCamera('closeup'); }
        else if (view === 'water-cutaway') { g.crack({ normal: [0, 1, 0], offset: 0 }, 'saw', { open: 0, keep: 'B', water: true }); g.setCamera({ yaw: 0.5, pitch: 1.0, distance: 14, target: [0, -0.5, 0], fovDeg: 35 }); }
        else if (view === 'crack-face') { g.crack({ normal: [1, 0, 0], offset: 0 }, 'crack'); g.setCamera('cut-face'); }
      }, { view });
      const file = join(outDir, `${variant}${water ? '-water' : ''}-${view}${tag ? '-' + tag : ''}.png`);
      const dataUrl = await page.evaluate(() => window.__geode.screenshot());
      writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
      const m = await page.evaluate(() => window.__geode.metrics(20));
      console.log(`${variant}${water ? '+water' : ''} ${view.padEnd(10)} ${m.canvas.join('x')} scale ${m.scale}: frame mean ${m.frameMs.toFixed(2)} ms, median ${m.frameMedianMs.toFixed(2)} ms, p95 ${m.frameP95Ms.toFixed(2)} ms -> ${file}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  killVite();
}
if (failed) process.exitCode = 1;
