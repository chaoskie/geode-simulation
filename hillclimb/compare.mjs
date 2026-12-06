// Compare images with the geode feature distance.
// usage: node hillclimb/compare.mjs <target> <candidate>... [--crop x0,y0,x1,y1] [--json]
// A file may carry its own crop as file.png@x0,y0,x1,y1 (fractions of width and height).
// Prints the distance of each candidate to the target (lower is closer).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

const args = process.argv.slice(2);
const json = args.includes('--json');
const cropIdx = args.indexOf('--crop');
const crop = cropIdx >= 0 ? args[cropIdx + 1].split(',').map(Number) : undefined;
const files = args.filter((a, i) => !a.startsWith('--') && (cropIdx < 0 || i !== cropIdx + 1));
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
  return page.evaluate(async ({ target, cands }) => {
    const ft = await geodeFeatures(target.url, { crop: target.crop });
    const out = [];
    for (const c of cands) { const fc = await geodeFeatures(c.url, { crop: c.crop }); out.push({ file: c.label, ...geodeDistance(ft, fc) }); }
    return out;
  }, { target: entry(files[0]), cands: files.slice(1).map(entry) });
});
function entry(f) { const { file, crop } = splitCrop(f); return { label: f, url: toDataUrl(file), crop }; }

if (json) console.log(JSON.stringify(results, null, 2));
else for (const r of results.sort((a, b) => a.total - b.total)) console.log(r.total.toFixed(3), r.file, Object.entries(r.terms).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' '));
