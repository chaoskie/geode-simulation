// The renderer. Reads a SimGpuState (never writes it) and draws it with one ray marcher.
//
//   const r = new Renderer(gpu, canvas);
//   r.setState(state);                 // rebuilds the distance field only when state.version changes
//   r.setCut({ normal, offset }, 'crack', 0.8);   // or r.setCut(null)
//   r.setCamera({ yaw, pitch, distance, target }) // or a look-at view
//   r.render();
import type { Gpu } from '../gpu';
import type { SimGpuState } from '../sim/layout';
import { materialWgsl } from '../sim/materials';
import { readBuffer } from '../sim/simulation';
import { OrbitController, defaultOrbit, orbitBasis, orbitFromView, viewBasis, type OrbitCamera, type ViewCamera } from './camera';
import { activeHalves, norm, type CutPlane, type CutStyle, type Halves, type Mat3 } from './cut';
import { DistanceField, fieldRebuildDue } from './distanceField';
import { DEFAULT_FIBROUS, LOOKS, type Look } from './look';
import { CITRINE_SIGMA, PRASIOLITE_SIGMA, bleachShare, heatColour } from './heat';
import { MINERALS, OPTICS_MODELS, type MineralDef } from '../sim/minerals';
import type { ShapeDef } from '../sim/crystalShape';
import { highlightUniform, sameHighlight, type Highlight } from './highlight';
import { OPTICS_VEC4S, PRESENT_WGSL, UNIFORM_VEC4S, UNIFORM_VEC4S_BASE, sceneWgsl } from './sceneShader';
import {
  IDENTITY, bubbleFractionOf, buildCavityCloud, drainStep, holdSeconds, openingBand, spillHeight, tiltMatrix, wholeWaterLevel, type CavityCloud,
} from './water';

/** Timeline silica (ppm) of a clear and of a fully milky band when the cell histogram has too little agate to measure them (these were the look knobs silicaClear and silicaMilky). */
const DEFAULT_SILICA_RANGE: [number, number] = [240, 520];
/** Byte offset of the silica range (x and y of uniform vec4 24) in the scene uniform buffer: written by the GPU, not by writeUniforms. */
const SILICA_RANGE_OFFSET = 24 * 16;

export interface FrameStats {
  frames: number; meanMs: number; medianMs: number; p95Ms: number; minMs: number; maxMs: number;
  /** GPU time of the scene and present passes from timestamp queries (null when the device has no `timestamp-query`). */
  gpuMeanMs: number | null; gpuMedianMs: number | null;
}

export class Renderer {
  private ctx: GPUCanvasContext | null = null;
  private outTex: GPUTexture | null = null;
  private outFormat: GPUTextureFormat;
  private sceneModule: GPUShaderModule;
  private scenePipeline!: GPURenderPipeline;
  private presentPipeline: GPURenderPipeline;
  private sceneBgl: GPUBindGroupLayout;
  private presentBgl: GPUBindGroupLayout;
  private sampler: GPUSampler;
  private presentSampler: GPUSampler;
  private uniforms: GPUBuffer;
  private presentUniforms: GPUBuffer;
  private highlightUniforms: GPUBuffer;
  private highlight: Highlight | null = null;
  private ubo = new Float32Array(UNIFORM_VEC4S * 4);
  private uboU32 = new Uint32Array(this.ubo.buffer);
  /** The mineral table whose optics are uploaded (indexed like the shape table's minerals). */
  private minerals: readonly MineralDef[];

  private state: SimGpuState | null = null;
  private df: DistanceField | null = null;
  private dfVersion = -1;
  private dfCell: GPUBuffer | null = null;
  private sceneBg: GPUBindGroup | null = null;
  private sceneTex: GPUTexture | null = null;
  private hlTex: GPUTexture | null = null;
  private presentBg: GPUBindGroup | null = null;

  private orbit: OrbitCamera = defaultOrbit();
  private viewOverride: ViewCamera | null = null;
  private cut: { plane: CutPlane; style: CutStyle; open: number; keep?: 'A' | 'B'; water: boolean; drain: boolean } | null = null;
  // enhydro water: tilt of the whole geode, the cavity point cloud read back from the cells, the drain of a cut geode
  private tiltM: Mat3 = IDENTITY;
  private bubbleOverride: number | null = null;
  private cloud: { version: number; cell: GPUBuffer; data: CavityCloud } | null = null;
  private cloudLoading: Promise<CavityCloud | null> | null = null;
  private drain: {
    key: string; clock: number; hold: number; start: number | null;
    levelA: number; levelB: number; bandA: Float32Array; bandB: Float32Array;
  } | null = null;
  /** When true the frame loop does not advance the drain with real time; the caller steps it with stepWater(dt). */
  manualWaterClock = false;
  private lastLoopMs = 0;
  private look: Look = LOOKS.parana;
  private heatC = 0;
  /** Fraction of the canvas resolution the marcher renders at (upsampled when presenting). */
  scale = 1;
  autoResize = true;
  private controller: OrbitController;
  private raf = 0;
  private onFrame: (() => void) | null = null;
  lastFrameMs = 0;
  /** The GPU computes the silica range (uniform vec4 24, x and y) itself: see runBandStats. */
  private stats: { hist: GPUBuffer; params: GPUBuffer; histPipe: GPUComputePipeline; pctPipe: GPUComputePipeline; pctBg: GPUBindGroup } | null = null;
  private statsDone: Promise<void> = Promise.resolve();
  /** Minimum ms between distance field rebuilds while a live simulation grows (setState with `live`). The finished state always rebuilds. */
  liveFieldMs = 250;
  private fieldBuiltMs = 0;
  private fieldStale = false;
  /** How many times the distance field was rebuilt. */
  dfBuilds = 0;
  /** Frames drawn by render() since the renderer was created (live growth measurements). */
  framesRendered = 0;

  /**
   * `offscreen: true` never touches the canvas swap chain: frames go to an internal texture that capture() reads back.
   * Headless Chrome on this machine's Vulkan stack loses the device on the first getCurrentTexture(), so the automated
   * runs use it.
   */
  constructor(private gpu: Gpu, private canvas: HTMLCanvasElement, opts: { offscreen?: boolean; minerals?: readonly MineralDef[]; shapes?: readonly ShapeDef[] } = {}) {
    const { device } = gpu;
    this.minerals = opts.minerals ?? MINERALS;
    this.outFormat = opts.offscreen ? 'rgba8unorm' : gpu.format;
    if (!opts.offscreen) {
      this.ctx = canvas.getContext('webgpu') as GPUCanvasContext;
      this.ctx.configure({ device, format: gpu.format, alphaMode: 'opaque' });
    }
    const F = GPUShaderStage.FRAGMENT;
    this.sceneBgl = device.createBindGroupLayout({
      label: 'scene',
      entries: [
        { binding: 0, visibility: F, buffer: { type: 'uniform' } },
        { binding: 1, visibility: F, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: F, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: F, buffer: { type: 'read-only-storage' } },
        { binding: 4, visibility: F, texture: { sampleType: 'unfilterable-float' } },
        { binding: 5, visibility: F, texture: { sampleType: 'float', viewDimension: '3d' } },
        { binding: 6, visibility: F, sampler: { type: 'filtering' } },
      ],
    });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge', addressModeW: 'clamp-to-edge' });
    this.presentSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.uniforms = device.createBuffer({ label: 'scene uniforms', size: this.ubo.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(this.uniforms, SILICA_RANGE_OFFSET, new Float32Array(DEFAULT_SILICA_RANGE)); // until the first band statistics pass
    this.presentUniforms = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.highlightUniforms = device.createBuffer({ label: 'highlight', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    this.sceneModule = device.createShaderModule({ label: 'scene', code: sceneWgsl(this.minerals, opts.shapes) });
    this.sceneModule.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        const line = `scene.wgsl:${m.lineNum}:${m.linePos} ${m.message}`;
        if (m.type === 'error') console.error(line); else console.warn(line);
      }
    });
    this.scenePipeline = device.createRenderPipeline({
      label: 'scene',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.sceneBgl] }),
      vertex: { module: this.sceneModule, entryPoint: 'vs' },
      fragment: { module: this.sceneModule, entryPoint: 'fs', targets: [{ format: 'rgba16float' }, { format: 'r8unorm' }] },
      primitive: { topology: 'triangle-list' },
    });
    const presentModule = device.createShaderModule({ label: 'present', code: PRESENT_WGSL });
    this.presentBgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: F, texture: { sampleType: 'float' } },
        { binding: 1, visibility: F, sampler: { type: 'filtering' } },
        { binding: 2, visibility: F, buffer: { type: 'uniform' } },
        { binding: 3, visibility: F, texture: { sampleType: 'float' } },
        { binding: 4, visibility: F, buffer: { type: 'uniform' } },
      ],
    });
    this.presentPipeline = device.createRenderPipeline({
      label: 'present',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.presentBgl] }),
      vertex: { module: presentModule, entryPoint: 'vs' },
      fragment: { module: presentModule, entryPoint: 'fs', targets: [{ format: this.outFormat }] },
      primitive: { topology: 'triangle-list' },
    });
    this.controller = new OrbitController(canvas, () => ({ ...this.orbit, target: [...this.orbit.target] }), (o) => { this.orbit = o; this.viewOverride = null; }, () => this.requestFrame());
  }

  // ---------- public API ----------

  /**
   * `live: true` marks a state that is still growing: the distance field and the band statistics are then rebuilt at most
   * every `liveFieldMs` (the cells and crystals are always current, only the blurred field lags by a few steps; the loop
   * catches up once growth pauses). A state without `live` (the finished simulation, a test volume) always rebuilds.
   */
  setState(state: SimGpuState, opts: { live?: boolean } = {}) {
    const { device } = this.gpu;
    this.state = state;
    if (!this.df || this.df.n !== state.grid.n) {
      this.df?.destroy();
      this.df = new DistanceField(device, state.grid.n);
      this.dfVersion = -1;
    }
    if (this.dfVersion !== state.version || this.dfCell !== state.cell) {
      const due = fieldRebuildDue({ live: !!opts.live, built: this.dfVersion >= 0, sameCells: this.dfCell === state.cell, nowMs: performance.now(), builtMs: this.fieldBuiltMs, intervalMs: this.liveFieldMs });
      if (due) this.rebuildField(state); else this.fieldStale = true;
    }
    this.sceneBg = device.createBindGroup({
      layout: this.sceneBgl,
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        { binding: 1, resource: { buffer: state.cell } },
        { binding: 2, resource: { buffer: state.born } },
        { binding: 3, resource: { buffer: state.crystals } },
        { binding: 4, resource: state.timeline.createView() },
        { binding: 5, resource: this.df.view },
        { binding: 6, resource: this.sampler },
      ],
    });
    if (this.isTilted() || this.cut?.drain) void this.prepareWater();
    this.requestFrame();
  }

  private rebuildField(state: SimGpuState) {
    this.df!.build(state.cell);
    this.dfVersion = state.version;
    this.dfCell = state.cell;
    this.dfBuilds++;
    this.fieldBuiltMs = performance.now();
    this.fieldStale = false;
    this.statsDone = this.runBandStats(state);
    this.requestFrame();
  }

  /**
   * The silica values in a timeline depend on the preset, so band opacity is normalised to the silica the agate itself
   * recorded: a histogram of timeline silica at the born time of every chalcedony and opal cell, mapped from its 10th to
   * its 90th percentile. Normalising over the whole timeline let the quartz and calcite stages (low silica) push every
   * agate band to milky. Read back once per structure change; the Look thresholds are used until it arrives.
   */
  /**
   * On the GPU, with no readback: a compute pass fills the histogram, a one-thread pass reads its percentiles and a buffer
   * copy puts the two numbers into the scene uniform buffer (vec4 24, x and y: bytes 384 to 391, which writeUniforms then
   * skips). Too little agate (fewer than 64 cells, or a range under 1 ppm) keeps DEFAULT_SILICA_RANGE. The percentile is the
   * first bin whose running count reaches q of the total, in integer arithmetic (acc * 10 >= total, acc * 10 >= 9 * total).
   */
  private runBandStats(state: SimGpuState): Promise<void> {
    const { device } = this.gpu;
    const BINS = 512, MAXPPM = 1024;
    if (!this.stats) {
      const histModule = device.createShaderModule({ label: 'agate band stats', code: materialWgsl() + /* wgsl */ `
        @group(0) @binding(0) var tl: texture_2d<f32>;
        @group(0) @binding(1) var<storage, read> cells: array<u32>;
        @group(0) @binding(2) var<storage, read> born: array<f32>;
        @group(0) @binding(3) var<storage, read_write> hist: array<atomic<u32>>;
        @group(0) @binding(4) var<uniform> P: vec4f; // total years, cell count, unused, unused
        @compute @workgroup_size(256) fn main(@builtin(global_invocation_id) g: vec3u) {
          let i = g.x + g.y * 65535u * 256u;
          if (i >= u32(P.y)) { return; }
          let m = cells[i] & 255u;
          if (!isBanded(m)) { return; }
          let b = born[i];
          if (b < 0.0) { return; }
          let S = i32(textureDimensions(tl).x);
          let x = clamp(b / P.x, 0.0, 1.0) * f32(S - 1);
          let si = textureLoad(tl, vec2i(i32(round(x)), 0), 0).y;
          let k = u32(clamp(si / ${MAXPPM}.0 * ${BINS}.0, 0.0, ${BINS - 1}.0));
          atomicAdd(&hist[k], 1u);
        }` });
      const pctModule = device.createShaderModule({ label: 'agate band percentiles', code: /* wgsl */ `
        @group(0) @binding(0) var<storage, read_write> hist: array<u32>;
        @group(0) @binding(1) var<storage, read_write> range: vec2f;
        fn pct(num: u32, total: u32) -> f32 {
          var acc = 0u;
          for (var k = 0u; k < ${BINS}u; k++) { acc += hist[k]; if (acc * 10u >= num * total) { return (f32(k) + 0.5) * ${MAXPPM}.0 / ${BINS}.0; } }
          return ${MAXPPM}.0;
        }
        @compute @workgroup_size(1) fn main() {
          var total = 0u;
          for (var k = 0u; k < ${BINS}u; k++) { total += hist[k]; }
          let lo = pct(1u, total);
          let hi = pct(9u, total);
          if (total < 64u || hi - lo <= 1.0) { range = vec2f(${DEFAULT_SILICA_RANGE[0]}.0, ${DEFAULT_SILICA_RANGE[1]}.0); } else { range = vec2f(lo, hi); }
        }` });
      const hist = device.createBuffer({ label: 'agate hist', size: BINS * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
      const range = device.createBuffer({ label: 'agate range', size: 8, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
      const params = device.createBuffer({ label: 'agate stats params', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const histPipe = device.createComputePipeline({ layout: 'auto', compute: { module: histModule, entryPoint: 'main' } });
      const pctPipe = device.createComputePipeline({ layout: 'auto', compute: { module: pctModule, entryPoint: 'main' } });
      const pctBg = device.createBindGroup({ layout: pctPipe.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: hist } },
        { binding: 1, resource: { buffer: range } },
      ] });
      this.stats = { hist, params, histPipe, pctPipe, pctBg };
      this.rangeBuf = range;
    }
    const { hist, params, histPipe, pctPipe, pctBg } = this.stats;
    const n = state.grid.n ** 3;
    device.queue.writeBuffer(params, 0, new Float32Array([state.totalYears, n, 0, 0]));
    const bg = device.createBindGroup({ layout: histPipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: state.timeline.createView() },
      { binding: 1, resource: { buffer: state.cell } },
      { binding: 2, resource: { buffer: state.born } },
      { binding: 3, resource: { buffer: hist } },
      { binding: 4, resource: { buffer: params } },
    ] });
    const groups = Math.ceil(n / 256);
    const enc = device.createCommandEncoder({ label: 'agate band stats' });
    enc.clearBuffer(hist);
    const pass = enc.beginComputePass();
    pass.setPipeline(histPipe);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(Math.min(groups, 65535), Math.ceil(groups / 65535));
    pass.setPipeline(pctPipe);
    pass.setBindGroup(0, pctBg);
    pass.dispatchWorkgroups(1);
    pass.end();
    enc.copyBufferToBuffer(this.rangeBuf!, 0, this.uniforms, SILICA_RANGE_OFFSET, 8);
    device.queue.submit([enc.finish()]);
    return device.queue.onSubmittedWorkDone().then(() => this.requestFrame());
  }
  private rangeBuf: GPUBuffer | null = null;

  /**
   * Cut along a plane (cm from the grid centre) or pass null for the whole geode. `open` 0..1 opens the halves like a book.
   * `keep` draws only half A (dot(normal, p) > offset) or half B, for a cut-away view. `water`: false (default) a cut geode has
   * spilled its water; true keeps the water pool as in the uncut geode (a cut-away window, water follows the tilt); 'drain'
   * lets the water run out over a few seconds and keeps what a half can hold (see water.ts). The drain starts when the
   * plane or style changes, not when `open` does, so a caller can animate `open` with the same plane.
   */
  setCut(plane: CutPlane | null, style: CutStyle = 'saw', open = 0, opts: { keep?: 'A' | 'B'; water?: boolean | 'drain' } = {}) {
    this.halvesFixed = null;
    this.cut = plane ? {
      plane: { normal: norm(plane.normal), offset: plane.offset }, style, open: Math.max(0, Math.min(1, open)), keep: opts.keep,
      water: !!opts.water, drain: opts.water === 'drain',
    } : null;
    if (!this.cut?.drain) this.drain = null;
    else {
      const n = this.cut.plane.normal;
      const key = [style, this.cut.plane.offset, ...n].map((v) => (typeof v === 'number' ? v.toFixed(5) : v)).join(',');
      if (this.drain?.key !== key) this.drain = { key, clock: 0, hold: holdSeconds(style), start: null, levelA: NaN, levelB: NaN, bandA: new Float32Array(0), bandB: new Float32Array(0) };
      void this.prepareWater();
    }
    this.requestFrame();
  }
  getCut() { return this.cut; }

  /**
   * Tilts the whole geode about the grid centre (radians): `angleX` about +X (a positive angle nods the top toward the viewer
   * at yaw 0), then `angleZ` about +Z. Gravity stays world -Y, so the water surface stays level and the vapour bubble
   * moves to the highest point of the cavity. The rock is opaque: the bubble is visible in a cut-away (`setCut` with `keep`
   * and `water: true`) or in an opened half. Call `prepareWater()` first so the surface can be placed (the hooks do).
   */
  setTilt(angleX: number, angleZ = 0) { this.setTiltMatrix(tiltMatrix(angleX, angleZ)); }
  /** The same with any rotation (model to world, row-major), for a drag that composes turns. */
  setTiltMatrix(m: Mat3) {
    this.tiltM = [...m] as Mat3;
    void this.prepareWater();
    this.requestFrame();
  }
  /** Model to world rotation of the tilt, row-major (identity when upright). */
  tiltMatrix(): Mat3 { return [...this.tiltM] as Mat3; }
  private isTilted() { return this.tiltM.some((v, i) => Math.abs(v - IDENTITY[i]) > 1e-9); }

  /** Overrides the bubble volume fraction (for example `enhydroBubbleFraction(trapC)`); null goes back to the Fluid and Gas counts of the cells. */
  setBubbleFraction(f: number | null) { this.bubbleOverride = f; this.drain = this.drain ? { ...this.drain, start: null } : null; this.requestFrame(); }

  /** Reads the cells back once per structure change and keeps the cavity as a point cloud; null without a state. */
  prepareWater(): Promise<CavityCloud | null> {
    const st = this.state;
    if (!st) return Promise.resolve(null);
    if (this.cloud && this.cloud.version === st.version && this.cloud.cell === st.cell) return Promise.resolve(this.cloud.data);
    if (this.cloudLoading) return this.cloudLoading;
    const n = st.grid.n;
    this.cloudLoading = readBuffer(this.gpu.device, st.cell, n * n * n * 4).then((raw) => {
      const data = buildCavityCloud(new Uint32Array(raw), n, st.grid.sizeCm);
      if (st === this.state) { this.cloud = { version: st.version, cell: st.cell, data }; this.requestFrame(); }
      return data;
    }).finally(() => { this.cloudLoading = null; });
    return this.cloudLoading;
  }

  /** What the water model sees: the bubble volume share, the level of the upright and of the tilted geode (cm along world up). */
  waterInfo() {
    const c = this.freshCloud();
    if (!c) return null;
    const bubble = bubbleFractionOf(c, this.bubbleOverride);
    return {
      bubbleFraction: bubble, waterFraction: 1 - bubble, cavityCells: c.fluidCells + c.gasCells,
      levelUpright: wholeWaterLevel(c, IDENTITY, bubble), levelTilted: wholeWaterLevel(c, this.tiltMatrix(), bubble),
      drain: this.drain ? { clock: this.drain.clock, levelA: this.drain.levelA, levelB: this.drain.levelB } : null,
    };
  }

  private freshCloud(): CavityCloud | null {
    const k = this.cloud, st = this.state;
    return k && st && k.version === st.version && k.cell === st.cell ? k.data : null;
  }

  /** Halves transforms stored with an exported state; set after setCut, cleared by the next setCut. */
  private halvesFixed: Halves | null = null;
  /** Use exactly these half transforms for the current cut (an imported state keeps the hinge it was exported with). */
  setHalves(h: Halves | null) { this.halvesFixed = h; }

  private halves(): Halves {
    return activeHalves(this.cut, this.halvesFixed, this.state!.grid.sizeCm)!;
  }
  /** The half transforms the renderer draws with (fixed ones from an import, else the book opening); null for the whole geode or no state. */
  getHalves(): Halves | null { return this.state ? activeHalves(this.cut, this.halvesFixed, this.state.grid.sizeCm) : null; }

  /** Levels (cm along world up) of the whole geode and of the two halves; null when the baked cell water is to be drawn. */
  private waterLevels(): { whole: number; a: number; b: number } | null {
    const c = this.freshCloud();
    if (!c || c.fluidCells + c.gasCells === 0) return null;
    const tilted = this.isTilted();
    if (!tilted && this.bubbleOverride === null && !this.cut?.drain) return null;
    const whole = wholeWaterLevel(c, this.tiltMatrix(), bubbleFractionOf(c, this.bubbleOverride));
    if (!this.cut?.drain || !this.drain) return { whole, a: whole, b: whole };
    this.initDrain(whole);
    return { whole, a: this.drain.levelA, b: this.drain.levelB };
  }

  private initDrain(whole: number) {
    const d = this.drain!, c = this.freshCloud()!, pl = this.cut!.plane;
    if (d.start !== null) return;
    d.start = whole; d.levelA = whole; d.levelB = whole;
    d.bandA = openingBand(c, pl.normal, pl.offset, 'A');
    d.bandB = openingBand(c, pl.normal, pl.offset, 'B');
  }

  private drainTargets(): { a: number; b: number } {
    const d = this.drain!;
    const h = this.halves();
    const t = this.tiltMatrix();
    return { a: Math.min(d.start!, spillHeight(d.bandA, h.rotA, h.hinge, t)), b: Math.min(d.start!, spillHeight(d.bandB, h.rotB, h.hinge, t)) };
  }

  /** Advances the drain clock of a cut geode by `dt` seconds (the frame loop does this with real time unless `manualWaterClock`). */
  stepWater(dt: number) {
    const d = this.drain;
    const c = this.freshCloud();
    if (!d || !this.cut?.drain || !c) return;
    this.initDrain(wholeWaterLevel(c, this.tiltMatrix(), bubbleFractionOf(c, this.bubbleOverride)));
    const before = d.clock;
    d.clock += dt;
    const eff = Math.max(0, d.clock - Math.max(d.hold, before)); // time past the hold in this step
    if (eff > 0) {
      const tg = this.drainTargets();
      d.levelA = drainStep(d.levelA, tg.a, eff);
      d.levelB = drainStep(d.levelB, tg.b, eff);
    }
    this.requestFrame();
  }

  /** True while the water of a cut geode is still moving (the loop keeps drawing frames). */
  private waterBusy(): boolean {
    const d = this.drain;
    if (!d || !this.cut?.drain || !this.freshCloud() || d.start === null) return !!d && !!this.cut?.drain;
    if (d.clock < d.hold) return true;
    const tg = this.drainTargets();
    return d.levelA - tg.a > 1e-3 || d.levelB - tg.b > 1e-3;
  }

  /** An orbit (any subset of its fields) or a look-at view. */
  setCamera(c: Partial<OrbitCamera> | ViewCamera) {
    if ('eye' in c) { this.orbit = orbitFromView(c); this.viewOverride = c.up && Math.abs(c.up[1]) < 0.99 ? c : null; }
    else { this.orbit = { ...this.orbit, ...c, target: c.target ? [...c.target] : this.orbit.target }; this.viewOverride = null; }
    this.requestFrame();
  }
  getCamera(): OrbitCamera { return { ...this.orbit, target: [...this.orbit.target] }; }

  setLook(look: Look | string) {
    this.look = typeof look === 'string' ? LOOKS[look] ?? LOOKS.parana : look;
    this.requestFrame();
  }
  getLook(): Look { return this.look; }

  /**
   * Highlight part of the geode (issue 73, `highlight.ts`): the rest is dimmed and the part gets an outline. Display only;
   * `null` (the default) renders exactly as without it.
   */
  setHighlight(h: Highlight | null) {
    if (sameHighlight(h, this.highlight)) return;
    this.highlight = h ? { ...h } : null;
    this.requestFrame();
  }
  getHighlight(): Highlight | null { return this.highlight; }

  /** Heat treatment temperature in °C (0 = untreated): recolours the crystals at once, no regrow (heat.ts). */
  setHeat(tC: number) {
    const v = Number.isFinite(tC) ? Math.max(0, tC) : 0;
    if (v === this.heatC) return;
    this.heatC = v;
    this.requestFrame();
  }

  /** Called after every rendered frame by the loop started with start(). */
  start(onFrame?: () => void) {
    this.onFrame = onFrame ?? null;
    if (!this.raf) this.loop();
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
  private dirty = true;
  requestFrame() { this.dirty = true; }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = this.lastLoopMs ? Math.min(0.1, (now - this.lastLoopMs) / 1000) : 0;
    this.lastLoopMs = now;
    if (this.drain && !this.manualWaterClock) { this.stepWater(dt); if (this.waterBusy()) this.dirty = true; }
    if (this.fieldStale && this.state && now - this.fieldBuiltMs >= this.liveFieldMs) this.rebuildField(this.state);
    if (!this.dirty) return;
    this.dirty = false;
    this.render();
    this.onFrame?.();
  };

  resize(width?: number, height?: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(width ?? this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(height ?? this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.dirty = true; }
  }

  render() {
    if (!this.state || !this.sceneBg || !this.df) return;
    const { device } = this.gpu;
    if (this.autoResize) this.resize();
    const cw = this.canvas.width, ch = this.canvas.height;
    const sw = Math.max(1, Math.round(cw * this.scale)), sh = Math.max(1, Math.round(ch * this.scale));
    if (!this.sceneTex || this.sceneTex.width !== sw || this.sceneTex.height !== sh) {
      this.sceneTex?.destroy();
      this.hlTex?.destroy();
      this.sceneTex = device.createTexture({ label: 'scene', size: [sw, sh], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      this.hlTex = device.createTexture({ label: 'highlight', size: [sw, sh], format: 'r8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      this.presentBg = device.createBindGroup({ layout: this.presentBgl, entries: [
        { binding: 0, resource: this.sceneTex.createView() },
        { binding: 1, resource: this.presentSampler },
        { binding: 2, resource: { buffer: this.presentUniforms } },
        { binding: 3, resource: this.hlTex.createView() },
        { binding: 4, resource: { buffer: this.highlightUniforms } },
      ] });
    }
    this.framesRendered++;
    this.writeUniforms(sw, sh);
    // every uniform except the silica range at bytes 384 to 391, which the band statistics pass writes on the GPU
    device.queue.writeBuffer(this.uniforms, 0, this.ubo.buffer as ArrayBuffer, 0, SILICA_RANGE_OFFSET);
    device.queue.writeBuffer(this.uniforms, SILICA_RANGE_OFFSET + 8, this.ubo.buffer as ArrayBuffer, SILICA_RANGE_OFFSET + 8, this.ubo.byteLength - SILICA_RANGE_OFFSET - 8);
    device.queue.writeBuffer(this.presentUniforms, 0, new Float32Array([this.look.exposure, 0.35, this.look.saturation, this.look.warmth ?? 0]));
    // outline offset: about 1.5 display pixels, at least one scene texel
    const hlOn = highlightUniform(this.highlight).flags !== 0;
    device.queue.writeBuffer(this.highlightUniforms, 0, new Float32Array([hlOn ? 1 : 0, Math.max(1.5 / cw, 1 / sw), Math.max(1.5 / ch, 1 / sh), 0]));
    const enc = device.createCommandEncoder();
    const timed = this.wantTiming && this.gpu.timestamps;
    if (timed && !this.timer) {
      this.timer = {
        set: device.createQuerySet({ type: 'timestamp', count: 2 }),
        resolve: device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        read: device.createBuffer({ size: 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
      };
    }
    const p1 = enc.beginRenderPass({
      colorAttachments: [
        { view: this.sceneTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } },
        { view: this.hlTex!.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } },
      ],
      ...(timed ? { timestampWrites: { querySet: this.timer!.set, beginningOfPassWriteIndex: 0 } } : {}),
    });
    p1.setPipeline(this.scenePipeline);
    p1.setBindGroup(0, this.sceneBg);
    p1.draw(3);
    p1.end();
    let target: GPUTexture;
    if (this.ctx) target = this.ctx.getCurrentTexture();
    else {
      if (!this.outTex || this.outTex.width !== cw || this.outTex.height !== ch) {
        this.outTex?.destroy();
        this.outTex = device.createTexture({ label: 'offscreen out', size: [cw, ch], format: this.outFormat, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
      }
      target = this.outTex;
    }
    const p2 = enc.beginRenderPass({
      colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
      ...(timed ? { timestampWrites: { querySet: this.timer!.set, endOfPassWriteIndex: 1 } } : {}),
    });
    p2.setPipeline(this.presentPipeline);
    p2.setBindGroup(0, this.presentBg!);
    p2.draw(3);
    p2.end();
    if (timed) {
      enc.resolveQuerySet(this.timer!.set, 0, 2, this.timer!.resolve, 0);
      enc.copyBufferToBuffer(this.timer!.resolve, 0, this.timer!.read, 0, 16);
      this.pendingTiming = this.timer!.read;
    }
    let readback: GPUBuffer | null = null;
    const bytesPerRow = Math.ceil((cw * 4) / 256) * 256;
    if (this.wantCapture && !this.ctx) {
      readback = device.createBuffer({ size: bytesPerRow * ch, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: target }, { buffer: readback, bytesPerRow }, [cw, ch]);
    }
    device.queue.submit([enc.finish()]);
    if (readback) { this.pendingReadback = { buffer: readback, bytesPerRow, width: cw, height: ch }; this.wantCapture = false; }
  }

  // Timestamp queries around the scene and present passes (benchmark only).
  private timer: { set: GPUQuerySet; resolve: GPUBuffer; read: GPUBuffer } | null = null;
  private wantTiming = false;
  private pendingTiming: GPUBuffer | null = null;
  private wantCapture = false;
  private pendingReadback: { buffer: GPUBuffer; bytesPerRow: number; width: number; height: number } | null = null;
  /** Offscreen mode only: renders one frame and returns its pixels as tightly packed RGBA8. */
  async capture(): Promise<{ width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }> {
    if (this.ctx) throw new Error('capture() needs an offscreen renderer');
    this.wantCapture = true;
    this.render();
    const rb = this.pendingReadback;
    this.pendingReadback = null;
    if (!rb) throw new Error('nothing to capture');
    await rb.buffer.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(rb.buffer.getMappedRange());
    const out = new Uint8ClampedArray(new ArrayBuffer(rb.width * rb.height * 4));
    for (let y = 0; y < rb.height; y++) out.set(src.subarray(y * rb.bytesPerRow, y * rb.bytesPerRow + rb.width * 4), y * rb.width * 4);
    rb.buffer.unmap();
    rb.buffer.destroy();
    return { width: rb.width, height: rb.height, data: out };
  }

  /**
   * Rebuilds the distance field and then the band statistics of the current state, each timed to completion with the GPU
   * otherwise idle (wall clock around onSubmittedWorkDone): how much a live growth frame spends on them.
   */
  async profileRebuild(): Promise<{ dfMs: number; statsMs: number }> {
    const st = this.state;
    if (!st || !this.df) throw new Error('no state');
    await this.idle();
    const t0 = performance.now();
    this.df.build(st.cell);
    await this.gpu.device.queue.onSubmittedWorkDone();
    const t1 = performance.now();
    this.statsDone = this.runBandStats(st);
    await this.statsDone;
    return { dfMs: t1 - t0, statsMs: performance.now() - t1 };
  }

  /** Resolves when the GPU finished everything submitted so far. */
  async idle() { await this.statsDone; await this.gpu.device.queue.onSubmittedWorkDone(); }

  /** Renders `frames` frames back to back, waiting for the GPU after each, and reports wall-clock ms per frame (and GPU ms when timestamp queries exist). */
  async benchmark(frames = 30, warmup = 4): Promise<FrameStats> {
    for (let i = 0; i < warmup; i++) { this.render(); await this.idle(); }
    const times: number[] = [];
    const gpu: number[] = [];
    this.wantTiming = true;
    try {
      for (let i = 0; i < frames; i++) {
        const t0 = performance.now();
        this.render();
        await this.idle();
        times.push(performance.now() - t0);
        const rb = this.pendingTiming;
        this.pendingTiming = null;
        if (rb) {
          await rb.mapAsync(GPUMapMode.READ);
          const [a, b] = new BigUint64Array(rb.getMappedRange().slice(0));
          rb.unmap();
          if (b > a) gpu.push(Number(b - a) / 1e6);
        }
      }
    } finally { this.wantTiming = false; }
    const stat = (v: number[]) => { const s = [...v].sort((x, y) => x - y); return { mean: s.reduce((x, y) => x + y, 0) / s.length, median: s[Math.floor(s.length / 2)], p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))], min: s[0], max: s[s.length - 1] }; };
    const w = stat(times);
    this.lastFrameMs = w.mean;
    const g = gpu.length ? stat(gpu) : null;
    return { frames, meanMs: w.mean, medianMs: w.median, p95Ms: w.p95, minMs: w.min, maxMs: w.max, gpuMeanMs: g?.mean ?? null, gpuMedianMs: g?.median ?? null };
  }

  /** Picks the largest render scale (1, 0.75, 0.5) whose median GPU frame time stays under `targetMs` for the current view. */
  async autoScale(targetMs = 14): Promise<number> {
    for (const s of [1, 0.75]) {
      this.scale = s;
      if ((await this.benchmark(8, 3)).medianMs <= targetMs) return s;
    }
    this.scale = 0.5;
    return 0.5;
  }

  dispose() {
    this.stop();
    this.controller.destroy();
    this.df?.destroy();
    this.sceneTex?.destroy();
    this.hlTex?.destroy();
    this.highlightUniforms.destroy();
    this.timer?.set.destroy(); this.timer?.resolve.destroy(); this.timer?.read.destroy();
    this.stats?.hist.destroy(); this.stats?.params.destroy(); this.rangeBuf?.destroy();
  }

  // ---------- internals ----------

  private writeUniforms(w: number, h: number) {
    const st = this.state!;
    const u = this.ubo;
    const cm = st.grid.sizeCm / st.grid.n; // cm per cell
    const v4 = (i: number, a = 0, b = 0, c = 0, d = 0) => { u[i * 4] = a; u[i * 4 + 1] = b; u[i * 4 + 2] = c; u[i * 4 + 3] = d; };
    const basis = this.viewOverride ? viewBasis(this.viewOverride) : orbitBasis(this.orbit);
    const k = 1 / cm;
    v4(0, basis.eye[0] * k, basis.eye[1] * k, basis.eye[2] * k);
    v4(1, ...basis.right);
    v4(2, ...basis.up);
    v4(3, ...basis.fwd);
    v4(4, basis.tanHalfFov * (w / h), basis.tanHalfFov, w, h);
    v4(5, st.grid.n, cm, st.totalYears, 4096);
    let style = 0, open = 0, fracAmp = 0;
    let ident = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    let rtA = ident, rtB = ident;
    let hinge: [number, number, number] = [0, 0, 0];
    if (this.cut) {
      style = this.cut.style === 'crack' ? 1 : 2;
      open = this.cut.open;
      fracAmp = this.cut.style === 'crack' ? 0.2 / cm : 0;
      const n = this.cut.plane.normal;
      v4(6, n[0], n[1], n[2], this.cut.plane.offset / cm);
      const hv = this.halves();
      hinge = [hv.hinge[0] / cm, hv.hinge[1] / cm, hv.hinge[2] / cm];
      const rows = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; // rows of R^T = columns of R
      rtA = rows(hv.rotA); rtB = rows(hv.rotB);
    } else {
      v4(6, 0, 1, 0, 0);
    }
    v4(7, style, open, fracAmp, !this.cut || this.cut.water || this.cut.drain ? 1 : 0);
    v4(8, hinge[0], hinge[1], hinge[2], this.cut?.keep === 'A' ? 1 : this.cut?.keep === 'B' ? 2 : 0);
    for (let r = 0; r < 3; r++) v4(9 + r, rtA[r * 3], rtA[r * 3 + 1], rtA[r * 3 + 2]);
    for (let r = 0; r < 3; r++) v4(12 + r, rtB[r * 3], rtB[r * 3 + 1], rtB[r * 3 + 2]);
    const L = this.look;
    v4(15, ...L.exteriorA);
    v4(16, ...L.exteriorB);
    v4(17, ...L.rust);
    v4(18, ...L.celadonite);
    v4(19, ...L.host);
    v4(20, ...L.amethystSigma, L.amethystGain);
    v4(21, ...L.smokySigma, L.smokyGain);
    v4(22, ...L.bandClear);
    v4(23, ...L.bandMilky);
    v4(24, DEFAULT_SILICA_RANGE[0], DEFAULT_SILICA_RANGE[1], L.agateDepthCm, L.exposure); // x, y: overwritten on the GPU, see runBandStats
    v4(25, L.sparkle, L.exteriorRough, performance.now() / 1000, L.crystalMilk);
    v4(26, ...L.background);
    v4(27, ...L.calciteSigma, L.calciteIor);
    v4(28, L.calciteMilk, L.amethystFeLo, L.amethystFeHi, L.agateGain);
    const wl = this.waterLevels();
    v4(29, wl ? 1 : 0, (wl?.whole ?? 0) / cm, (wl?.a ?? 0) / cm, (wl?.b ?? 0) / cm);
    const tm = this.tiltMatrix(); // the shader wants the rows of its transpose (world to model)
    v4(30, tm[0], tm[3], tm[6]); v4(31, tm[1], tm[4], tm[7]); v4(32, tm[2], tm[5], tm[8]);
    const hc = heatColour(this.heatC);
    v4(33, hc.amethyst, hc.smoky, hc.citrine, hc.prasiolite);
    v4(34, ...CITRINE_SIGMA); v4(35, ...PRASIOLITE_SIGMA);
    const F = L.fibrous ?? DEFAULT_FIBROUS;
    v4(36, ...F.pale, F.fibreContrast);
    v4(37, ...F.brown, F.fibreFreq);
    // highlight (issue 73): a vec4u (mask, born lo and hi as f32 bits, flags); the born range goes in through the f32 view
    const hl = highlightUniform(this.highlight);
    v4(38, 0, hl.lo, hl.hi, 0);
    this.uboU32[38 * 4] = hl.mask;
    this.uboU32[38 * 4 + 3] = hl.flags;
    // optics table (minerals.ts): row per mineral; the look knobs of quartz and calcite override the defaults of those two rows
    this.minerals.forEach((m, i) => {
      const o = m.optics;
      if (!o) return;
      let { ior, sigma, milk } = o;
      if (m.id === 'quartz') milk = L.crystalMilk;
      else if (m.id === 'calcite') { ior = L.calciteIor; sigma = L.calciteSigma; milk = L.calciteMilk; }
      // heat dial: a mineral with annealing colour centres (celestine) loses its absorption (heat.ts bleachShare); 1 at heat 0, so nothing moves untreated
      if (o.heatBleachC) { const k = bleachShare(o.heatBleachC, this.heatC); sigma = [sigma[0] * k, sigma[1] * k, sigma[2] * k]; }
      const b = UNIFORM_VEC4S_BASE + i * OPTICS_VEC4S;
      v4(b, ior, o.iorE ?? ior, milk, OPTICS_MODELS.indexOf(o.model));
      v4(b + 1, ...sigma, o.bleachC ?? 1);
      v4(b + 2, ...(o.f0 ?? [0.5, 0.5, 0.5]), m.id === 'calcite' ? L.calciteFeGain ?? 0 : 0);
    });
  }
}
