// Signed distance field over the grid by jump flooding (compute). Rebuilt only when SimGpuState.version changes.
//
// Output: a 3D rgba16float texture, one texel per cell, sampled with trilinear filtering by the ray marcher.
//   r  signed distance to the solid surface in cell units: positive in void cells (outside air, cavity, water),
//      negative in solid cells, zero half way between a solid and a void cell centre.
//   g  1 when the nearest surface faces the outside air (exterior), 0 when it faces the cavity.
//   b  1 when the cell (or, for solid cells, the nearest void cell) is water (Fluid), else 0.
//   a  1 when that cell is cavity void (Fluid or Gas), else 0: the space tilted or draining water may occupy.
//
// Solid, void, water and outside are decided by the material class flags of layout.ts (MATERIALS), generated into the shader by materialWgsl().

import { materialWgsl } from '../sim/materials';

const WGSL = /* wgsl */ `
struct Params { n: u32, step: u32, mode: u32, pad: u32 }
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> cells: array<u32>;
@group(0) @binding(2) var<storage, read_write> seedA: array<u32>;
@group(0) @binding(3) var<storage, read_write> seedB: array<u32>;
@group(0) @binding(4) var<storage, read> seedC: array<u32>;
@group(0) @binding(5) var<storage, read> seedD: array<u32>;
@group(0) @binding(6) var df: texture_storage_3d<rgba16float, write>;
@group(0) @binding(7) var src: texture_3d<f32>;

const NONE = 0xffffffffu;

fn isSolidCell(c: u32) -> bool { return isSolid(c & 255u); }
fn pack(p: vec3u) -> u32 { return p.x | (p.y << 10u) | (p.z << 20u); }
fn unpack(s: u32) -> vec3f { return vec3f(f32(s & 1023u), f32((s >> 10u) & 1023u), f32((s >> 20u) & 1023u)); }
fn idx(p: vec3u) -> u32 { return p.x + P.n * (p.y + P.n * p.z); }

@compute @workgroup_size(4, 4, 4)
fn init(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= P.n || g.y >= P.n || g.z >= P.n) { return; }
  let me = isSolidCell(cells[idx(g)]);
  // mode 0: seeds are solid cells touching void. mode 1: seeds are void cells touching solid.
  var seed = NONE;
  if (me == (P.mode == 0u)) {
    var touch = false;
    for (var k = 0; k < 6; k++) {
      var d = vec3i(0);
      if (k == 0) { d.x = 1; } else if (k == 1) { d.x = -1; } else if (k == 2) { d.y = 1; } else if (k == 3) { d.y = -1; } else if (k == 4) { d.z = 1; } else { d.z = -1; }
      let q = vec3i(g) + d;
      if (any(q < vec3i(0)) || any(q >= vec3i(i32(P.n)))) { continue; }
      if (isSolidCell(cells[idx(vec3u(q))]) != me) { touch = true; }
    }
    if (touch) { seed = pack(g); }
  }
  if (P.mode == 0u) { seedA[idx(g)] = seed; } else { seedB[idx(g)] = seed; }
}

// One jump flooding pass. mode 0 reads seedC and writes seedA; mode 1 reads seedD and writes seedB.
@compute @workgroup_size(4, 4, 4)
fn jump(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= P.n || g.y >= P.n || g.z >= P.n) { return; }
  let me = vec3f(g);
  var best = NONE; var bestD = 1e30;
  let st = i32(P.step);
  for (var dz = -1; dz <= 1; dz++) { for (var dy = -1; dy <= 1; dy++) { for (var dx = -1; dx <= 1; dx++) {
    let q = vec3i(g) + vec3i(dx, dy, dz) * st;
    if (any(q < vec3i(0)) || any(q >= vec3i(i32(P.n)))) { continue; }
    var s = NONE;
    if (P.mode == 0u) { s = seedC[idx(vec3u(q))]; } else { s = seedD[idx(vec3u(q))]; }
    if (s == NONE) { continue; }
    let d = unpack(s) - me;
    let dd = dot(d, d);
    if (dd < bestD) { bestD = dd; best = s; }
  }}}
  if (P.mode == 0u) { seedA[idx(g)] = best; } else { seedB[idx(g)] = best; }
}

@compute @workgroup_size(4, 4, 4)
fn finalize(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= P.n || g.y >= P.n || g.z >= P.n) { return; }
  let c = cells[idx(g)];
  let me = vec3f(g);
  var phi = 1000.0; var ext = 0.0; var water = 0.0; var cav = 0.0;
  if (!isSolidCell(c)) {
    let s = seedC[idx(g)]; // mode 0 result
    if (s != NONE) { phi = length(unpack(s) - me) - 0.5; }
    ext = select(0.0, 1.0, isOutside(c & 255u));
    water = select(0.0, 1.0, isWater(c & 255u));
    cav = select(0.0, 1.0, isVoid(c & 255u));
  } else {
    let s = seedD[idx(g)]; // mode 1 result
    if (s != NONE) {
      phi = -(length(unpack(s) - me) - 0.5);
      let vc = cells[idx(vec3u(unpack(s)))] & 255u;
      ext = select(0.0, 1.0, isOutside(vc));
      water = select(0.0, 1.0, isWater(vc));
      cav = select(0.0, 1.0, isVoid(vc));
    } else { phi = -1000.0; }
  }
  textureStore(df, g, vec4f(phi, ext, water, cav));
}
`;

// Binary occupancy gives a stair-stepped zero level (the distance of a staircase is a sawtooth). A binomial blur of the
// signed distance, a few cells wide, turns the stairs into a smooth surface; the exterior and the cavity wall then need
// no further smoothing. The g, b and a channels (exterior, water, cavity void: Fluid or Gas) pass through unblurred.
const BLUR_WGSL = /* wgsl */ `
@compute @workgroup_size(4, 4, 4)
fn blur(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= P.n || g.y >= P.n || g.z >= P.n) { return; }
  var axis = vec3i(0);
  if (P.step == 0u) { axis.x = 1; } else if (P.step == 1u) { axis.y = 1; } else { axis.z = 1; }
  let n = i32(P.n);
  let w = array<f32, 5>(1.0, 4.0, 6.0, 4.0, 1.0);
  var acc = 0.0;
  for (var k = -2; k <= 2; k++) {
    let q = clamp(vec3i(g) + axis * k, vec3i(0), vec3i(n - 1));
    acc += w[k + 2] * textureLoad(src, q, 0).r;
  }
  let c = textureLoad(src, vec3i(g), 0);
  textureStore(df, g, vec4f(acc / 16.0, c.g, c.b, c.a));
}
`;

/** Rounds of the 5-tap binomial blur on the signed distance (each is about one cell of sigma). */
const BLUR_ROUNDS = 2;

/**
 * Whether a changed state needs the distance field rebuilt now. A finished state (not `live`), a first build and a new cell
 * buffer always do; a growing one waits until `intervalMs` have passed since the last build.
 */
export function fieldRebuildDue(o: { live: boolean; built: boolean; sameCells: boolean; nowMs: number; builtMs: number; intervalMs: number }): boolean {
  if (!o.live || !o.built || !o.sameCells) return true;
  return o.nowMs - o.builtMs >= o.intervalMs;
}

export class DistanceField {
  readonly texture: GPUTexture;
  readonly view: GPUTextureView;
  private scratch: GPUTexture;
  private scratchView: GPUTextureView;
  private seeds: GPUBuffer[] = [];
  private module: GPUShaderModule;
  private bgl: GPUBindGroupLayout;
  private pipes: Record<'init' | 'jump' | 'finalize' | 'blur', GPUComputePipeline>;

  constructor(private device: GPUDevice, readonly n: number) {
    if (n > 1023) throw new Error('grid too large for packed jump flooding seeds');
    this.texture = device.createTexture({
      label: 'distance field',
      dimension: '3d',
      size: [n, n, n],
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.view = this.texture.createView();
    this.scratch = device.createTexture({
      label: 'distance field scratch',
      dimension: '3d',
      size: [n, n, n],
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.scratchView = this.scratch.createView();
    for (let i = 0; i < 4; i++) this.seeds.push(device.createBuffer({ label: 'jfa seeds ' + i, size: n * n * n * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }));
    this.module = device.createShaderModule({ label: 'jump flooding', code: materialWgsl() + WGSL + BLUR_WGSL });
    const s = GPUShaderStage.COMPUTE;
    this.bgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: s, buffer: { type: 'uniform' } },
        { binding: 1, visibility: s, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: s, buffer: { type: 'storage' } },
        { binding: 3, visibility: s, buffer: { type: 'storage' } },
        { binding: 4, visibility: s, buffer: { type: 'read-only-storage' } },
        { binding: 5, visibility: s, buffer: { type: 'read-only-storage' } },
        { binding: 6, visibility: s, storageTexture: { access: 'write-only', format: 'rgba16float', viewDimension: '3d' } },
        { binding: 7, visibility: s, texture: { sampleType: 'unfilterable-float', viewDimension: '3d' } },
      ],
    });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.bgl] });
    const mk = (entryPoint: string) => device.createComputePipeline({ layout, compute: { module: this.module, entryPoint } });
    this.pipes = { init: mk('init'), jump: mk('jump'), finalize: mk('finalize'), blur: mk('blur') };
  }

  /** Encodes and submits the whole rebuild. */
  build(cell: GPUBuffer) {
    const { device, n } = this;
    const enc = device.createCommandEncoder({ label: 'distance field build' });
    const temp: GPUBuffer[] = [];
    const groups = Math.ceil(n / 4);
    const [A, B, C, D] = this.seeds;
    const run = (pipe: GPUComputePipeline, step: number, mode: number, dst: GPUTextureView = this.view, src: GPUTextureView = this.scratchView) => {
      const u = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true });
      new Uint32Array(u.getMappedRange()).set([n, step, mode, 0]);
      u.unmap();
      temp.push(u);
      const bg = device.createBindGroup({
        layout: this.bgl,
        entries: [
          { binding: 0, resource: { buffer: u } },
          { binding: 1, resource: { buffer: cell } },
          { binding: 2, resource: { buffer: A } },
          { binding: 3, resource: { buffer: B } },
          { binding: 4, resource: { buffer: C } },
          { binding: 5, resource: { buffer: D } },
          { binding: 6, resource: dst },
          { binding: 7, resource: src },
        ],
      });
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bg);
      pass.dispatchWorkgroups(groups, groups, groups);
      pass.end();
    };
    // Jump flooding with the roles of the buffers swapped each pass: mode 0 flows between A (write) and C (read) ... so we
    // keep two ping-pong pairs per mode by copying the result of each pass back, which keeps the shader simple.
    const steps: number[] = [];
    for (let s = 1 << Math.ceil(Math.log2(n)) >> 1; s >= 1; s >>= 1) steps.push(s);
    steps.push(2, 1);
    for (const mode of [0, 1]) {
      const write = mode === 0 ? A : B;
      const read = mode === 0 ? C : D;
      run(this.pipes.init, 0, mode); // writes the initial seeds into `write`
      enc.copyBufferToBuffer(write, 0, read, 0, n * n * n * 4);
      for (const s of steps) {
        run(this.pipes.jump, s, mode); // reads `read`, writes `write`
        enc.copyBufferToBuffer(write, 0, read, 0, n * n * n * 4);
      }
    }
    run(this.pipes.finalize, 0, 0, this.view, this.scratchView);
    // two rounds of the binomial blur along x, y, z; the result ends in this.view
    let from = this.view, to = this.scratchView;
    for (let round = 0; round < BLUR_ROUNDS; round++) {
      for (let axis = 0; axis < 3; axis++) {
        run(this.pipes.blur, axis, 0, to, from);
        [from, to] = [to, from];
      }
    }
    device.queue.submit([enc.finish()]);
    device.queue.onSubmittedWorkDone().then(() => temp.forEach((b) => b.destroy()));
  }

  destroy() {
    this.texture.destroy();
    this.scratch.destroy();
    this.seeds.forEach((b) => b.destroy());
  }
}
