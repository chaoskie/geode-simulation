// Live growth measurement (headless, offscreen frames): steps per second, frames per second and the cost of a growth frame's
// parts. Starts vite in this process on its own port and stops it afterwards.
//
//   node scripts/live-check.mjs [--preset parana-amethyst] [--size 1280x720] [--scale 1] [--port 5251]
//                               [--modes profile,live,ui] [--fractions 0.1,0.5,0.9] [--max-seconds 300]
//
// profile  ?preset=..&run=0: at each fraction of the timeline, ms per step, distance field rebuild and band statistics with the
//          GPU otherwise idle (window.__geode.profileGrowth), plus the scene pass GPU time (timestamp queries) for the
//          exterior and for the cut-away the growth screen draws.
// live     ?preset=..&live=1 (the app shell's growth loop): wall time to the end of the timeline, steps/s and frames/s.
// ui       the interface's growth screen at maximum speed: the same counters over the growing phase.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const preset = opt('preset', 'parana-amethyst');
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const scale = Number(opt('scale', 1));
const PORT = Number(opt('port', 5251));
const modes = opt('modes', 'profile,live,ui').split(',');
const fractions = opt('fractions', '0.1,0.5,0.9').split(',').map(Number);
const maxSeconds = Number(opt('max-seconds', 300));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const f1 = (v) => (v == null ? 'n/a' : v.toFixed(2));

const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
const base = `http://localhost:${PORT}`;
let failed = false;
const open = async (query) => {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error') { console.log('console error:', m.text()); failed = true; } });
  page.on('pageerror', (e) => { console.log('page error:', e.message); failed = true; });
  await page.goto(`${base}/?${query}&offscreen=1&scale=${scale}`);
  return page;
};
const rate = (a, b) => {
  const s = (b.t - a.t) / 1000;
  return `${((b.steps - a.steps) / s).toFixed(1)} steps/s, ${((b.frames - a.frames) / s).toFixed(1)} fps, ${b.dfBuilds - a.dfBuilds} distance field builds in ${s.toFixed(1)} s`;
};

try {
  console.log(`${preset} ${W}x${H} scale ${scale}`);
  if (modes.includes('profile')) {
    const page = await open(`auto=1&preset=${preset}&run=0`);
    await page.waitForFunction(() => window.__geode, null, { timeout: 120_000 });
    await page.evaluate(() => window.__geode.ready);
    for (const f of fractions) {
      await page.evaluate((f) => window.__geode.advance(f), f);
      const p = await page.evaluate(() => window.__geode.profileGrowth(8));
      await page.evaluate(() => { const g = window.__geode; g.crack(null); g.setCamera('exterior'); });
      const ext = await page.evaluate(() => window.__geode.metrics(10));
      await page.evaluate(() => { const g = window.__geode; g.crack({ normal: [0, 0, 1], offset: 0 }, 'saw', { open: 0, keep: 'B', water: true }); g.setCamera({ yaw: 0.6, pitch: 0.3 }); });
      const cut = await page.evaluate(() => window.__geode.metrics(10));
      console.log(`profile at ${(p.fraction * 100).toFixed(0)}%: step ${f1(p.stepMs)} ms, distance field ${f1(p.dfMs)} ms, band stats ${f1(p.statsMs)} ms; scene GPU median exterior ${f1(ext.gpuMedianMs)} ms, cut-away ${f1(cut.gpuMedianMs)} ms`);
      await page.evaluate(() => window.__geode.crack(null));
    }
    await page.close();
  }
  if (modes.includes('live')) {
    const page = await open(`auto=1&preset=${preset}&live=1`);
    await page.waitForFunction(() => window.__geode, null, { timeout: 120_000 });
    const first = await page.evaluate(() => window.__geode.liveStats());
    let last = first;
    const t0 = Date.now();
    while (!last.done && Date.now() - t0 < maxSeconds * 1000) { await wait(1000); last = await page.evaluate(() => window.__geode.liveStats()); }
    console.log(`live: ${last.steps}/${last.totalSteps} steps, ${rate(first, last)}${last.done ? '' : ' (stopped before the end)'}`);
    await page.close();
  }
  if (modes.includes('ui')) {
    const page = await open(`start=${preset}`);
    await page.waitForFunction(() => document.getElementById('ui')?.dataset.phase === 'growing', null, { timeout: 180_000 });
    await page.waitForFunction(() => window.__geode?.liveStats().totalSteps > 0, null, { timeout: 60_000 });
    await page.locator('#speed').evaluate((el) => { el.value = el.max; el.dispatchEvent(new Event('input', { bubbles: true })); });
    const first = await page.evaluate(() => window.__geode.liveStats());
    let last = first;
    const t0 = Date.now();
    while (!last.done && Date.now() - t0 < maxSeconds * 1000) { await wait(1000); last = await page.evaluate(() => window.__geode.liveStats()); }
    console.log(`ui growth screen: ${last.steps - first.steps}/${last.totalSteps} steps, ${rate(first, last)}${last.done ? '' : ' (stopped before the end)'}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
