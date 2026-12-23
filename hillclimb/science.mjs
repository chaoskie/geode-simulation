// Science hill climb (docs/design.md, "Hill climbing", loop 1): runs presets headless on the GPU with parameter
// overrides, scores the metrics against hillclimb/targets.json and does a coordinate search over the parameters that
// src/sim/params.ts marks `uncertain` (inside their min/max) plus each preset's stage durations (factor 0.5 to 2 of
// the preset value, presets.md: relative durations are sim choices) and the uncertain parameters a preset overrides.
//
// Usage:
//   node hillclimb/science.mjs                      climb (default 3 cycles, about 55 minutes budget), writes hillclimb/log.md
//   node hillclimb/science.mjs --cycles 6 --budget 55 --resume
//   node hillclimb/science.mjs --eval [--seeds 1,2,3] [--state baseline|current]   score one state, print per target
//   node hillclimb/science.mjs --cycles 1 --only a,b  climb only the named dimensions
//   node hillclimb/science.mjs --images             run the current state with section PNGs into hillclimb/runs/science/
// State (current values, step sizes, every iteration) is kept in hillclimb/runs/science-state.json (gitignored).
//
// Acceptance rule: a step on a global parameter is kept when the summed score of the presets it affects improves and no
// affected preset gets worse by more than 5 % of its own score (plus 0.002 absolute, so a preset at 0 may not move
// out of all its ranges). A per-preset parameter (stage duration, preset override) only affects that preset and is kept
// when that preset's score improves.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const flag = (name) => args.includes(`--${name}`);
const CYCLES = Number(opt('cycles', 3));
const BUDGET_MS = Number(opt('budget', 55)) * 60_000;
// the climb scores the mean over CLIMB_SEEDS; the result is confirmed on CONFIRM_SEEDS, which the climb never saw
const CLIMB_SEEDS = opt('climb-seeds', '1,2').split(',').map(Number);
const CLIMB_SEED = CLIMB_SEEDS[0];
const CONFIRM_SEEDS = opt('confirm', '3,4').split(',').map(Number);
const N = opt('n', '128');
// --only id,id: climb just these dimensions (ids as in --dump-dims, for example growthDispersion or quartz-geode:dur1)
const ONLY = opt('only', '').split(',').filter(Boolean);
const TOL_REL = 0.05;
const TOL_ABS = 0.002;
const runsDir = join(root, 'hillclimb', 'runs');
const statePath = join(runsDir, 'science-state.json');
const logPath = join(root, 'hillclimb', 'log.md');
mkdirSync(runsDir, { recursive: true });

const targets = JSON.parse(readFileSync(join(root, 'hillclimb', 'targets.json'), 'utf8')).presets;
const PRESET_IDS = Object.keys(targets);

// Parameters the metrics cannot see (they only feed the renderer) are not climbed.
const RENDER_ONLY = new Set(['irradiationDose', 'feScale', 'alScale']);

// ---------- metrics and score ----------

const PEAK_MIN_CRYSTALS = 5; // fewest crystals a shell needs to count as the base of the druse

/**
 * Slope of the crystal density with depth through the druse, in e-folds per druse thickness (positive = fewer crystals
 * further in, "fewer and larger crystals inward", formation.md section 4).
 *
 * `shells`: distinct crystals and non-rock cells per 0.25 cm shell around the cavity centre (check.ts shellsFine).
 * `thicknessCm`: the druse's own thickness, the median crystal length along rays (profile.cm.crystal).
 * Density per shell = crystals / cells (crystal sections per unit of the shell area that lies inside the nodule, up to a
 * constant). The fit starts at the densest shell (the base of the druse, below the chalcedony rind), runs inward over
 * every shell with a crystal, and weights each shell by its crystal count (the variance of ln of a count is 1/count), so
 * the thin tail of a few tall crystals cannot move it. Depth is (r_peak - r) / thickness. The old definition divided the
 * The base is the densest shell among those with at least PEAK_MIN_CRYSTALS crystals. Returns null (missing, not scored)
 * when there is nothing to fit: no thickness, under 3 shells with a crystal, no shell with enough crystals, under 3 shells
 * from the base inward. The old definition divided the
 * counts of two 1 cm shells and flipped from 0.8 to 0.13 whenever the druse base crossed a shell edge (log.md, science round 5).
 */
export function crystalDensitySlope(shells, thicknessCm) {
  if (!(thicknessCm > 0)) return null;
  const rows = shells.filter((s) => s.crystals > 0 && s.cells > 0).map((s) => ({ r: s.rCm, rho: s.crystals / s.cells, w: s.crystals }));
  if (rows.length < 3) return null;
  // the peak is picked among shells with enough crystals: a shell of 2 crystals on 32 cells at the very centre (a tiny area,
  // a Poisson count of 2) can read the highest density, put the "base" at the innermost shell, leave nothing inward to fit
  // and used to give an exact 0 (quartz-geode seed 6, log.md "Robust seeds")
  const solid = rows.filter((q) => q.w >= PEAK_MIN_CRYSTALS);
  if (solid.length === 0) return null;
  const peak = solid.reduce((a, b) => (b.rho > a.rho ? b : a));
  const pts = rows.filter((q) => q.r <= peak.r).map((q) => ({ x: (peak.r - q.r) / thicknessCm, y: Math.log(q.rho), w: q.w }));
  if (pts.length < 3) return null;
  let sw = 0, sx = 0, sy = 0;
  for (const q of pts) { sw += q.w; sx += q.w * q.x; sy += q.w * q.y; }
  const mx = sx / sw, my = sy / sw;
  let sxx = 0, sxy = 0;
  for (const q of pts) { sxx += q.w * (q.x - mx) ** 2; sxy += q.w * (q.x - mx) * (q.y - my); }
  return sxx > 0 ? -sxy / sxx : null;
}

export function derive(r) {
  const m = r.metrics;
  const pr = r.profile;
  const falloff = crystalDensitySlope(r.shellsFine ?? [], pr.cm.crystal);
  const d = {
    celadoniteCm: pr.cm.celadonite,
    agateCm: pr.cm.agate,
    agateShare: pr.share.agate,
    opalCm: pr.cm.opal,
    voidShare: pr.share.void,
    voidFraction: 1 - m.fillFraction,
    fillFraction: m.fillFraction,
    crystalLengthCm: m.meanCrystalLengthCm,
    crystalLengthRel: pr.wallCm > 0 ? m.meanCrystalLengthCm / pr.wallCm : 0,
    sizeSpread: m.crystalSizeSpread,
    survivorRatio: m.crystalsNucleated ? m.crystalsSurviving / m.crystalsNucleated : 0,
    shellFalloff: falloff,
    fringeCm: pr.cm.lining ?? 0,
    calciteFraction: (m.volumesCm3.Calcite ?? 0) / m.cavityVolumeCm3,
    pyriteFraction: (m.volumesCm3.Pyrite ?? 0) / m.cavityVolumeCm3,
    dolomiteFraction: (m.volumesCm3.Dolomite ?? 0) / m.cavityVolumeCm3,
    quartzShare: pr.share.quartz,
    interiorAgateShare: Math.max(0, (pr.stageShare[3] ?? 0) - pr.share.quartz),
    bubblePercent: m.endMode === 'enhydro' ? (1 - m.enhydroWaterFraction) * 100 : 100,
    enhydro: m.endMode === 'enhydro' ? 1 : 0,
    coreLobes: r.star ? r.star.coreLobes : 0,
    crackFraction: r.star ? r.star.crackFraction : 0,
  };
  pr.stageShare.forEach((v, i) => { d[`stageShare.${i}`] = v; });
  (r.floorBias ?? []).forEach((v, i) => { d[`floorBias.${i}`] = v; });
  (r.stageVolume?.volume ?? []).forEach((v, i) => { d[`stageVolume.${i}`] = v; });
  return d;
}

export function scorePreset(id, derived) {
  let sum = 0, wsum = 0;
  const parts = [];
  for (const t of targets[id]) {
    const v = derived[t.metric];
    if (v == null) { parts.push({ metric: t.metric, value: null, range: t.range, weight: t.weight, dist: 0, missing: true }); continue; } // missing: not scored
    const [lo, hi] = t.range;
    const width = hi - lo || 1;
    const dist = v < lo ? (lo - v) / width : v > hi ? (v - hi) / width : 0;
    sum += t.weight * dist;
    wsum += t.weight;
    parts.push({ metric: t.metric, value: v, range: t.range, weight: t.weight, dist });
  }
  return { score: wsum > 0 ? sum / wsum : 0, parts };
}

// ---------- state ----------

const sig = (x) => Number(x.toPrecision(4));

async function loadModel(server) {
  const params = await server.ssrLoadModule('/src/sim/params.ts');
  const presets = await server.ssrLoadModule('/src/sim/presets/index.ts');
  const minerals = await server.ssrLoadModule('/src/sim/minerals.ts');
  return { PARAMS: params.PARAMS, PRESETS: presets.PRESETS, MINERALS: minerals.MINERALS, stageMinerals: minerals.stageMinerals };
}

/**
 * Which mineral of the mineral table reads which parameter: every `...Param` field of a mineral (rate, nucleation
 * channels, spacing, dispersion, the sol gate of opal), found by walking the table, not listed by hand.
 * Returns Map(param key -> Set(mineral id)).
 */
export function mineralParamUsers(minerals, paramKeys) {
  const keys = new Set(paramKeys);
  const users = new Map();
  const walk = (node, id) => {
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === 'string' && /Param$/.test(k) && keys.has(v)) {
        if (!users.has(v)) users.set(v, new Set());
        users.get(v).add(id);
      } else if (k !== 'optics' && v && typeof v === 'object') walk(v, id);
    }
  };
  for (const m of minerals) walk(m, m.id);
  return users;
}

/**
 * The presets a global parameter can change, derived from the data:
 * - a parameter a mineral reads (mineralParamUsers) only matters for presets with that mineral in a stage
 *   (stageMinerals: the minerals the stage's phases imply plus its `minerals` entries);
 * - a parameter whose label says "in a stage with <option>" (bulkExchangePerKyr, colloidSettleYears: fluid) only matters
 *   for presets with a stage that has that option set;
 * - anything else may matter for every preset.
 * A preset that overrides the parameter itself is never affected by the global value. The result is a superset of the
 * truth where a mineral reads the parameter only on some paths (calcite crystals read the carbonate rate only on a
 * wall substrate), never a subset; hillclimb/log.md, science round 5, checks it against the final-state hashes.
 */
export function affectedPresets(param, ids, presets, users, stageMinerals) {
  const own = (id) => presets[id].params && param.key in presets[id].params;
  const minerals = users.get(param.key);
  const option = /\bin a stage with (\w+)/.exec(param.label)?.[1];
  const uses = (id) => {
    const stages = presets[id].stages;
    if (!minerals && !option) return true;
    // both can hold: nucleationBarrierKT acts through the fluid block and through the sol gate of the opal mineral (issue 59)
    return (minerals && stages.some((st) => stageMinerals(st).some((e) => minerals.has(e.id)))) || (option && stages.some((st) => Boolean(st[option]))) || false;
  };
  return ids.filter((id) => !own(id) && uses(id));
}

/** The tunable dimensions: global uncertain params, per-preset overrides of uncertain params, stage durations. */
function dimensions(model) {
  const dims = [];
  const users = mineralParamUsers(model.MINERALS, model.PARAMS.map((p) => p.key));
  for (const p of model.PARAMS) {
    if (!p.uncertain || RENDER_ONLY.has(p.key)) continue;
    const affects = affectedPresets(p, PRESET_IDS, model.PRESETS, users, model.stageMinerals);
    if (!affects.length) continue;
    const log = p.max / p.min >= 20 && p.min > 0;
    dims.push({ id: p.key, kind: 'global', key: p.key, min: p.min, max: p.max, log, affects, init: p.default });
  }
  for (const id of PRESET_IDS) {
    const pp = model.PRESETS[id].params ?? {};
    for (const [key, v] of Object.entries(pp)) {
      const p = model.PARAMS.find((q) => q.key === key);
      if (!p?.uncertain) continue;
      const log = p.max / p.min >= 20 && p.min > 0;
      dims.push({ id: `${id}:${key}`, kind: 'presetParam', preset: id, key, min: p.min, max: p.max, log, affects: [id], init: v });
    }
  }
  for (const id of PRESET_IDS) {
    model.PRESETS[id].stages.forEach((s, i) => {
      dims.push({ id: `${id}:dur${i}`, kind: 'duration', preset: id, stage: i, stageName: s.name, years: s.durationYears, min: 0.5, max: 2, log: true, affects: [id], init: 1 });
    });
  }
  return dims;
}

function initialStep(d) { return d.log ? (d.kind === 'duration' ? 1.3 : 1.6) : 0.2 * (d.max - d.min); }
function minStep(d) { return d.log ? 1.04 : 0.02 * (d.max - d.min); }

function move(d, value, step, dir) {
  let v = d.log ? value * (dir > 0 ? step : 1 / step) : value + dir * step;
  v = Math.min(d.max, Math.max(d.min, v));
  return sig(v);
}

/** Query parameters for one preset under a full assignment of values. */
function queryFor(id, dims, values, seed, images) {
  const q = new URLSearchParams({ preset: id, n: N, seed: String(seed) });
  if (!images) q.set('noimg', '1');
  const dur = [];
  for (const d of dims) {
    const v = values[d.id];
    if (d.kind === 'global' && d.affects.includes(id) && v !== d.init) q.set(`p.${d.key}`, String(v));
    if (d.kind === 'presetParam' && d.preset === id && v !== d.init) q.set(`p.${d.key}`, String(v));
    if (d.kind === 'duration' && d.preset === id) dur[d.stage] = v;
  }
  if (dur.some((v) => v !== 1)) q.set('dur', dur.map((v) => v ?? 1).join(','));
  return q;
}

// ---------- GPU runner ----------

async function startRunner() {
  const server = await createServer({ root, logLevel: 'error', server: { port: 5230, strictPort: false } });
  await server.listen();
  const base = server.resolvedUrls.local[0].replace(/\/$/, '');
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
  });
  const cache = new Map();
  async function run(q) {
    const key = q.toString();
    if (cache.has(key)) return cache.get(key);
    const page = await browser.newPage();
    try {
      await page.goto(`${base}/sim-check.html?${q}`);
      await page.waitForFunction(() => window.__simResult !== undefined, null, { timeout: 10 * 60_000, polling: 100 });
      const r = await page.evaluate(() => window.__simResult);
      if (r.error) throw new Error(r.error);
      cache.set(key, r);
      return r;
    } finally {
      await page.close();
    }
  }
  return { server, browser, run, close: async () => { await browser.close(); await server.close(); } };
}

async function evaluate(runner, dims, values, ids, seed, images = false) {
  const results = await Promise.all(ids.map((id) => runner.run(queryFor(id, dims, values, seed, images))));
  const out = {};
  ids.forEach((id, i) => {
    const derived = derive(results[i]);
    out[id] = { ...scorePreset(id, derived), derived, raw: results[i] };
  });
  return out;
}

/** Mean score over several seeds; parts are scored on the per-metric mean (for the narrative only). */
async function evaluateSeeds(runner, dims, values, ids, seeds) {
  const evs = await Promise.all(seeds.map((s) => evaluate(runner, dims, values, ids, s)));
  const out = {};
  for (const id of ids) {
    const score = evs.reduce((a, e) => a + e[id].score, 0) / evs.length;
    const derived = {};
    for (const k of Object.keys(evs[0][id].derived)) {
      const vals = evs.map((e) => e[id].derived[k]).filter((x) => x != null); // a missing seed value is left out of the mean
      derived[k] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    }
    out[id] = { score, parts: scorePreset(id, derived).parts, derived, perSeed: evs.map((e) => e[id].score) };
  }
  return out;
}

// ---------- log ----------

function fmtVal(d, v) {
  if (d.kind === 'duration') return `x${v} (${Math.round((d.years * v) / 1000)} kyr)`;
  return String(v);
}

function writeLog(state, dimsNow) {
  // the dimensions as they were when the climb started (start values and stage years), so the log stays right after
  // the accepted values have been written into params.ts and the presets
  const dims = state.dims ?? dimsNow;
  const byId = new Map(dims.map((d) => [d.id, d]));
  const L = [];
  L.push('# Hill-climb log');
  L.push('');
  L.push('Science loop (docs/design.md, "Hill climbing", loop 1), written by `hillclimb/science.mjs` from its state file. Targets and sources: `hillclimb/targets.json`. Scores are the weighted mean normalised distance outside each target range (0 = every target inside its range), lower is better. The review notes at the end say which accepted values were applied to the code and why the others were not.');
  L.push('');
  L.push(`Climb score: mean over seeds ${state.seed}, grid n=${N}. Acceptance: global parameter steps need a lower summed score over the presets the parameter affects, and no affected preset may get worse by more than ${TOL_REL * 100} % (+${TOL_ABS} absolute). Per-preset steps (stage durations, preset overrides) only need that preset to improve. Durations are multipliers on the preset's stage duration, bounded to 0.5-2.`);
  L.push('');
  L.push('## Scores');
  L.push('');
  L.push('| preset | baseline (mean of seeds ' + state.seed + ') | current (mean of seeds ' + state.seed + ') |');
  L.push('|---|---|---|');
  for (const id of PRESET_IDS) L.push(`| ${id} | ${state.baseline[id].toFixed(4)} | ${state.scores[id].toFixed(4)} |`);
  L.push('');
  if (state.confirm) {
    L.push('### Confirmation on other seeds');
    L.push('');
    L.push('| preset | ' + state.confirm.seeds.map((s) => `seed ${s} baseline -> final`).join(' | ') + ' |');
    L.push('|---|' + state.confirm.seeds.map(() => '---').join('|') + '|');
    for (const id of PRESET_IDS) L.push(`| ${id} | ` + state.confirm.seeds.map((s) => `${state.confirm.baseline[s][id].toFixed(4)} -> ${state.confirm.final[s][id].toFixed(4)}`).join(' | ') + ' |');
    L.push('');
  }
  const changed = dims.filter((d) => state.values[d.id] !== d.init);
  L.push('## Climb result (every value the climb accepted; what was applied to the code is in the review notes at the end)');
  L.push('');
  if (!changed.length) L.push('None.');
  else {
    L.push('| parameter | start | now |');
    L.push('|---|---|---|');
    for (const d of changed) L.push(`| ${d.id}${d.stageName ? ` (${d.stageName})` : ''} | ${fmtVal(d, d.init)} | ${fmtVal(d, state.values[d.id])} |`);
  }
  L.push('');
  for (const c of state.cycles) {
    L.push(`## Cycle ${c.n}`);
    L.push('');
    if (c.narrative) { L.push(c.narrative); L.push(''); }
    L.push('| # | preset(s) | param | old -> new | score before -> after | result |');
    L.push('|---|---|---|---|---|---|');
    c.rows.forEach((r, i) => {
      const d = byId.get(r.dim);
      const sc = Object.keys(r.before).map((id) => `${id.split('-')[0]} ${r.before[id].toFixed(3)} -> ${r.after[id].toFixed(3)}`).join('<br>');
      L.push(`| ${i + 1} | ${d.affects.length === PRESET_IDS.length ? 'all' : d.affects.join(', ')} | ${r.dim} | ${fmtVal(d, r.old)} -> ${fmtVal(d, r.new)} | ${sc} | ${r.accepted ? 'accepted' : 'rejected'}${r.why ? ` (${r.why})` : ''} |`);
    });
    L.push('');
  }
  if (state.notes?.length) {
    L.push('## Review notes');
    L.push('');
    for (const n of state.notes) L.push(`- ${n}`);
    L.push('');
  }
  // everything from the marker on is written by hand (model changes, reviews) and survives a rewrite
  const MARK = '<!-- hand-written sections below: science.mjs keeps them -->';
  const prev = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
  const at = prev.indexOf(MARK);
  L.push(MARK);
  if (at >= 0) L.push(prev.slice(at + MARK.length).replace(/^\n/, ''));
  writeFileSync(logPath, L.join('\n'));
}

// ---------- main ----------

function narrative(c, dims) {
  const acc = c.rows.filter((r) => r.accepted);
  const byId = new Map(dims.map((d) => [d.id, d]));
  const moved = [...new Set(acc.map((r) => r.dim))];
  const deltas = PRESET_IDS.map((id) => `${id} ${c.start[id].toFixed(3)} -> ${c.end[id].toFixed(3)}`).join(', ');
  const stuck = PRESET_IDS.filter((id) => c.end[id] > 0 && c.end[id] >= c.start[id] - 1e-9);
  const outside = PRESET_IDS.map((id) => {
    const parts = c.endParts[id].filter((p) => p.dist > 0).map((p) => `${p.metric} ${p.value == null ? 'missing' : sig(p.value)} (target ${p.range.join('-')})`);
    return parts.length ? `${id}: ${parts.join(', ')}` : null;
  }).filter(Boolean);
  return [
    `${c.rows.length} trials, ${acc.length} accepted. Scores: ${deltas}.`,
    moved.length ? `Moved: ${moved.map((id) => { const d = byId.get(id); const last = acc.filter((r) => r.dim === id).at(-1); return `${id} -> ${fmtVal(d, last.new)}`; }).join('; ')}.` : 'Nothing moved.',
    stuck.length ? `No improvement this cycle for: ${stuck.join(', ')}.` : '',
    outside.length ? `Still outside a range at the end of the cycle: ${outside.join('; ')}.` : 'Every target is inside its range.',
  ].filter(Boolean).join(' ');
}

async function main() {
  const runner = await startRunner();
  try {
    const model = await loadModel(runner.server);
    const dims = dimensions(model);
    const initValues = Object.fromEntries(dims.map((d) => [d.id, d.init]));
    let state;
    if (flag('resume') && existsSync(statePath)) state = JSON.parse(readFileSync(statePath, 'utf8'));

    // --set dim=value,... overrides single values on top of the chosen state (for checks by hand)
    const setOverrides = Object.fromEntries((opt('set', '') || '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split('='); return [k, Number(v)]; }));

    if (flag('dump-dims')) {
      console.log(JSON.stringify(dims));
      return;
    }

    if (flag('trial')) {
      // time one climb trial (the first step up of one dimension, mean over the climb seeds) on the presets it affects,
      // or with --all on every preset (what a global trial cost before the scoping); writes nothing
      const d = dims.find((x) => x.id === opt('trial'));
      if (!d) throw new Error(`no dimension ${opt('trial')}`);
      const ids = flag('all') ? PRESET_IDS : d.affects;
      const t1 = Date.now();
      const ev = await evaluateSeeds(runner, dims, { ...initValues, [d.id]: move(d, d.init, initialStep(d), 1) }, ids, CLIMB_SEEDS);
      console.log(`trial ${d.id} on ${ids.length} presets (${ids.join(', ')}), seeds ${CLIMB_SEEDS.join(',')}: ${((Date.now() - t1) / 1000).toFixed(1)} s; scores ` + ids.map((id) => `${id} ${ev[id].score.toFixed(4)}`).join(', '));
      return;
    }

    if (flag('relog')) {
      writeLog(JSON.parse(readFileSync(statePath, 'utf8')), dims);
      return;
    }

    if (flag('ablate')) {
      // leave-one-out: revert each accepted change alone and score on climb and unseen seeds
      const st = JSON.parse(readFileSync(statePath, 'utf8'));
      const seeds = opt('seeds', '1,2,3,4').split(',').map(Number);
      const full = await evaluateSeeds(runner, dims, st.values, PRESET_IDS, seeds);
      const base = await evaluateSeeds(runner, dims, initValues, PRESET_IDS, seeds);
      console.log(`seeds ${seeds.join(',')}: baseline ` + PRESET_IDS.map((id) => `${id} ${base[id].score.toFixed(4)}`).join(', '));
      console.log(`seeds ${seeds.join(',')}: final    ` + PRESET_IDS.map((id) => `${id} ${full[id].score.toFixed(4)}`).join(', '));
      for (const d of dims) {
        if (st.values[d.id] === d.init) continue;
        const ev = await evaluateSeeds(runner, dims, { ...st.values, [d.id]: d.init }, d.affects, seeds);
        const txt = d.affects.map((id) => `${id} ${full[id].score.toFixed(4)} -> ${ev[id].score.toFixed(4)}`).join(', ');
        const gain = d.affects.reduce((a, id) => a + ev[id].score - full[id].score, 0);
        console.log(`revert ${d.id} (${st.values[d.id]} -> ${d.init}): ${txt}; change kept is worth ${gain.toFixed(4)}`);
      }
      return;
    }

    if (flag('eval') || flag('images')) {
      const which = opt('state', 'current');
      const values = { ...(which === 'baseline' || !existsSync(statePath) ? initValues : JSON.parse(readFileSync(statePath, 'utf8')).values), ...setOverrides };
      const seeds = opt('seeds', String(CLIMB_SEED)).split(',').map(Number);
      for (const seed of seeds) {
        const ev = await evaluate(runner, dims, values, PRESET_IDS, seed, flag('images'));
        for (const id of PRESET_IDS) {
          console.log(`\n${id} seed ${seed}: score ${ev[id].score.toFixed(4)}`);
          for (const p of ev[id].parts) console.log(`   ${p.dist > 0 ? '!!' : 'ok'} ${p.metric.padEnd(20)} ${(p.value == null ? 'missing' : sig(p.value)).toString().padEnd(10)} [${p.range.join(', ')}] w${p.weight}${p.dist > 0 ? ` dist ${p.dist.toFixed(3)}` : ''}`);
          if (flag('images')) {
            const outDir = join(runsDir, 'science');
            mkdirSync(outDir, { recursive: true });
            for (const [name, url] of Object.entries(ev[id].raw.images)) writeFileSync(join(outDir, `${id}-${which}-s${seed}-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
            const raw = ev[id].raw;
            console.log(`   hash ${raw.hash}; ` + raw.stageLog.join(' | '));
          }
        }
      }
      return;
    }

    const t0 = Date.now();
    if (!state) {
      const ev = await evaluateSeeds(runner, dims, initValues, PRESET_IDS, CLIMB_SEEDS);
      const scores = Object.fromEntries(PRESET_IDS.map((id) => [id, ev[id].score]));
      const steps = Object.fromEntries(dims.map((d) => [d.id, initialStep(d)]));
      state = { seed: CLIMB_SEEDS.join(','), dims, values: { ...initValues }, steps, baseline: { ...scores }, scores, cycles: [], notes: [] };
      writeFileSync(statePath, JSON.stringify(state, null, 1));
    }
    const startCycle = state.cycles.length;
    for (let ci = startCycle; ci < startCycle + CYCLES; ci++) {
      if (Date.now() - t0 > BUDGET_MS) { console.log('budget reached'); break; }
      const cycle = { n: ci + 1, rows: [], start: { ...state.scores } };
      state.cycles.push(cycle);
      console.log(`\n=== cycle ${cycle.n} start: ` + PRESET_IDS.map((id) => `${id} ${state.scores[id].toFixed(4)}`).join(', '));
      for (const d of dims) {
        if (Date.now() - t0 > BUDGET_MS) break;
        if (ONLY.length && !ONLY.includes(d.id)) continue;
        // a dimension whose presets are all inside every range has nothing to gain
        if (d.affects.every((id) => state.scores[id] === 0)) continue;
        let improvedAny = false;
        for (const dir of [1, -1]) {
          let tries = 0;
          while (tries < 3) {
            const old = state.values[d.id];
            const nv = move(d, old, state.steps[d.id], dir);
            if (nv === old) break;
            const values = { ...state.values, [d.id]: nv };
            const ev = await evaluateSeeds(runner, dims, values, d.affects, CLIMB_SEEDS);
            const before = Object.fromEntries(d.affects.map((id) => [id, state.scores[id]]));
            const after = Object.fromEntries(d.affects.map((id) => [id, ev[id].score]));
            const sumB = Object.values(before).reduce((a, b) => a + b, 0);
            const sumA = Object.values(after).reduce((a, b) => a + b, 0);
            const worse = d.affects.filter((id) => after[id] > before[id] * (1 + TOL_REL) + TOL_ABS);
            let accepted = sumA < sumB - 1e-6 && worse.length === 0;
            let why = '';
            if (!accepted) why = sumA >= sumB - 1e-6 ? (Math.abs(sumA - sumB) < 1e-9 ? 'no change' : 'no improvement') : `${worse.join(', ')} worse by more than 5 %`;
            cycle.rows.push({ dim: d.id, old, new: nv, before, after, accepted, why });
            console.log(`  ${accepted ? 'ACCEPT' : 'reject'} ${d.id} ${old} -> ${nv}: ${sumB.toFixed(4)} -> ${sumA.toFixed(4)}${why ? ` (${why})` : ''}`);
            tries++;
            if (!accepted) break;
            improvedAny = true;
            state.values[d.id] = nv;
            for (const id of d.affects) state.scores[id] = after[id];
          }
          if (improvedAny) break;
        }
        if (!improvedAny) state.steps[d.id] = d.log ? Math.max(minStep(d), Math.sqrt(state.steps[d.id])) : Math.max(minStep(d), state.steps[d.id] / 2);
        writeFileSync(statePath, JSON.stringify(state, null, 1));
      }
      // end of cycle: full evaluation for the narrative
      const evEnd = await evaluateSeeds(runner, dims, state.values, PRESET_IDS, CLIMB_SEEDS);
      cycle.end = Object.fromEntries(PRESET_IDS.map((id) => [id, evEnd[id].score]));
      cycle.endParts = Object.fromEntries(PRESET_IDS.map((id) => [id, evEnd[id].parts]));
      cycle.narrative = narrative(cycle, dims);
      writeFileSync(statePath, JSON.stringify(state, null, 1));
      writeLog(state, dims);
      console.log(cycle.narrative);
    }
    // confirm on extra seeds
    const conf = { seeds: CONFIRM_SEEDS, baseline: {}, final: {} };
    for (const s of CONFIRM_SEEDS) {
      const b = await evaluate(runner, dims, initValues, PRESET_IDS, s);
      const f = await evaluate(runner, dims, state.values, PRESET_IDS, s);
      conf.baseline[s] = Object.fromEntries(PRESET_IDS.map((id) => [id, b[id].score]));
      conf.final[s] = Object.fromEntries(PRESET_IDS.map((id) => [id, f[id].score]));
    }
    state.confirm = conf;
    writeFileSync(statePath, JSON.stringify(state, null, 1));
    writeLog(state, dims);
    console.log('\nconfirmation:', JSON.stringify(conf));
    console.log(`done in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  } finally {
    await runner.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
