import { initGpu, type Gpu } from './gpu';
import { Renderer } from './render/renderer';
import { applyHalf, halvesTransform, type CutPlane, type CutStyle, type V3 } from './render/cut';
import { LOOKS } from './render/look';
import { generateTestVolume, uploadTestVolume, type TestVariant } from './render/testVolume';
import type { SimGpuState } from './sim/layout';

// Thin app shell. Today it boots the renderer on a synthetic test volume; the simulation plugs in by handing
// `renderer.setState(...)` a SimGpuState instead of `loadTest(...)`.

function fatal(msg: string) {
  document.getElementById('fatal-msg')!.textContent = msg;
  document.getElementById('fatal')!.classList.add('show');
}

const q = new URLSearchParams(location.search);
type ViewName = 'exterior' | 'cut-face' | 'halves' | 'closeup';
const PRESET_TO_TEST: Record<string, TestVariant> = { 'parana-amethyst': 'parana', 'moroccan-agate': 'morocco', parana: 'parana', morocco: 'morocco' };
const DEFAULT_PLANE: CutPlane = { normal: [1, 0, 0], offset: 0 };

interface App {
  gpu: Gpu;
  renderer: Renderer;
  state: SimGpuState | null;
  variant: TestVariant;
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
    fatal(String((e as Error).message ?? e));
    return;
  }
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const renderer = new Renderer(gpu, canvas, { offscreen: q.get('offscreen') === '1' });
  const app: App = { gpu, renderer, state: null, variant: 'parana', version: 0, cutStyle: 'saw', cutPlane: null, open: 0 };
  const scale = Number(q.get('scale'));
  if (scale > 0) renderer.scale = scale;

  const loadTest = (variant: TestVariant, seed = 1, water = false) => {
    const vol = generateTestVolume({ variant, seed, water });
    app.variant = variant;
    app.state = uploadTestVolume(gpu.device, vol, ++app.version);
    renderer.setLook(LOOKS[variant]);
    renderer.setState(app.state);
    return vol;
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
      renderer.setCamera({ yaw: 0, pitch: 0.12, distance: 2.6 * sizeCm(), target: h.hinge, fovDeg: 35 });
    } else if (name === 'closeup') {
      const target = applyHalf(h, 'A', [h.normal[0] * h.offset, h.normal[1] * h.offset, h.normal[2] * h.offset] as V3);
      renderer.setCamera({ yaw: 0.1, pitch: 0.12, distance: 0.8 * sizeCm(), target: [target[0], target[1] - 0.04 * sizeCm(), target[2]], fovDeg: 35 });
    } else {
      const target = applyHalf(h, 'A', [h.normal[0] * h.offset, h.normal[1] * h.offset, h.normal[2] * h.offset] as V3);
      renderer.setCamera({ yaw: 0, pitch: 0.12, distance: 1.9 * sizeCm(), target, fovDeg: 35 });
    }
  };
  const crack = (plane: CutPlane | null = DEFAULT_PLANE, style: CutStyle = 'crack', open = 1) => {
    app.cutPlane = plane; app.cutStyle = style; app.open = open;
    renderer.setCut(plane, style, open);
  };

  loadTest(PRESET_TO_TEST[q.get('test') ?? 'parana'] ?? 'parana', Number(q.get('seed') ?? 1), q.get('water') === '1');
  const cutQ = q.get('cut');
  if (cutQ === 'crack' || cutQ === 'saw') crack(DEFAULT_PLANE, cutQ, Number(q.get('open') ?? 1));
  setView((q.get('view') as ViewName) ?? 'exterior');
  renderer.start();

  const first = new Promise<void>((res) => requestAnimationFrame(() => { renderer.render(); renderer.idle().then(res); }));

  if (q.get('auto') === '1' || q.has('test')) {
    (window as unknown as { __geode: unknown }).__geode = {
      ready: first,
      // Test volumes only for now: `preset` picks the variant, `overrides.water` adds a pool.
      async load(preset: string, seed = 1, overrides: { water?: boolean } = {}) {
        loadTest(PRESET_TO_TEST[preset] ?? 'parana', seed, !!overrides.water);
        crack(null); setView('exterior');
        await renderer.idle();
      },
      async runToEnd() { /* the test volume is already at the end of its timeline */ },
      crack(plane?: CutPlane | null, style: CutStyle = 'crack') { crack(plane === undefined ? DEFAULT_PLANE : plane, style); },
      setCamera: setView,
      async renderNow() { renderer.render(); await renderer.idle(); },
      setScale(s: number) { renderer.scale = s; },
      /** PNG data URL of the current frame (needs ?offscreen=1). */
      async screenshot() {
        const { width, height, data } = await renderer.capture();
        const c = document.createElement('canvas');
        c.width = width; c.height = height;
        c.getContext('2d')!.putImageData(new ImageData(data, width, height), 0, 0);
        return c.toDataURL('image/png');
      },
      async metrics(frames = 20) {
        const t = await renderer.benchmark(frames);
        return {
          frameMs: t.meanMs, frameMedianMs: t.medianMs, frameP95Ms: t.p95Ms,
          canvas: [canvas.width, canvas.height], scale: renderer.scale,
          distanceFieldBuilds: renderer.dfBuilds, grid: app.state?.grid, variant: app.variant,
        };
      },
    };
  }
}

boot();
