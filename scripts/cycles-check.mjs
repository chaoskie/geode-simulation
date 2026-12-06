// Renders the web frame of an exported state (the geode a Cycles reference was built from) and scores it against the
// Cycles frame presented the web's way (-webtm.png). The state is loaded with `?import=`, the inverse of exportState(),
// so a later simulation change does not move the geometry. docs/blender-reference.md, hillclimb/log-look.md "Cycles match".
//
//   node scripts/cycles-check.mjs [--preset parana-amethyst,moroccan-agate] [--tag name] [--size 1280x720] [--set sparkle:0.5,exposure:1.2] [--port 5243]
//   --set overrides numeric look knobs after the look stored in the export
//
// Reads hillclimb/runs/export/<preset>-seed1/ and hillclimb/runs/blender/<preset>[-<size>]-webtm.png, writes
// hillclimb/runs/cycles/<tag>/<preset>-<size>.png, prints the compare.mjs distance and the frame time (gpuMs).
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const presets = opt('preset', 'parana-amethyst,moroccan-agate').split(',');
const tag = opt('tag', 'latest');
const sizeArg = opt('size', '1280x720');
const [W, H] = sizeArg.split('x').map(Number);
const setQ = opt('set', '') ? `&set=${opt('set', '')}` : '';
const PORT = Number(opt('port', 5243));
const outDir = join(root, 'hillclimb', 'runs', 'cycles', tag);
mkdirSync(outDir, { recursive: true });

const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true, host: '127.0.0.1' } });
await server.listen();
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
const rows = [];
try {
  for (const preset of presets) {
    const t0 = performance.now();
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') { console.log(`[${preset}] console error: ${m.text()}`); failed = true; } });
    page.on('pageerror', (e) => { console.log(`[${preset}] page error: ${e.message}`); failed = true; });
    await page.goto(`http://127.0.0.1:${PORT}/?import=${preset}-seed1&offscreen=1&scale=1${setQ}`);
    await page.waitForFunction(() => window.__geode, null, { timeout: 20 * 60_000 });
    await page.evaluate(() => window.__geode.ready);
    await page.evaluate(() => window.__geode.renderNow());
    const dataUrl = await page.evaluate(() => window.__geode.screenshot());
    const file = join(outDir, `${preset}-${sizeArg}.png`);
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    const m = await page.evaluate(() => window.__geode.metrics(20));
    const suffix = sizeArg === '1280x720' ? '' : `-${sizeArg}`;
    const cycles = join(root, 'hillclimb', 'runs', 'blender', `${preset}${suffix}-webtm.png`);
    const exported = join(root, 'hillclimb', 'runs', 'export', `${preset}-seed1`, `web-${sizeArg}.png`);
    const dist = (target, cand) => {
      if (!existsSync(target)) return null;
      const out = execFileSync('node', [join(root, 'hillclimb', 'compare.mjs'), target, cand, '--json'], { encoding: 'utf8' });
      return JSON.parse(out)[0];
    };
    const c = dist(cycles, file), e = dist(exported, file);
    rows.push({ preset, cycles: c?.total, cyclesTerms: c?.terms, vsExport: e?.total, gpuMs: m.gpuMedianMs, frameMs: m.frameMedianMs, compileS: (performance.now() - t0) / 1000, file });
    console.log(`${preset} ${sizeArg}: Cycles ${c?.total?.toFixed(4)} (${Object.entries(c?.terms ?? {}).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' ')}), vs web export ${e?.total?.toFixed(4)}, gpu ${m.gpuMedianMs?.toFixed?.(2)} ms, frame ${m.frameMedianMs.toFixed(2)} ms, ${((performance.now() - t0) / 1000).toFixed(0)} s -> ${file}`);
    await page.close();
  }
  writeFileSync(join(outDir, 'scores.json'), JSON.stringify(rows, null, 2));
} finally {
  await browser.close();
  await server.close();
}
if (failed) process.exitCode = 1;
