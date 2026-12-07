// Compare images with the geode feature distance.
// usage: node hillclimb/compare.mjs <target> <candidate>... [--crop x0,y0,x1,y1] [--json] [--legacy] [--masks DIR]
//                                   [--old-metric] [--weights JSON]
// A file may carry its own crop as file.png@x0,y0,x1,y1 (fractions of width and height).
// Prints the distance of each candidate to the target (lower is closer).
// Only the specimen is compared: a photo with a polygon mask in hillclimb/masks/<name>.json (or DIR/<name>.json) uses it,
// any other image is taken as a render on a flat background (everything connected to the border and as dark as it is
// background). --legacy is the old whole-image rule (pixels unlike the border colour).
// --old-metric scores without the local colour terms (palette, local) and with the old weights: the numbers of the tables
// made before they existed. --weights '{"palette":2,"lum":1}' overrides single weights of the current (or old) set.
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const json = args.includes('--json');
const cropIdx = args.indexOf('--crop');
const crop = cropIdx >= 0 ? args[cropIdx + 1].split(',').map(Number) : undefined;
const legacy = args.includes('--legacy');
const oldMetric = args.includes('--old-metric');
const wIdx = args.indexOf('--weights');
const userWeights = wIdx >= 0 ? JSON.parse(args[wIdx + 1]) : {};
const masksIdx = args.indexOf('--masks');
const masksDir = masksIdx >= 0 ? args[masksIdx + 1] : fileURLToPath(new URL('./masks/', import.meta.url));
const files = args.filter((a, i) => !a.startsWith('--') && (cropIdx < 0 || i !== cropIdx + 1) && (masksIdx < 0 || i !== masksIdx + 1) && (wIdx < 0 || i !== wIdx + 1));
if (files.length < 2) { console.error('usage: compare.mjs <target> <candidate>...'); process.exit(2); }

const splitCrop = (f) => { const [file, c] = f.split('@'); return { file, crop: c ? c.split(',').map(Number) : crop }; };
const toDataUrl = (f) => `data:image/${extname(f).slice(1).replace('jpg', 'jpeg')};base64,${readFileSync(f).toString('base64')}`;

export async function withFeaturePage(fn) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: readFileSync(new URL('./imageFeatures.js', import.meta.url), 'utf8') });
    return await fn(page);
  } finally { await browser.close(); }
}

const results = await withFeaturePage(async (page) => {
  return page.evaluate(async ({ target, cands, oldMetric, userWeights }) => {
    const weights = { ...(oldMetric ? geodeWeights.OLD_WEIGHTS : {}), ...userWeights };
    const ft = await geodeFeatures(target.url, target);
    const out = [];
    for (const c of cands) { const fc = await geodeFeatures(c.url, c); out.push({ file: c.label, ...geodeDistance(ft, fc, weights) }); }
    return out;
  }, { target: entry(files[0]), cands: files.slice(1).map(entry), oldMetric, userWeights });
});
function entry(f) {
  const { file, crop } = splitCrop(f);
  const maskFile = join(masksDir, basename(file, extname(file)) + '.json');
  const mask = !legacy && existsSync(maskFile) ? JSON.parse(readFileSync(maskFile, 'utf8')) : undefined;
  return { label: f, url: toDataUrl(file), crop, mask, auto: !legacy && !mask ? 'flood' : undefined };
}

if (json) console.log(JSON.stringify(results, null, 2));
else for (const r of results.sort((a, b) => a.total - b.total)) console.log(r.total.toFixed(3), r.file, Object.entries(r.terms).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' '));
