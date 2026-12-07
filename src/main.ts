import { initGpu, type Gpu } from './gpu';
import { Renderer } from './render/renderer';
import { applyHalf, halvesTransform, type CutPlane, type CutStyle, type V3 } from './render/cut';
import { LOOKS, SEPTARIAN_LOOK } from './render/look';
import { generateTestVolume, uploadTestVolume, type TestVariant } from './render/testVolume';
import { CRYSTAL_BYTES, TIMELINE_SAMPLES, type SimGpuState } from './sim/layout';
import { orbitBasis } from './render/camera';
import { Simulation, readBuffer } from './sim/simulation';
import { getPreset, presetIds } from './sim/presets';
import type { ParamOverrides } from './sim/params';
import type { Preset } from './sim/presets/types';
import { baseLookFor, fetchExport, lookFromExport, uploadExport, type ExportArrays, type ExportManifest } from './render/importState';
import { startUi } from './ui/controller';
import { showFatalScreen } from './ui/screens';
import type { Engine } from './ui/engine';
import './ui/style.css';

// Thin app shell. The renderer takes any SimGpuState: `?preset=parana-amethyst` runs the real simulation to the end of
// its timeline (add `&live=1` to watch it grow), `?test=parana|morocco` uses the synthetic volumes of render/testVolume.
// Without `?auto=1`, `?test=` or `?preset=` the interface of src/ui starts (those three show no chrome and expose the
// `window.__geode` automation hooks).

/** Reads the timeline texture back (it has no COPY_SRC usage, so a compute pass copies it): rows 0 and 1, rgba f32. Row 2 (pressure, depth, boiling, carbonate drive) is recomputable from the preset and is not exported, so the export format and its readers (tools/blender) keep their 2 rows. */
async function readTimeline(device: GPUDevice, tex: GPUTexture): Promise<ArrayBuffer> {
  const w = tex.width, rows = Math.min(2, tex.height);
  const module = device.createShaderModule({ label: 'timeline export', code: /* wgsl */ `
    @group(0) @binding(0) var tl: texture_2d<f32>;
    @group(0) @binding(1) var<storage, read_write> out: array<vec4f>;
    @compute @workgroup_size(256) fn main(@builtin(global_invocation_id) g: vec3u) {
      if (g.x < ${w}u * ${rows}u) { out[g.x] = textureLoad(tl, vec2i(i32(g.x % ${w}u), i32(g.x / ${w}u)), 0); }
    }` });
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const size = w * rows * 16;
  const out = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const bg = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: tex.createView() },
    { binding: 1, resource: { buffer: out } },
  ] });
  const enc = device.createCommandEncoder();
  const pass = enc.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bg);
  pass.dispatchWorkgroups(Math.ceil((w * rows) / 256));
  pass.end();
  device.queue.submit([enc.finish()]);
  const data = await readBuffer(device, out, size);
  out.destroy();
  return data;
}

function fatal(msg: string) {
  document.getElementById('fatal-msg')!.textContent = msg;
  document.getElementById('fatal')!.classList.add('show');
}

const mirrorOffscreen = async (renderer: Renderer, canvas: HTMLCanvasElement, paused: () => boolean) => {
  // Offscreen mode (headless captures) never presents to the canvas, so paint read back frames onto it with a 2D
  // context. Only for automated screenshots of the interface; a normal browser presents directly.
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (;;) {
    try {
      if (paused()) throw new Error('swapping simulations');
      const { width, height, data } = await renderer.capture();
      if (canvas.width === width && canvas.height === height) ctx.putImageData(new ImageData(data, width, height), 0, 0);
    } catch { /* nothing to draw yet */ }
    await new Promise((r) => setTimeout(r, 120));
  }
};

const q = new URLSearchParams(location.search);
type LiveApp = { renderer: Renderer; sim: () => Simulation | null };
/** Counters for the live growth measurements (scripts/live-check.mjs): steps done, frames drawn, distance field builds. */
const liveStats = (a: LiveApp) => {
  const sim = a.sim();
  return { t: performance.now(), steps: sim?.stepCount ?? 0, totalSteps: sim?.totalSteps ?? 0, done: sim?.done ?? false, frames: a.renderer.framesRendered, dfBuilds: a.renderer.dfBuilds };
};
/** The interface shows unless a capture or automation mode asked for a clean canvas. */
const chrome = !(q.get('auto') === '1' || q.has('test') || q.has('preset') || q.has('import'));
type ViewName = 'exterior' | 'cut-face' | 'halves' | 'closeup';
const PRESET_TO_TEST: Record<string, TestVariant> = { 'parana-amethyst': 'parana', 'moroccan-agate': 'morocco', parana: 'parana', morocco: 'morocco', septarian: 'septarian' };
const lookFor = (id: string) => (id === 'moroccan-agate' || id === 'morocco' || id === 'enhydro-agate' ? 'morocco' : id === 'quartz-geode' ? 'quartz' : id === 'thunderegg' ? 'thunderegg' : id === 'septarian' || id === 'septarian-check' ? 'septarian' : id === 'keokuk' ? 'keokuk' : id === 'celestine' ? 'celestine' : 'parana');
const DEFAULT_PLANE: CutPlane = { normal: [1, 0, 0], offset: 0 };

interface App {
  gpu: Gpu;
  renderer: Renderer;
  state: SimGpuState | null;
  variant: string;
  sim: Simulation | null;
  version: number;
  cutStyle: CutStyle;
  cutPlane: CutPlane | null;
  open: number;
}

async function boot() {
  let gpu: Gpu;
  try {
    gpu = await initGpu();
  } catch (e) {
    const msg = String((e as Error).message ?? e);
    if (chrome) showFatalScreen(msg); else fatal(msg);
    return;
  }
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const renderer = new Renderer(gpu, canvas, { offscreen: q.get('offscreen') === '1' });
  const app: App = { gpu, renderer, state: null, variant: 'parana', sim: null, version: 0, cutStyle: 'saw', cutPlane: null, open: 0 };
  const scale = Number(q.get('scale'));
  if (scale > 0) renderer.scale = scale;
  const autoScale = q.get('scale') === 'auto';

  const loadTest = (variant: TestVariant, seed = 1, water = false) => {
    app.sim?.dispose(); app.sim = null;
    const vol = generateTestVolume({ variant, seed, water });
    app.variant = variant;
    app.state = uploadTestVolume(gpu.device, vol, ++app.version);
    renderer.setLook(variant === 'septarian' ? SEPTARIAN_LOOK : LOOKS[variant]);
    renderer.setState(app.state);
    return vol;
  };

  const loadSim = async (idOrPreset: string | Preset, seed = 1, overrides: ParamOverrides = {}) => {
    const preset = typeof idOrPreset === 'string' ? getPreset(idOrPreset) : idOrPreset;
    const id = preset.id;
    app.sim?.dispose();
    app.sim = null;
    const sim = await Simulation.create(gpu.device, preset, seed, overrides);
    app.sim = sim; app.variant = id;
    app.state = sim.state;
    renderer.setLook(LOOKS[lookFor(id)]);
    renderer.setState(app.state);
    return sim;
  };
  const runToEnd = async () => {
    const sim = app.sim;
    if (!sim) return;
    while (!sim.done) { sim.step(64); await sim.idle(); }
    app.state = sim.state;
    renderer.setState(app.state);
    await renderer.idle();
  };

  const sizeCm = () => app.state?.grid.sizeCm ?? 10;
  const setView = (name: ViewName | Record<string, unknown>) => {
    if (typeof name !== 'string') { renderer.setCamera(name as never); return; }
    const plane = app.cutPlane ?? DEFAULT_PLANE;
    if (name === 'exterior') {
      renderer.setCamera({ yaw: 0.6, pitch: 0.3, distance: 2.3 * sizeCm(), target: [0, 0, 0], fovDeg: 35 });
      return;
    }
    const h = halvesTransform(plane, app.cutPlane ? app.open : 1, 0.42 * sizeCm(), 0.12, [0, 0, 1]);
    if (name === 'halves') {
      renderer.setCamera({ yaw: 0, pitch: 0.12, distance: 2.25 * sizeCm(), target: h.hinge, fovDeg: 35 });
    } else if (name === 'closeup') {
      const target = applyHalf(h, 'A', [h.normal[0] * h.offset, h.normal[1] * h.offset, h.normal[2] * h.offset] as V3);
      renderer.setCamera({ yaw: 0.1, pitch: 0.12, distance: 0.8 * sizeCm(), target: [target[0], target[1] - 0.04 * sizeCm(), target[2]], fovDeg: 35 });
    } else {
      const target = applyHalf(h, 'A', [h.normal[0] * h.offset, h.normal[1] * h.offset, h.normal[2] * h.offset] as V3);
      renderer.setCamera({ yaw: 0, pitch: 0.12, distance: 1.9 * sizeCm(), target, fovDeg: 35 });
    }
  };
  const crack = (plane: CutPlane | null = DEFAULT_PLANE, style: CutStyle = 'crack', open = 1, opts: { keep?: 'A' | 'B'; water?: boolean | 'drain' } = {}) => {
    app.cutPlane = plane; app.cutStyle = style; app.open = open;
    renderer.setCut(plane, style, open, opts);
  };

  const seed = Number(q.get('seed') ?? 1);
  const presetQ = q.get('preset');
  if (chrome) {
    const backdrops = new Map<TestVariant, SimGpuState>();
    let swapping = false;
    const engine: Engine = {
      gpu, renderer, canvas,
      presets: () => presetIds().map(getPreset),
      // The old simulation is destroyed before the new one exists, so no frame may draw the old buffers meanwhile.
      async loadSim(preset, seed, overrides) {
        swapping = true;
        renderer.stop();
        try { return await loadSim(preset, seed, overrides); } finally { swapping = false; renderer.start(); }
      },
      sim: () => app.sim,
      showBackdrop(variant) {
        app.sim?.dispose(); app.sim = null;
        let st = backdrops.get(variant);
        if (!st) { st = uploadTestVolume(gpu.device, generateTestVolume({ variant, seed: 3 }), ++app.version); backdrops.set(variant, st); }
        app.state = st; app.variant = variant;
        renderer.setLook(LOOKS[variant]);
        renderer.setState(st);
      },
    };
    (window as unknown as { __geode: unknown }).__geode = { liveStats: () => liveStats({ renderer, sim: () => app.sim }) };
    if (q.get('offscreen') === '1') void mirrorOffscreen(renderer, canvas, () => swapping);
    startUi(engine, { start: q.get('start'), seed });
    return;
  }
  /** Inverse of exportState(): shows an exported state with its look, cut and camera (docs/blender-reference.md). */
  const importState = (manifest: ExportManifest, arrays: ExportArrays) => {
    app.sim?.dispose(); app.sim = null;
    app.state = uploadExport(gpu.device, manifest, arrays, ++app.version);
    app.variant = manifest.variant ?? manifest.preset ?? 'parana';
    // ?set=sparkle:0.5,exposure:1.2 overrides numeric look knobs after the exported look (look tuning against a Cycles frame)
    const look = lookFromExport(manifest, baseLookFor(manifest));
    for (const kv of (q.get('set') ?? '').split(',').filter(Boolean)) {
      const [k, v] = kv.split(':');
      if (k in look && typeof look[k as keyof typeof look] === 'number') (look as unknown as Record<string, number>)[k] = Number(v);
    }
    renderer.setLook(look);
    renderer.setState(app.state);
    if (manifest.cut) {
      crack(manifest.cut.plane, manifest.cut.style, manifest.cut.open, { water: manifest.cut.water });
      // the hinge rule changed with issue 26; an export keeps the halves it was rendered with, so Cycles and web still line up
      if (manifest.halves) renderer.setHalves(manifest.halves);
    } else crack(null);
    renderer.setCamera(manifest.camera.orbit);
  };
  const importQ = q.get('import');
  if (importQ) {
    const { manifest, arrays } = await fetchExport(`/hillclimb/runs/export/${importQ.replace(/[^\w.-]/g, '')}`);
    importState(manifest, arrays);
  } else if (presetQ) {
    const hidden = (() => { try { getPreset(presetQ); return true; } catch { return false; } })(); // hidden presets (septarian-check) load by id too
    if (!presetIds().includes(presetQ) && !hidden) { fatal(`Unknown preset "${presetQ}". Known: ${presetIds().join(', ')}`); return; }
    const sim = await loadSim(presetQ, seed);
    if (q.get('live') === '1') {
      const perFrame = Math.max(1, Math.ceil(sim.totalSteps / 600));
      const tick = () => {
        if (!sim.done) { sim.step(perFrame); app.state = sim.state; renderer.setState(app.state, { live: !sim.done }); requestAnimationFrame(tick); }
      };
      requestAnimationFrame(tick);
    } else if (q.get('run') !== '0') await runToEnd();
  } else {
    loadTest(PRESET_TO_TEST[q.get('test') ?? 'parana'] ?? 'parana', seed, q.get('water') === '1');
  }
  const cutQ = importQ ? null : q.get('cut');
  if (cutQ === 'crack' || cutQ === 'saw') crack(DEFAULT_PLANE, cutQ, Number(q.get('open') ?? 1));
  if (!importQ) setView((q.get('view') as ViewName) ?? 'exterior');
  renderer.start();
  if (autoScale) await renderer.autoScale();

  const first = new Promise<void>((res) => requestAnimationFrame(() => { renderer.render(); renderer.idle().then(res); }));

  if (q.get('auto') === '1' || q.has('test') || q.has('preset') || q.has('import')) {
    (window as unknown as { __geode: unknown }).__geode = {
      ready: first,
      /** A simulation preset id resets the real simulation; `test:parana`, `test:morocco` (overrides.water) load a synthetic volume. */
      async load(preset: string, seed = 1, overrides: ParamOverrides & { water?: boolean } = {}) {
        if (preset.startsWith('test:')) loadTest(PRESET_TO_TEST[preset.slice(5)] ?? 'parana', seed, !!overrides.water);
        else { const { water: _w, ...o } = overrides; void _w; await loadSim(preset, seed, o); }
        crack(null); setView('exterior');
        await renderer.idle();
      },
      /** Loads an exported state: a directory name under hillclimb/runs/export (served by vite), or { manifest, arrays }. Sets look, cut and camera. */
      async importState(src: string | { manifest: ExportManifest; arrays: ExportArrays }) {
        const { manifest, arrays } = typeof src === 'string' ? await fetchExport(`/hillclimb/runs/export/${src}`) : src;
        importState(manifest, arrays);
        await renderer.idle();
      },
      /** Heat treatment temperature in °C (0 = off), display only: recolours the crystals at once. */
      async setHeat(tC: number) { renderer.setHeat(tC); await renderer.idle(); },
      /** Steps the simulation to the end of its timeline (a test volume is already there). */
      runToEnd,
      /** Opens the geode along `plane` (default: through the centre, normal +X); null closes it. opts.open 0..1, opts.keep 'A'|'B' for a cut-away. */
      crack(plane?: CutPlane | null, style: CutStyle = 'crack', opts: { open?: number; keep?: 'A' | 'B'; water?: boolean | 'drain' } = {}) { crack(plane === undefined ? DEFAULT_PLANE : plane, style, opts.open ?? 1, opts); },
      /**
       * Tilts the whole geode about its centre, angles in radians (angleX about +X, nodding the top toward the viewer at yaw 0;
       * angleZ about +Z), gravity staying world down: an enhydro's water stays level and the bubble moves to the top. The
       * rock is opaque, so look at it in a cut-away: `crack(plane, 'saw', { open: 0, keep: 'B', water: true })`. tilt(0, 0) rights it.
       */
      async tilt(angleX = 0, angleZ = 0) { await renderer.prepareWater(); renderer.setTilt(angleX, angleZ); await renderer.idle(); },
      /**
       * Steps the water drain of a cut geode (crack/saw with `water: 'drain'`) by `seconds`. The first call stops the drain
       * following real time, so captures are reproducible: crack(...), stepWater(0.5), screenshot(), stepWater(1) ...
       */
      async stepWater(seconds: number) { renderer.manualWaterClock = true; await renderer.prepareWater(); renderer.stepWater(seconds); await renderer.idle(); },
      /** Overrides the bubble volume fraction (e.g. 0.01) or null for what the cells say; returns the water numbers (levels in cm along up). */
      async waterInfo(bubbleFraction?: number | null) {
        if (bubbleFraction !== undefined) renderer.setBubbleFraction(bubbleFraction);
        await renderer.prepareWater();
        return renderer.waterInfo();
      },
      setCamera: setView,
      async renderNow() { renderer.render(); await renderer.idle(); },
      setScale(s: number) { renderer.scale = s; },
      /** Steps the simulation (started with `run=0`) to a fraction 0..1 of its timeline, for mid-growth captures. */
      async advance(fraction: number) {
        const sim = app.sim;
        if (!sim) return;
        const target = Math.min(sim.totalSteps, Math.round(fraction * sim.totalSteps));
        while (!sim.done && sim.stepCount < target) { sim.step(Math.min(64, target - sim.stepCount)); await sim.idle(); }
        app.state = sim.state;
        renderer.setState(app.state);
        await renderer.idle();
      },
      /** Mean crystal chemistry bytes (Fe, Al, Mn, dose, 0..255) and sizes in cells, for tuning the amethyst colour. */
      async crystalStats() {
        const st = app.state;
        if (!st) return null;
        const count = new Uint32Array(await readBuffer(gpu.device, st.crystalCount, 4))[0];
        const raw = await readBuffer(gpu.device, st.crystals, (count + 1) * 64);
        const f = new Float32Array(raw), u = new Uint32Array(raw);
        const acc = { fe: 0, al: 0, mn: 0, dose: 0, m: 0, r: 0, z: 0 };
        let feMax = 0, feHigh = 0;
        for (let i = 1; i <= count; i++) {
          const c = u[i * 16 + 12];
          acc.fe += c & 255; acc.al += (c >>> 8) & 255; acc.mn += (c >>> 16) & 255; acc.dose += c >>> 24;
          feMax = Math.max(feMax, c & 255); if ((c & 255) > 40) feHigh++;
          acc.m += f[i * 16 + 8]; acc.r += f[i * 16 + 9]; acc.z += f[i * 16 + 10];
        }
        const k = Math.max(1, count);
        return { count, fe: acc.fe / k, al: acc.al / k, mn: acc.mn / k, dose: acc.dose / k, m: acc.m / k, r: acc.r / k, z: acc.z / k, feMax, feHighFraction: feHigh / k };
      },
      /** PNG data URL of the current frame (needs ?offscreen=1). */
      async screenshot() {
        const { width, height, data } = await renderer.capture();
        const c = document.createElement('canvas');
        c.width = width; c.height = height;
        c.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0);
        return c.toDataURL('image/png');
      },
      /**
       * Everything an offline renderer needs to rebuild the current frame (scripts/export-geode.mjs, tools/blender):
       * the cell, born, crystal and timeline arrays as raw little-endian buffers, the grid spec, the cut and the
       * book-opening transforms of the two halves, the camera and the look. Arrays are copies; nothing is modified.
       */
      async exportState() {
        const st = app.state;
        if (!st) return null;
        const cells = st.grid.n ** 3;
        const count = new Uint32Array(await readBuffer(gpu.device, st.crystalCount, 4))[0];
        const [cell, born, crystals, timeline] = await Promise.all([
          readBuffer(gpu.device, st.cell, cells * 4),
          readBuffer(gpu.device, st.born, cells * 4),
          readBuffer(gpu.device, st.crystals, (count + 1) * CRYSTAL_BYTES),
          readTimeline(gpu.device, st.timeline),
        ]);
        const cut = renderer.getCut();
        const orbit = renderer.getCamera();
        const basis = orbitBasis(orbit);
        const halves = cut ? halvesTransform(cut.plane, cut.open, 0.42 * st.grid.sizeCm, 0.12, [0, 0, 1]) : null;
        return {
          variant: app.variant, grid: st.grid, totalYears: st.totalYears, version: st.version,
          crystalCount: count, timelineSamples: TIMELINE_SAMPLES, crystalRecord: 'fe-record',
          cell, born, crystals, timeline,
          cut, halves,
          camera: { orbit, eye: basis.eye, right: basis.right, up: basis.up, fwd: basis.fwd, tanHalfFov: basis.tanHalfFov, width: canvas.width, height: canvas.height, scale: renderer.scale },
          look: renderer.getLook(),
        };
      },
      /** Counters for live growth: { t, steps, totalSteps, done, frames, dfBuilds } (scripts/live-check.mjs). */
      liveStats: () => liveStats({ renderer, sim: () => app.sim }),
      /**
       * Cost of one growth frame's parts with the GPU otherwise idle (wall clock to completion, not timestamps): ms per
       * simulation step (mean over `steps`), the distance field rebuild and the band statistics (renderer.profileRebuild).
       * Run it on a simulation started with `run=0`, after advance(fraction).
       */
      async profileGrowth(steps = 8) {
        const sim = app.sim;
        if (!sim || sim.done) return null;
        const n = Math.min(steps, sim.totalSteps - sim.stepCount - 1);
        await sim.idle();
        const t0 = performance.now();
        sim.step(n);
        await sim.idle();
        const stepMs = (performance.now() - t0) / n;
        app.state = sim.state;
        renderer.setState(app.state);
        await renderer.idle();
        return { fraction: sim.stepCount / sim.totalSteps, stepMs, ...(await renderer.profileRebuild()) };
      },
      async metrics(frames = 20) {
        const t = await renderer.benchmark(frames);
        const sim = app.sim ? await app.sim.metrics() : null;
        return {
          sim,
          frameMs: t.meanMs, frameMedianMs: t.medianMs, frameP95Ms: t.p95Ms, frameMinMs: t.minMs,
          gpuMs: t.gpuMeanMs, gpuMedianMs: t.gpuMedianMs,
          canvas: [canvas.width, canvas.height], scale: renderer.scale,
          distanceFieldBuilds: renderer.dfBuilds, grid: app.state?.grid, variant: app.variant,
        };
      },
    };
  }
}

boot();
