// The renderer. Reads a SimGpuState (never writes it) and draws it with one ray marcher.
//
//   const r = new Renderer(gpu, canvas);
//   r.setState(state);                 // rebuilds the distance field only when state.version changes
//   r.setCut({ normal, offset }, 'crack', 0.8);   // or r.setCut(null)
//   r.setCamera({ yaw, pitch, distance, target }) // or a look-at view
//   r.render();
import type { Gpu } from '../gpu';
import type { SimGpuState } from '../sim/layout';
import { OrbitController, defaultOrbit, orbitBasis, orbitFromView, viewBasis, type OrbitCamera, type ViewCamera } from './camera';
import { halvesTransform, norm, type CutPlane, type CutStyle } from './cut';
import { DistanceField } from './distanceField';
import { LOOKS, type Look } from './look';
import { PRESENT_WGSL, UNIFORM_VEC4S, sceneWgsl } from './sceneShader';

/** Timeline silica (ppm) of a clear and of a fully milky band when the cell histogram has too little agate to measure them (these were the look knobs silicaClear and silicaMilky). */
const DEFAULT_SILICA_RANGE: [number, number] = [240, 520];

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
  private ubo = new Float32Array(UNIFORM_VEC4S * 4);

  private state: SimGpuState | null = null;
  private df: DistanceField | null = null;
  private dfVersion = -1;
  private dfCell: GPUBuffer | null = null;
  private sceneBg: GPUBindGroup | null = null;
  private sceneTex: GPUTexture | null = null;
  private presentBg: GPUBindGroup | null = null;

  private orbit: OrbitCamera = defaultOrbit();
  private viewOverride: ViewCamera | null = null;
  private cut: { plane: CutPlane; style: CutStyle; open: number; keep?: 'A' | 'B'; water: boolean } | null = null;
  private look: Look = LOOKS.parana;
  /** Fraction of the canvas resolution the marcher renders at (upsampled when presenting). */
  scale = 1;
  autoResize = true;
  private controller: OrbitController;
  private raf = 0;
  private onFrame: (() => void) | null = null;
  lastFrameMs = 0;
  /** Silica (ppm) that maps to a clear and to a milky agate band, measured from the timeline of the current state. */
  private silicaRange: [number, number] | null = null;
  private statsPipeline: GPUComputePipeline | null = null;
  private statsDone: Promise<void> = Promise.resolve();
  /** How many times the distance field was rebuilt. */
  dfBuilds = 0;

  /**
   * `offscreen: true` never touches the canvas swap chain: frames go to an internal texture that capture() reads back.
   * Headless Chrome on this machine's Vulkan stack loses the device on the first getCurrentTexture(), so the automated
   * runs use it.
   */
  constructor(private gpu: Gpu, private canvas: HTMLCanvasElement, opts: { offscreen?: boolean } = {}) {
    const { device } = gpu;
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
    this.presentUniforms = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    this.sceneModule = device.createShaderModule({ label: 'scene', code: sceneWgsl() });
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
      fragment: { module: this.sceneModule, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list' },
    });
    const presentModule = device.createShaderModule({ label: 'present', code: PRESENT_WGSL });
    this.presentBgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: F, texture: { sampleType: 'float' } },
        { binding: 1, visibility: F, sampler: { type: 'filtering' } },
        { binding: 2, visibility: F, buffer: { type: 'uniform' } },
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

  setState(state: SimGpuState) {
    const { device } = this.gpu;
    this.state = state;
    if (!this.df || this.df.n !== state.grid.n) {
      this.df?.destroy();
      this.df = new DistanceField(device, state.grid.n);
      this.dfVersion = -1;
    }
    if (this.dfVersion !== state.version || this.dfCell !== state.cell) {
      this.df.build(state.cell);
      this.dfVersion = state.version;
      this.dfCell = state.cell;
      this.dfBuilds++;
      void this.analyzeTimeline(state);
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
    this.requestFrame();
  }

  /**
   * The silica values in a timeline depend on the preset, so band opacity is normalised to the silica the agate itself
   * recorded: a histogram of timeline silica at the born time of every chalcedony and opal cell, mapped from its 10th to
   * its 90th percentile. Normalising over the whole timeline let the quartz and calcite stages (low silica) push every
   * agate band to milky. Read back once per structure change; the Look thresholds are used until it arrives.
   */
  private analyzeTimeline(state: SimGpuState) {
    this.statsDone = this.runBandStats(state);
  }
  private async runBandStats(state: SimGpuState) {
    const { device } = this.gpu;
    const BINS = 512, MAXPPM = 1024;
    if (!this.statsPipeline) {
      const module = device.createShaderModule({ label: 'agate band stats', code: /* wgsl */ `
        @group(0) @binding(0) var tl: texture_2d<f32>;
        @group(0) @binding(1) var<storage, read> cells: array<u32>;
        @group(0) @binding(2) var<storage, read> born: array<f32>;
        @group(0) @binding(3) var<storage, read_write> hist: array<atomic<u32>>;
        @group(0) @binding(4) var<uniform> P: vec4f; // total years, cell count, unused, unused
        @compute @workgroup_size(256) fn main(@builtin(global_invocation_id) g: vec3u) {
          let i = g.x + g.y * 65535u * 256u;
          if (i >= u32(P.y)) { return; }
          let m = cells[i] & 255u;
          if (m != 3u && m != 4u) { return; }
          let b = born[i];
          if (b < 0.0) { return; }
          let S = i32(textureDimensions(tl).x);
          let x = clamp(b / P.x, 0.0, 1.0) * f32(S - 1);
          let si = textureLoad(tl, vec2i(i32(round(x)), 0), 0).y;
          let k = u32(clamp(si / ${MAXPPM}.0 * ${BINS}.0, 0.0, ${BINS - 1}.0));
          atomicAdd(&hist[k], 1u);
        }` });
      this.statsPipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
    }
    const n = state.grid.n ** 3;
    const hist = device.createBuffer({ size: BINS * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const rb = device.createBuffer({ size: BINS * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const params = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(params, 0, new Float32Array([state.totalYears, n, 0, 0]));
    const bg = device.createBindGroup({ layout: this.statsPipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: state.timeline.createView() },
      { binding: 1, resource: { buffer: state.cell } },
      { binding: 2, resource: { buffer: state.born } },
      { binding: 3, resource: { buffer: hist } },
      { binding: 4, resource: { buffer: params } },
    ] });
    const groups = Math.ceil(n / 256);
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(this.statsPipeline);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(Math.min(groups, 65535), Math.ceil(groups / 65535));
    pass.end();
    enc.copyBufferToBuffer(hist, 0, rb, 0, BINS * 4);
    device.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const h = Array.from(new Uint32Array(rb.getMappedRange().slice(0)));
    rb.unmap(); rb.destroy(); hist.destroy(); params.destroy();
    if (state !== this.state) return;
    const total = h.reduce((a, b) => a + b, 0);
    if (total < 64) { this.silicaRange = null; this.requestFrame(); return; }
    const pct = (q: number) => { let acc = 0; for (let k = 0; k < BINS; k++) { acc += h[k]; if (acc >= q * total) return (k + 0.5) * MAXPPM / BINS; } return MAXPPM; };
    const lo = pct(0.1), hi = pct(0.9);
    this.silicaRange = hi - lo > 1 ? [lo, hi] : null;
    this.requestFrame();
  }

  /**
   * Cut along a plane (cm from the grid centre) or pass null for the whole geode. `open` 0..1 opens the halves like a book.
   * `keep` draws only half A (dot(normal, p) > offset) or half B, for a cut-away view; `water` keeps the water pool in the
   * cut geode (by default a cut geode has spilled it).
   */
  setCut(plane: CutPlane | null, style: CutStyle = 'saw', open = 0, opts: { keep?: 'A' | 'B'; water?: boolean } = {}) {
    this.cut = plane ? { plane: { normal: norm(plane.normal), offset: plane.offset }, style, open: Math.max(0, Math.min(1, open)), keep: opts.keep, water: !!opts.water } : null;
    this.requestFrame();
  }
  getCut() { return this.cut; }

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
      this.sceneTex = device.createTexture({ label: 'scene', size: [sw, sh], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      this.presentBg = device.createBindGroup({ layout: this.presentBgl, entries: [
        { binding: 0, resource: this.sceneTex.createView() },
        { binding: 1, resource: this.presentSampler },
        { binding: 2, resource: { buffer: this.presentUniforms } },
      ] });
    }
    this.writeUniforms(sw, sh);
    device.queue.writeBuffer(this.uniforms, 0, this.ubo.buffer as ArrayBuffer, 0, this.ubo.byteLength);
    device.queue.writeBuffer(this.presentUniforms, 0, new Float32Array([this.look.exposure, 0.35, this.look.saturation, 0]));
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
      colorAttachments: [{ view: this.sceneTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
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
    this.timer?.set.destroy(); this.timer?.resolve.destroy(); this.timer?.read.destroy();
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
      const hv = halvesTransform(this.cut.plane, open, 0.42 * st.grid.sizeCm, 0.12, [0, 0, 1]);
      hinge = [hv.hinge[0] / cm, hv.hinge[1] / cm, hv.hinge[2] / cm];
      const rows = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]; // rows of R^T = columns of R
      rtA = rows(hv.rotA); rtB = rows(hv.rotB);
    } else {
      v4(6, 0, 1, 0, 0);
    }
    v4(7, style, open, fracAmp, !this.cut || this.cut.water ? 1 : 0);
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
    v4(24, this.silicaRange?.[0] ?? DEFAULT_SILICA_RANGE[0], this.silicaRange?.[1] ?? DEFAULT_SILICA_RANGE[1], L.agateDepthCm, L.exposure);
    v4(25, L.sparkle, L.exteriorRough, performance.now() / 1000, L.crystalMilk);
    v4(26, ...L.background);
    v4(27, ...L.calciteSigma, L.calciteIor);
    v4(28, L.calciteMilk, L.amethystFeLo, L.amethystFeHi, L.agateGain);
  }
}
