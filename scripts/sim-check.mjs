// Runs the simulation headless on the GPU for each preset and writes PNG sections to hillclimb/runs/sim/.
// Usage: node scripts/sim-check.mjs [preset ...] [--n 128] [--seed 1] [--snap 0.4,0.7] [--p.key=value ...] [--dur 1,0.8,...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const presets = [];
const opts = { n: '128', seed: '1', snap: '', out: join(root, 'hillclimb', 'runs', 'sim'), tag: '', port: '5210' };
const extra = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--n') opts.n = args[++i];
  else if (a === '--seed') opts.seed = args[++i];
  else if (a === '--snap') opts.snap = args[++i];
  else if (a === '--out') opts.out = args[++i];
  else if (a === '--tag') opts.tag = args[++i];
  else if (a === '--port') opts.port = args[++i];
  else if (a.startsWith('--p.')) extra.push(a.slice(2));
  else if (a === '--dur') extra.push(`dur=${args[++i]}`);
  else presets.push(a);
}
if (presets.length === 0) presets.push('parana-amethyst', 'moroccan-agate', 'quartz-geode', 'enhydro-agate');
mkdirSync(opts.out, { recursive: true });

// Another dev server may already hold 5199 (the app), so take the next free port from 5210.
const server = await createServer({ root, logLevel: 'error', server: { port: Number(opts.port), strictPort: false } });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  for (const id of presets) {
    const page = await browser.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`  [page ${m.type()}]`, m.text().slice(0, 400)); });
    page.on('pageerror', (e) => console.log('  [pageerror]', String(e).slice(0, 400)));
    const q = new URLSearchParams({ preset: id, n: opts.n, seed: opts.seed, snap: opts.snap });
    for (const e of extra) { const [k, v] = e.split('='); q.set(k, v); }
    await page.goto(`${base}/sim-check.html?${q}`);
    await page.waitForFunction(() => window.__simResult !== undefined, null, { timeout: 15 * 60_000, polling: 500 });
    const r = await page.evaluate(() => window.__simResult);
    await page.close();
    if (r.error) { console.log(`${id}: ERROR\n${r.error}`); failed = true; continue; }
    const m = r.metrics;
    console.log(`\n== ${id} n=${r.n} seed=${r.seed} hash=${r.hash}: ${(r.runMs / 1000).toFixed(1)} s for ${r.steps} steps (${r.msPerStep.toFixed(2)} ms/step)`);
    for (const l of r.stageLog) console.log('   ' + l);
    console.log(`   end: ${m.endMode}, sealed=${m.sealed}, mean wall permeability ${m.meanWallPermeability.toFixed(3)}, water fraction ${m.enhydroWaterFraction.toFixed(3)}`);
    console.log(`   fill ${(m.fillFraction * 100).toFixed(1)} % of ${m.cavityVolumeCm3.toFixed(0)} cm3, rim ${m.rimThicknessCm.toFixed(2)} cm (max ${m.rimThicknessMaxCm.toFixed(2)})`);
    console.log(`   crystals: nucleated ${m.crystalsNucleated}, alive ${m.crystalsAlive}, surviving ${m.crystalsSurviving} (exposed ${m.crystalsExposed}), length mean ${m.meanCrystalLengthCm.toFixed(2)} cm, max ${m.maxCrystalLengthCm.toFixed(2)} cm, surviving prism width cm p10/p50/p90 ${m.crystalWidthCm.map((v) => v.toFixed(2)).join('/')} (spread p90/p10 ${m.crystalSizeSpread.toFixed(2)})`);
    console.log('   volumes cm3: ' + Object.entries(m.volumesCm3).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', '));
    console.log('   distinct crystals per 1 cm shell (r from centre): ' + r.shells.map((s) => `${s.rCm.toFixed(1)}:${s.crystals}`).join(' '));
    if (r.star) console.log(`   star: coreLobes ${r.star.coreLobes.toFixed(2)} (cuts x/y/z ${r.star.lobesPerCut.join('/')}), crackFraction ${r.star.crackFraction.toFixed(4)}`);
    const cs = r.crystalStats;
    console.log(`   quartz cells ${cs.quartzCells}, without crystal id ${cs.unclaimedQuartz}; alive quartz crystals ${cs.alive} (under 8 cells: ${cs.tiny}), prism width cm p10/p50/p90/max ${cs.widthCm.map((v) => v.toFixed(2)).join('/')}, histogram per 0.25 cm: ${cs.widthHist.join(' ')}`);
    console.log(`   iron record of alive crystals, ppm p10/p50/p90: core ${cs.feCore.map((v) => v.toFixed(0)).join('/')}, front ${cs.feFront.map((v) => v.toFixed(0)).join('/')}, mean ${cs.feMean.map((v) => v.toFixed(0)).join('/')}`);
    console.log(`   visible quartz surface cells by front Fe (under 10 / 10 to 20 / over 20 ppm): all ${cs.surfaceFe.join(' / ')}, floor quarter ${cs.floorSurfaceFe.join(' / ')}`);
    const pr = r.profile;
    console.log(`   radial profile (median of ${pr.rays} rays, wall ${pr.wallCm.toFixed(2)} cm): ` + Object.entries(pr.cm).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toFixed(2)} cm (${(pr.share[k] * 100).toFixed(0)} %)`).join(', '));
    console.log('   per stage cm: ' + pr.stageCm.map((v) => v.toFixed(2)).join(' / '));
    if (r.stageVolume) console.log('   stage deposit as share of the cavity, volume: ' + r.stageVolume.volume.map((v) => v.toFixed(3)).join(' / ') + '; central vertical section: ' + r.stageVolume.section.map((v) => v.toFixed(3)).join(' / '));
    if (r.floorBias) console.log('   floor bias per stage (layer cells on older solid below vs under older solid above, -1..1): ' + r.floorBias.map((v) => (v == null ? '-' : v.toFixed(2))).join(' / '));
    for (const [name, url] of Object.entries(r.images)) {
      const file = join(opts.out, `${id}${opts.tag}-${name}.png`);
      writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      console.log('   wrote', file);
    }
    writeFileSync(join(opts.out, `${id}${opts.tag}-metrics.json`), JSON.stringify({ ...r, images: undefined }, null, 1));
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
