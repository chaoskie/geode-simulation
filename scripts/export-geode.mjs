// Export a finished simulation for the offline Cycles reference (tools/blender/build_geode.py, docs/blender-reference.md).
// Runs a preset headless on the GPU to the end of its timeline, opens it in the web `halves` view (plane x = 0, book fully
// open) and writes hillclimb/runs/export/<preset>-seed<k>/ (gitignored):
//   manifest.json       grid, timeline length, crystal count, cut, halves transforms, camera, look, file list
//   cell.u32 born.f32   the grid (index x + n * (y + n * z)), little-endian
//   crystals.bin        crystal records 0..count, 16 words each (layout.ts), f32 and u32 words mixed
//   timeline.f32        TIMELINE_SAMPLES x 2 rows of rgba f32 (row 0 first)
//   web-<W>x<H>.png     the web renderer's frame of the same view at each size, for side-by-side comparison
//
//   node scripts/export-geode.mjs [--preset parana-amethyst,moroccan-agate] [--seed 1] [--style saw|crack]
//                                 [--sizes 1280x720,1920x1080]
// Starts its own vite server on a free port and stops it afterwards.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const presets = opt('preset', 'parana-amethyst,moroccan-agate').split(',');
const seed = Number(opt('seed', 1));
const style = opt('style', 'saw');
const sizes = opt('sizes', '1280x720,1920x1080').split(',').map((s) => s.split('x').map(Number));

const freePort = () => new Promise((res, rej) => {
  const s = netServer();
  s.once('error', rej);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); });
});

const port = await freePort();
const server = await createServer({ root, logLevel: 'error', server: { port, strictPort: true, host: '127.0.0.1' } });
await server.listen();
const url = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  for (const preset of presets) {
    const t0 = performance.now();
    const outDir = join(root, 'hillclimb', 'runs', 'export', `${preset}-seed${seed}`);
    mkdirSync(outDir, { recursive: true });
    const [W, H] = sizes[0];
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') { console.log(`[${preset}] console error: ${m.text()}`); failed = true; } });
    page.on('pageerror', (e) => { console.log(`[${preset}] page error: ${e.message}`); failed = true; });
    await page.goto(`${url}/?preset=${preset}&seed=${seed}&offscreen=1&scale=1&cut=${style}&view=halves`);
    await page.waitForFunction(() => window.__geode, null, { timeout: 20 * 60_000 });
    await page.evaluate(() => window.__geode.ready);
    const simSeconds = (performance.now() - t0) / 1000;

    const files = {};
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => window.__geode.setCamera('halves'));
      await page.evaluate(() => window.__geode.renderNow());
      const dataUrl = await page.evaluate(() => window.__geode.screenshot());
      const name = `web-${w}x${h}.png`;
      writeFileSync(join(outDir, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
      files[name] = name;
    }
    const frame = await page.evaluate(() => window.__geode.metrics(10));

    // The state, read at the first size (camera and canvas recorded with it), arrays sent as base64.
    await page.setViewportSize({ width: W, height: H });
    await page.evaluate(() => window.__geode.setCamera('halves'));
    await page.evaluate(() => window.__geode.renderNow());
    const st = await page.evaluate(async () => {
      const s = await window.__geode.exportState();
      const b64 = (buf) => {
        const u = new Uint8Array(buf);
        let out = '';
        for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        return btoa(out);
      };
      const arrays = {};
      for (const k of ['cell', 'born', 'crystals', 'timeline']) { arrays[k] = b64(s[k]); delete s[k]; }
      return { ...s, arrays };
    });
    const arrayFiles = { cell: 'cell.u32', born: 'born.f32', crystals: 'crystals.bin', timeline: 'timeline.f32' };
    for (const [k, f] of Object.entries(arrayFiles)) writeFileSync(join(outDir, f), Buffer.from(st.arrays[k], 'base64'));
    delete st.arrays;
    const crystals = await page.evaluate(() => window.__geode.crystalStats());
    const manifest = {
      format: 'geode-export/1',
      preset, seed, style, view: 'halves',
      created: new Date().toISOString(),
      ...st,
      arrays: arrayFiles,
      webRenders: files,
      webFrameMs: frame.frameMs,
      crystalStats: crystals,
      simMetrics: frame.sim,
      exportSeconds: (performance.now() - t0) / 1000,
      simSeconds,
      conventions: 'cm from the grid centre, +Y up; cell (x,y,z) centre at ((x+0.5)/n-0.5)*sizeCm; crystal local = quatRotateInv(q, gridPos - seed); see src/sim/layout.ts',
    };
    writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`${preset} seed ${seed}: grid ${st.grid.n}^3, ${st.crystalCount} crystals, simulated in ${simSeconds.toFixed(1)} s, web frame ${frame.frameMs.toFixed(1)} ms -> ${outDir}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
