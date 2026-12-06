// Headless captures of the enhydro water (tilt and drain), offscreen frames read back from the GPU. Runs the enhydro-agate
// preset to the end, then writes PNGs to hillclimb/runs/enhydro/ (gitignored) and prints the water numbers.
//
//   node scripts/enhydro-check.mjs [--only tilt,drain] [--bubble 0.08] [--size 960x640] [--scale 0.75] [--port 5198]
// tilt:  a cut-away window facing the camera (far half kept), the geode tilted to a few angles; the bubble is the untinted part.
// drain: a vertical saw cut (water line drops after the hold, then runs out) and a horizontal one (the lower half is a bowl
//        lying cut face up and keeps its water). The drain clock is stepped by hand (stepWater), so the frames are reproducible.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'hillclimb', 'runs', 'enhydro');
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const only = opt('only', 'tilt,drain').split(',');
const bubble = opt('bubble', null);
const [W, H] = opt('size', '960x640').split('x').map(Number);
const scale = Number(opt('scale', 0.75));
const PORT = Number(opt('port', 5198));

const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { console.log('console', m.type(), m.text()); if (m.type() === 'error') failed = true; } });
  page.on('pageerror', (e) => { console.log('page error', e.message); failed = true; });
  await page.goto(`http://localhost:${PORT}/?auto=1&preset=enhydro-agate&offscreen=1&scale=${scale}`);
  await page.waitForFunction(() => window.__geode, null, { timeout: 5 * 60_000 });
  await page.evaluate(() => window.__geode.ready);
  const shot = async (name) => {
    const url = await page.evaluate(() => window.__geode.screenshot());
    const file = join(out, `${name}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file);
  };
  console.log(JSON.stringify(await page.evaluate((b) => window.__geode.waterInfo(b), bubble === null ? null : Number(bubble))));
  if (only.includes('tilt')) {
    await page.evaluate(() => {
      const g = window.__geode;
      g.crack({ normal: [0, 0, 1], offset: 0 }, 'saw', { open: 0, keep: 'B', water: true });
      g.setCamera({ yaw: 0, pitch: 0, distance: 24, target: [0, 0, 0], fovDeg: 35 });
    });
    for (const [name, ax, az] of [['tilt-level', 0, 0], ['tilt-a', 0, 0.6], ['tilt-b', 0, -1.2], ['tilt-c', 0, 2.4]]) {
      await page.evaluate(([x, z]) => window.__geode.tilt(x, z), [ax, az]);
      await shot(name);
    }
  }
  if (only.includes('drain')) {
    await page.evaluate(() => window.__geode.tilt(0, 0));
    const cases = [
      ['vert', [-1, 0, 0], { yaw: Math.PI / 2, pitch: 0.12, distance: 24 }, [0, 1.0, 2.0, 3.5, 8]],
      ['bowl', [0, -1, 0], { yaw: 0.3, pitch: 1.0, distance: 24 }, [0, 8]],
    ];
    for (const [tag, normal, cam, times] of cases) {
      await page.evaluate(([n, c]) => {
        const g = window.__geode;
        g.crack({ normal: n, offset: 0 }, 'saw', { open: 0, keep: 'A', water: 'drain' }); // A: the half on the negative side of the +x / +y axis
        g.setCamera({ ...c, target: [0, 0, 0], fovDeg: 35 });
      }, [normal, cam]);
      let t = 0;
      for (const at of times) {
        await page.evaluate((d) => window.__geode.stepWater(d), at - t);
        t = at;
        await shot(`drain-${tag}-t${String(at).replace('.', '_')}`);
        console.log(JSON.stringify((await page.evaluate(() => window.__geode.waterInfo())).drain));
      }
    }
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
