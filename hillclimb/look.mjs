// Look loop harness: renders presets with the real simulation (fixed seed) at views framed like the target photos,
// crops render and targets consistently and scores them with the features of imageFeatures.js (same as compare.mjs).
//
//   node hillclimb/look.mjs [--photos DIR] [--preset parana-amethyst,moroccan-agate,quartz-geode] [--tag name]
//                           [--score-only] [--port 5241] [--json] [--legacy] [--look-set JSON] [--stage-set JSON]
//                           [--old-metric] [--weights JSON]
//
// Scoring compares only the specimen: photos through their polygon mask (hillclimb/masks/<ref>.json, every photo used
// below needs one), renders through the flat background (everything connected to the image border and as dark as it).
// --legacy scores the whole image the old way (no masks), for comparison with older tables in log-look.md.
// --look-set '{"septarian":{"calciteMilk":0.6}}' overrides look knobs of the page's LOOKS table before rendering (numbers,
// arrays and one level of nested objects such as fibrous), to try a variant without editing src/.
// --stage-set '{"septarian":{"0":{"fePpm":[40,110]}}}' replaces the track of a stage of a preset (stage index, track name, from and to
// of a linear ramp), re-runs the simulation with it and then renders; the preset object is patched in the page only.
// The distance has two local colour terms besides the global ones (palette: EMD of k dominant Lab colours; local: mean Lab per
// cell of a polar grid around the specimen centre, see hillclimb/README.md). --old-metric drops them and uses the old weights, which
// reproduces every table made before them (written to scores-oldmetric.json); --weights '{"palette":2,"lum":1}' overrides single weights.
// Overlays of every compared pair (crop, mask outside tinted magenta) go to <tag>/overlays/ for checking the masks by eye.
//
// Renders go to hillclimb/runs/look/<tag>/ (gitignored); the score table is printed and written to scores.json there.
// The photos are local only (reference/photos/ is gitignored); pass --photos when they live elsewhere.
// Vite always runs in this process on its own port, so a dev server of another checkout is never used by mistake.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, extname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const photos = opt('photos', join(root, 'reference', 'photos'));
const tag = opt('tag', 'latest');
const outDir = join(root, 'hillclimb', 'runs', 'look', tag);
const scoreOnly = args.includes('--score-only');
const legacy = args.includes('--legacy');
const oldMetric = args.includes('--old-metric');
const userWeights = JSON.parse(opt('weights', '{}'));
const lookSet = JSON.parse(opt('look-set', '{}'));
const stageSet = JSON.parse(opt('stage-set', '{}'));
const masksDir = join(root, 'hillclimb', 'masks');
const PORT = Number(opt('port', 5241));
const SEED = 1;
const [W, H] = [1200, 900];
mkdirSync(outDir, { recursive: true });

// Views. `crack` opens along the x = 0 plane; the camera is a look-at in cm from the grid centre.
// halves: both broken halves face on, side by side (ref-01). face: one broken half face on (ref-31, ref-02, ref-16).
// saw: one sawn half face on (ref-12). druse: a close, slightly oblique look into one half (ref-23, ref-11 cavities).
const VIEWS = {
  halves: { crack: 'crack', cam: 'halves' },
  face: { crack: 'crack', cam: 'cut-face' },
  saw: { crack: 'saw', cam: 'cut-face' },
  druse: { crack: 'crack', cam: 'closeup' },
  exterior: { crack: null, cam: 'exterior' },
};

// Targets per preset: [view, render crop, photo, photo crop, weight]. Crops are fractions x0,y0,x1,y1.
// FACE keeps the half facing the camera and drops the other half, which enters the frame on the right.
const FACE = [0.15, 0.05, 0.8, 0.95];
const L01 = [0.04, 0.14, 0.52, 0.76], R01 = [0.5, 0.14, 0.98, 0.76];
const TARGETS = {
  'parana-amethyst': [
    ['halves', 'left', 'ref-01.png', L01, 1],
    ['halves', 'right', 'ref-01.png', R01, 1],
    ['face', FACE, 'ref-01.png', L01, 1],
    ['druse', [0.18, 0.02, 0.88, 0.62], 'ref-23.png', [0.2, 0.36, 0.86, 0.98], 0.5],
    ['druse', [0.1, 0.0, 0.95, 0.7], 'ref-11.png', [0.43, 0.25, 0.68, 0.43], 0.5],
  ],
  'moroccan-agate': [
    ['face', FACE, 'ref-31.png', null, 1],
    ['saw', FACE, 'ref-12.png', null, 0.5],
  ],
  'quartz-geode': [
    ['face', FACE, 'ref-02.png', [0.05, 0.02, 0.97, 0.47], 1],
    ['face', FACE, 'ref-16.png', [0.02, 0.0, 0.96, 0.98], 1],
  ],
};
TARGETS.thunderegg = [
  ['face', FACE, 'ref-26.png', null, 1],
  ['saw', FACE, 'ref-30.png', [0.08, 0.0, 0.55, 1.0], 1],
];
TARGETS.keokuk = [
  ['face', FACE, 'ref-16.png', [0.02, 0.0, 0.96, 0.98], 1],
  ['face', FACE, 'ref-19.png', null, 0.5],
  ['exterior', null, 'ref-13.png', [0.3, 0.35, 0.7, 0.7], 0.5],
];
TARGETS.septarian = [
  ['face', FACE, 'ref-38.png', null, 1],
  ['face', FACE, 'ref-32.png', null, 0.5],
];
TARGETS.celestine = [
  ['face', FACE, 'ref-14.png', [0.03, 0.24, 0.95, 0.82], 1],
];
// Openly licensed replacement photos (Wikimedia Commons; authors, licences and URLs in SOURCES.md next to the photos, local only):
// `--photo-set web --photos <dir>` scores against these instead of the ref-NN photos. Scores are not comparable with the ref-NN set.
const TARGETS_WEB = {
  thunderegg: [
    ['face', FACE, 'web-thunderegg-star-01.png', null, 0.5],
    ['face', FACE, 'web-thunderegg-star-02.png', null, 0.5],
    ['saw', FACE, 'web-thunderegg-flat-01.png', null, 1],
    ['saw', FACE, 'web-thunderegg-flat-02.png', null, 0.5],
    ['saw', FACE, 'web-thunderegg-flat-03.png', null, 1],
    ['saw', FACE, 'web-thunderegg-flat-04.png', null, 1],
  ],
  'parana-amethyst': [
    ['face', FACE, 'web-parana-01.png', [0.05, 0.1, 1.0, 1.0], 1],
  ],
};
if (opt('photo-set', 'ref') === 'web') { for (const k of Object.keys(TARGETS)) delete TARGETS[k]; Object.assign(TARGETS, TARGETS_WEB); }
const presets = opt('preset', Object.keys(TARGETS).join(',')).split(',');

async function up(url) { try { return (await fetch(url)).ok; } catch { return false; } }

async function render() {
  const url = `http://localhost:${PORT}`;
  if (await up(url)) throw new Error(`port ${PORT} is taken, pass --port`);
  const server = await createServer({ root, logLevel: 'error', server: { port: PORT, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
  });
  const info = {};
  try {
    for (const preset of presets) {
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => console.log(`[${preset}] page error: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') console.log(`[${preset}] console: ${m.text()}`); });
      const t0 = Date.now();
      await page.goto(`${url}/?auto=1&preset=${preset}&seed=${SEED}&offscreen=1&scale=1`);
      await page.waitForFunction(() => window.__geode, null, { timeout: 20 * 60_000 });
      await page.evaluate(() => window.__geode.ready);
      if (stageSet[preset]) {
        await page.evaluate(async ({ preset, set }) => {
          const { getPreset } = await import('/src/sim/presets/index.ts');
          const p = getPreset(preset);
          for (const [idx, tracks] of Object.entries(set)) for (const [track, [from, to]] of Object.entries(tracks)) p.stages[Number(idx)][track] = { pts: [[0, from], [1, to]], src: 'look.mjs --stage-set' };
          await window.__geode.load(preset, 1);
          await window.__geode.runToEnd();
        }, { preset, set: stageSet[preset] });
      }
      if (Object.keys(lookSet).length) {
        // the renderer holds the objects of the LOOKS table of this module instance, so patching them in place is enough
        await page.evaluate(async (set) => {
          const { LOOKS } = await import('/src/render/look.ts');
          for (const [name, knobs] of Object.entries(set)) {
            if (!LOOKS[name]) throw new Error(`no look ${name}`);
            for (const [k, v] of Object.entries(knobs)) LOOKS[name][k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...LOOKS[name][k], ...v } : v;
          }
        }, lookSet);
      }
      info[preset] = { stageSet: stageSet[preset], simSeconds: (Date.now() - t0) / 1000, crystals: await page.evaluate(() => window.__geode.crystalStats()) };
      const views = [...new Set(TARGETS[preset].map((t) => t[0]))];
      for (const view of views) {
        const v = VIEWS[view];
        await page.evaluate(({ v }) => { const g = window.__geode; if (v.crack) g.crack({ normal: [1, 0, 0], offset: 0 }, v.crack); else g.crack(null); g.setCamera(v.cam); }, { v });
        await page.evaluate(() => window.__geode.renderNow());
        const dataUrl = await page.evaluate(() => window.__geode.screenshot());
        writeFileSync(join(outDir, `${preset}-${view}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
      }
      console.log(`${preset}: rendered ${views.join(', ')} in ${info[preset].simSeconds.toFixed(0)} s`);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  return info;
}

const toDataUrl = (f) => `data:image/${extname(f).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(f).toString('base64')}`;

function photoMask(photo) {
  const f = join(masksDir, `${photo.replace(/\.[^.]+$/, '')}.json`);
  if (!existsSync(f)) throw new Error(`no mask for ${photo}: expected ${f} (see hillclimb/README.md, Specimen masks), or pass --legacy`);
  return JSON.parse(readFileSync(f, 'utf8'));
}

async function score() {
  const pairs = [];
  for (const preset of presets) for (const [view, rc, photo, pc, w] of TARGETS[preset]) {
    const file = join(outDir, `${preset}-${view}.png`);
    if (!existsSync(file)) throw new Error(`missing render ${file}`);
    // a half of the halves view is located from the render itself (left or right of the image centre)
    const rcrop = rc === 'left' ? [0, 0, 0.5, 1] : rc === 'right' ? [0.5, 0, 1, 1] : rc ?? undefined;
    const a = { url: toDataUrl(join(photos, photo)), crop: pc ?? undefined };
    const b = { url: toDataUrl(file), crop: rcrop };
    if (!legacy) { a.mask = photoMask(photo); b.auto = 'flood'; }
    pairs.push({ preset, view, photo, w, a, b, tag: `${preset}-${view}-${photo.replace(/\.[^.]+$/, '')}${rc === 'left' || rc === 'right' ? '-' + rc : ''}` });
  }
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: readFileSync(new URL('./imageFeatures.js', import.meta.url), 'utf8') });
    const res = await page.evaluate(async ({ pairs, debug, oldMetric, userWeights }) => {
      const weights = { ...(oldMetric ? geodeWeights.OLD_WEIGHTS : {}), ...userWeights };
      const out = [];
      for (const p of pairs) {
        const fa = await geodeFeatures(p.a.url, { ...p.a, debug });
        const fb = await geodeFeatures(p.b.url, { ...p.b, debug });
        out.push({ ...geodeDistance(fa, fb, weights), coverage: [fa.coverage, fb.coverage], pngs: [fa.debugPng, fb.debugPng] });
      }
      return out;
    }, { pairs: pairs.map(({ a, b }) => ({ a, b })), debug: !legacy, oldMetric, userWeights });
    const ovDir = join(outDir, 'overlays');
    if (!legacy) {
      mkdirSync(ovDir, { recursive: true });
      pairs.forEach((p, i) => res[i].pngs.forEach((png, k) => writeFileSync(join(ovDir, `${p.tag}-${k ? 'render' : 'photo'}.png`), Buffer.from(png.split(',')[1], 'base64'))));
    }
    return pairs.map((p, i) => ({ preset: p.preset, view: p.view, photo: p.photo, w: p.w, coverage: res[i].coverage, total: res[i].total, terms: res[i].terms }));
  } finally { await browser.close(); }
}

const info = scoreOnly ? null : await render();
const rows = await score();
const perPreset = {};
for (const r of rows) { const a = (perPreset[r.preset] ??= { sum: 0, w: 0 }); a.sum += r.total * r.w; a.w += r.w; }
const summary = Object.fromEntries(Object.entries(perPreset).map(([k, v]) => [k, v.sum / v.w]));
for (const r of rows) console.log(`${r.preset.padEnd(16)} ${r.view.padEnd(7)} ${r.photo} ${r.total.toFixed(3)}  ${legacy ? '' : `cov ${r.coverage.map((c) => c.toFixed(2)).join('/')}  `}${Object.entries(r.terms).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' ')}`);
for (const [k, v] of Object.entries(summary)) console.log(`DIST ${k} ${v.toFixed(4)}`);
const scoresFile = `scores${legacy ? '-legacy' : ''}${oldMetric ? '-oldmetric' : ''}.json`;
writeFileSync(join(outDir, scoresFile), JSON.stringify({ tag, seed: SEED, scoring: legacy ? 'legacy' : 'masked', metric: oldMetric ? 'old' : 'local-colour', userWeights, lookSet, summary, rows, info }, null, 2));
if (args.includes('--json')) console.log(JSON.stringify(summary));
