// The simulation: owns the GPU buffers, steps the kernels and exposes the state to the renderer.
// See docs/design.md ("One step") and docs/sim-model.md for the model and its calibration.

import { generateCavity, type CavityGrid } from './cavity';
import { enhydroBubbleFraction } from './chemistry';
import { planEvents, type EventPlan } from './events';
import {
  CHEM_AL_MAX_PPM, CHEM_FE_MAX_PPM, CHEM_MN_MAX_PPM, CRYSTAL_BYTES, MATERIALS, MAX_CRYSTALS, MAX_MATERIALS, Material, TIMELINE_ROWS, TIMELINE_SAMPLES,
  isCrystalMat, isLayerMat, isVoidMat, isWaterMat,
  type GridSpec, type SimGpuState,
} from './layout';
import { SHAPES, crystalShapeWgsl, crystalSizesWgsl, type ShapeDef } from './crystalShape';
import { materialWgsl } from './materials';
import {
  MINERALS, MINERAL_SLOTS, SLOT_BYTES, mineralSlots, mineralWgsl, packSlots, slotStructWgsl, validateMinerals, validateStageMinerals, type MineralDef,
} from './minerals';
import { resolveParams, type ParamOverrides, type ParamValues } from './params';
import { presetDurationYears, validatePreset, type Preset } from './presets';
import { compileBulkTimeline, sedimentVolumeFraction, usesBulkFluid, type BulkTimeline } from './bulkFluid';
import { compileOpalAgeing, usesOpal, type OpalAgeing } from './opal';
import { compositionAt, stageEndSteps, timelineColumn } from './timeline';
import ageWgsl from './gpu/age.wgsl?raw';
import applyWgsl from './gpu/apply.wgsl?raw';
import commonWgsl from './gpu/common.wgsl?raw';
import crystalWgsl from './gpu/crystal.wgsl?raw';
import diffuseWgsl from './gpu/diffuse.wgsl?raw';
import finalizeWgsl from './gpu/finalize.wgsl?raw';
import growthWgsl from './gpu/growth.wgsl?raw';
import metricsWgsl from './gpu/metrics.wgsl?raw';
import nucleateWgsl from './gpu/nucleate.wgsl?raw';
import ruptureWgsl from './gpu/rupture.wgsl?raw';
import supplyWgsl from './gpu/supply.wgsl?raw';

/**
 * Fields of the per-step uniform block, in order, followed by the mineral block (MINERAL_SLOTS slots of struct MSlot, minerals.ts).
 * WGSL struct and CPU packing are both generated from this list. What belongs to one mineral (solubility, rate, drive, nucleation) is
 * in its slot; what is left here is stage-wide: time, the fluid, the layer regime, the wall and the shape parameters.
 */
export const UNIFORM_FIELDS: [string, 'u32' | 'f32'][] = [
  ['n', 'u32'], ['step', 'u32'], ['seed', 'u32'], ['stage', 'u32'],
  ['time', 'f32'], ['dt', 'f32'], ['tempC', 'f32'], ['cin', 'f32'],
  ['depletion', 'f32'], ['samThr', 'f32'], ['mnLayer', 'u32'], ['aniso', 'f32'],
  ['termElong', 'f32'], ['rateR', 'f32'], ['rateZ', 'f32'], ['bulk', 'u32'],
  ['sedPpm', 'f32'], ['sealT0', 'f32'], ['sealExp', 'f32'], ['recharge', 'f32'],
  ['alpha', 'f32'], ['calciteAniso', 'f32'], ['chem', 'u32'], ['hCm', 'f32'],
  ['iters', 'u32'], ['bubbleFrac', 'f32'], ['sealThr', 'f32'], ['endMode', 'u32'],
  ['numWG', 'u32'], ['druse', 'f32'], ['blend', 'f32'],
  ['levelBands', 'u32'], ['sedVol', 'f32'], ['evBits', 'u32'],
  ['evCuts', 'u32'], ['ageBorn', 'f32'],
];
/** Byte offset of the mineral block: the fields rounded up to 16 bytes (an array in a uniform struct starts on a 16 byte boundary). */
export const MINERAL_BLOCK_OFFSET = Math.ceil((UNIFORM_FIELDS.length * 4) / 16) * 16;
/** Per-step slot of the uniform buffer: the fields and the mineral block must fit, and the offset must be a multiple of minUniformBufferOffsetAlignment (256). */
export const UNIFORM_SLOT = 1024;
/** Bytes of one step's uniform: the fields, padding, and the mineral block. */
export const UNIFORM_BYTES = MINERAL_BLOCK_OFFSET + MINERAL_SLOTS * SLOT_BYTES;
const UNIFORM_SLOTS = 64; // steps encoded per submit

/** Word offsets into the stats buffer (mirrored as WGSL constants). */
export const STAT = {
  PERM: 0, WALL: 1, FLUID: 2, LAYER: 16,
  MODE: 256, CUTY: 257, SEALED: 258, MEANPERM: 259, NFLUID: 260,
  MAT: 288, RIMCNT: 320, RIMSUM: 321, RIMMAX: 322,
  WORDS: 324, CLEAR_RUN_WORDS: 256, MAT_WORDS: MAX_MATERIALS,
} as const;

function header(minerals: readonly MineralDef[]): string {
  const pads = Array.from({ length: (MINERAL_BLOCK_OFFSET - UNIFORM_FIELDS.length * 4) / 4 }, (_, i) => `  _pad${i}: u32,`);
  const struct = `${slotStructWgsl()}struct U {\n${UNIFORM_FIELDS.map(([n, t]) => `  ${n}: ${t},`).concat(pads).join('\n')}\n  mn: array<MSlot, MN_SLOTS>,\n};\n@group(0) @binding(0) var<uniform> u: U;\n`;
  const consts = (Object.entries(STAT) as [string, number][]).map(([k, v]) => `const S_${k}: u32 = ${v}u;`).join('\n');
  return `${struct}\n${consts}\n${materialWgsl()}\n${mineralWgsl(minerals)}\n${commonWgsl}\n`;
}

interface KernelDef { src: string; entry: string; shape?: boolean }
const KERNELS: Record<string, KernelDef> = {
  supply: { src: supplyWgsl, entry: 'main' },
  diffuse: { src: diffuseWgsl, entry: 'main' },
  nucCount: { src: nucleateWgsl, entry: 'count', shape: true },
  nucScan: { src: nucleateWgsl, entry: 'scan', shape: true },
  nucWrite: { src: nucleateWgsl, entry: 'write', shape: true },
  sedCount: { src: growthWgsl, entry: 'sedCount', shape: true },
  sedPrep: { src: growthWgsl, entry: 'sedPrep', shape: true },
  growth: { src: growthWgsl, entry: 'main', shape: true },
  apply: { src: applyWgsl, entry: 'main' },
  crystal: { src: crystalWgsl, entry: 'main', shape: true },
  measure: { src: finalizeWgsl, entry: 'measure' },
  decide: { src: finalizeWgsl, entry: 'decide' },
  endApply: { src: finalizeWgsl, entry: 'endApply' },
  cellStats: { src: metricsWgsl, entry: 'cellStats', shape: true },
  rupture: { src: ruptureWgsl, entry: 'main' },
  age: { src: ageWgsl, entry: 'main' },
};

/**
 * Optional tables of a run: a test passes its own mineral (with a shape) to show that a mineral needs no kernel code, or its own bulk
 * reservoir (issue 79) to drive the sediment path with a known budget.
 */
export interface SimTables { minerals?: readonly MineralDef[]; shapes?: readonly ShapeDef[]; bulk?: BulkTimeline }

/** Sediment ledger of the GPU (issue 79), in cells: laid down so far, waiting in the pool, and every budget handed in so far. */
export interface SedimentLedger { depositedCells: number; poolCells: number; budgetCells: number }

/** Words of the sediment ledger after the crystal words of `accum` (growth.wgsl SED_*) and its fixed-point scale. */
const SED_WORDS = 8;
const SED_FIX = 1024;

export interface SimMetrics {
  /** Simulated years so far. */
  time: number;
  totalYears: number;
  stage: number;
  stageName: string;
  step: number;
  totalSteps: number;
  done: boolean;
  /** Share of the original cavity volume that is now solid (lining and crystals). */
  fillFraction: number;
  /** Volume per material in cm^3, keyed by material name. */
  volumesCm3: Record<string, number>;
  crystalsNucleated: number;
  /** Crystals that still have a free frontier (can grow). */
  crystalsAlive: number;
  /** Crystals with a surface exposed to fluid or gas and at least MIN_SURVIVOR_CELLS cells (at the end of the run: the survivors). */
  crystalsSurviving: number;
  /** Crystals with any exposed surface, however small. */
  crystalsExposed: number;
  /** Length along the c-axis from the seed, over crystals with a free surface. */
  meanCrystalLengthCm: number;
  maxCrystalLengthCm: number;
  /** Prism width (2 m) of the surviving quartz crystals in cm: percentiles 10, 50, 90 (0 when there are none) and the spread p90 / p10. */
  crystalWidthCm: [number, number, number];
  crystalSizeSpread: number;
  /** Lining (celadonite, chalcedony, opal) thickness at the free surface. */
  rimThicknessCm: number;
  rimThicknessMaxCm: number;
  /** Mean wall permeability seen by the fluid, 0..1 (value at the end once done). */
  meanWallPermeability: number;
  sealed: boolean;
  /** After the end: share of the remaining void that is water (0 when drained). */
  enhydroWaterFraction: number;
  endMode: 'running' | 'drained' | 'enhydro';
  cavityVolumeCm3: number;
}

/** Percentiles 10, 50 and 90 of a list of widths (nearest rank on the sorted list) and the spread p90 / p10 (0 when the list is empty). */
export function widthSpread(widths: number[]): { p: [number, number, number]; spread: number } {
  if (widths.length === 0) return { p: [0, 0, 0], spread: 0 };
  const w = [...widths].sort((a, b) => a - b);
  const at = (q: number) => w[Math.min(w.length - 1, Math.floor(q * w.length))];
  const p: [number, number, number] = [at(0.1), at(0.5), at(0.9)];
  return { p, spread: p[0] > 0 ? p[2] / p[0] : 0 };
}

/** A crystal counts as a survivor when it is exposed and owns at least this many cells (a 2 x 2 x 2 block). */
export const MIN_SURVIVOR_CELLS = 8;

const MATERIAL_NAMES = MATERIALS.map((m) => m.name);

export async function readBuffer(device: GPUDevice, buffer: GPUBuffer, size: number, offset = 0): Promise<ArrayBuffer> {
  const staging = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(buffer, offset, staging, 0, size);
  device.queue.submit([enc.finish()]);
  await staging.mapAsync(GPUMapMode.READ);
  const out = staging.getMappedRange().slice(0);
  staging.unmap();
  staging.destroy();
  return out;
}

async function compile(device: GPUDevice, name: string, code: string): Promise<GPUShaderModule> {
  const module = device.createShaderModule({ label: name, code });
  const info = await module.getCompilationInfo();
  const errors = info.messages.filter((m) => m.type === 'error');
  if (errors.length) {
    const lines = code.split('\n');
    throw new Error(
      `WGSL error in ${name}:\n` + errors.map((e) => `  line ${e.lineNum}:${e.linePos} ${e.message}\n    ${lines[e.lineNum - 1] ?? ''}`).join('\n'),
    );
  }
  return module;
}

interface BindingInfo { binding: number; type: GPUBufferBindingType }

function parseBindings(code: string): BindingInfo[] {
  const out: BindingInfo[] = [];
  const re = /@group\(0\)\s*@binding\((\d+)\)\s*var<(uniform|storage,\s*read_write|storage,\s*read)>/g;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    const kind = m[2].replace(/\s+/g, '');
    out.push({ binding: Number(m[1]), type: kind === 'uniform' ? 'uniform' : kind === 'storage,read' ? 'read-only-storage' : 'storage' });
  }
  return out;
}

interface Kernel {
  pipeline: GPUComputePipeline;
  layout: GPUBindGroupLayout;
  bindings: BindingInfo[];
  /** bind groups for the two conc ping-pong orientations */
  groups: [GPUBindGroup, GPUBindGroup];
}

export class Simulation {
  readonly device: GPUDevice;
  readonly preset: Preset;
  readonly seed: number;
  readonly params: ParamValues;
  readonly grid: GridSpec;
  readonly cavity: CavityGrid;
  readonly cellCm: number;
  readonly totalYears: number;
  readonly totalSteps: number;
  readonly yearsPerStep: number;
  /** The mineral and shape tables this run was compiled with (the built-in ones unless a test passed its own). */
  readonly minerals: readonly MineralDef[];
  readonly shapes: readonly ShapeDef[];
  /** Cavity events of the run (issue 55): which cells open at which step. */
  readonly events: EventPlan;
  /** Bulk colloid reservoir of the run (issue 79), only for a preset with a fluid block; null keeps the inflow as the supply. */
  readonly bulk: BulkTimeline | null;
  /** Ageing of opal-A to opal-CT (issue 59), only for a preset with an opal stage. */
  readonly opal: OpalAgeing | null;
  /** Last step of every stage: the opal is relabelled there (and at the end of the run). */
  private readonly ageSteps: ReadonlySet<number>;

  private buf!: Record<string, GPUBuffer>;
  private timeline!: GPUTexture;
  private kernels: Record<string, Kernel> = {};
  private uniform!: GPUBuffer;
  private stepIndex = 0;
  private concCur = 0;
  private nextTimelineCol = 0;
  private finalized = false;
  private versionCounter = 1;

  private constructor(device: GPUDevice, preset: Preset, seed: number, params: ParamValues, tables: SimTables) {
    this.device = device;
    this.minerals = tables.minerals ?? MINERALS;
    this.shapes = tables.shapes ?? SHAPES;
    this.preset = preset;
    this.seed = seed >>> 0;
    this.params = params;
    this.cavity = generateCavity(preset.cavity, params.gridN, seed);
    this.grid = this.cavity.grid;
    this.cellCm = this.cavity.cellCm;
    this.totalYears = presetDurationYears(preset);
    this.yearsPerStep = params.yearsPerStep;
    this.totalSteps = Math.ceil(this.totalYears / this.yearsPerStep);
    this.events = planEvents(preset, this.cavity, seed, this.yearsPerStep);
    if (this.events.problems.length) throw new Error(`invalid preset ${preset.id}:\n${this.events.problems.join('\n')}`);
    this.bulk = tables.bulk ?? (usesBulkFluid(preset) ? compileBulkTimeline(preset, params) : null);
    this.opal = usesOpal(preset) ? compileOpalAgeing(preset, params) : null;
    this.ageSteps = new Set(this.opal ? stageEndSteps(preset, this.yearsPerStep, this.totalSteps).map((s) => s - 1) : []);
  }

  static async create(device: GPUDevice, preset: Preset, seed = 1, overrides: ParamOverrides = {}, tables: SimTables = {}): Promise<Simulation> {
    const minerals = tables.minerals ?? MINERALS;
    const problems = [...validatePreset(preset), ...validateMinerals(minerals), ...validateStageMinerals(preset.stages, minerals)];
    if (problems.length) throw new Error(`invalid preset ${preset.id}:\n${problems.join('\n')}`);
    const params = resolveParams(preset.params, overrides);
    const sim = new Simulation(device, preset, seed, params, tables);
    await sim.init();
    return sim;
  }

  /** Time in simulated years. */
  get time(): number { return Math.min(this.stepIndex * this.yearsPerStep, this.totalYears); }
  get stepCount(): number { return this.stepIndex; }
  get done(): boolean { return this.finalized; }

  get state(): SimGpuState {
    return {
      grid: this.grid,
      cell: this.buf.cell,
      born: this.buf.born,
      crystals: this.buf.crystals,
      crystalCount: this.buf.ccount,
      timeline: this.timeline,
      totalYears: this.totalYears,
      version: this.versionCounter,
    };
  }

  private async init() {
    const { device, grid, params } = this;
    const total = grid.n ** 3;
    const mk = (label: string, size: number) =>
      device.createBuffer({ label, size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    const cellBytes = total * 4;
    this.buf = {
      cell: mk('cell', cellBytes), delta: mk('delta', cellBytes), born: mk('born', cellBytes), fill: mk('fill', cellBytes),
      thick: mk('thick', cellBytes), concA: mk('concA', cellBytes), concB: mk('concB', cellBytes), supply: mk('supply', cellBytes),
      crystals: mk('crystals', MAX_CRYSTALS * CRYSTAL_BYTES), accum: mk('accum', MAX_CRYSTALS * 16 + SED_WORDS * 4), ccount: mk('ccount', 16),
      wgSums: mk('wgSums', Math.ceil(total / (256 * 16)) * 4 + 16), stats: mk('stats', STAT.WORDS * 4), extra: mk('extra', MAX_CRYSTALS * 16),
      // per-cell event mask; a preset without events gets a stub (only the rupture kernel binds it, and it never runs then)
      evt: mk('evt', this.events.mask.length ? cellBytes : 16),
    };
    this.uniform = device.createBuffer({ label: 'uniform', size: UNIFORM_SLOT * UNIFORM_SLOTS, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.timeline = device.createTexture({
      label: 'timeline', size: [TIMELINE_SAMPLES, TIMELINE_ROWS], format: 'rgba32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });

    // initial state
    const cin0 = this.bulk ? this.bulk.at(0).M : compositionAt(this.preset, params, 0).silicaPpm;
    const conc = new Float32Array(total);
    const cell0 = this.events.cell;
    for (let i = 0; i < total; i++) if ((cell0[i] & 0xff) === Material.Fluid) conc[i] = cin0;
    device.queue.writeBuffer(this.buf.cell, 0, cell0);
    if (this.events.mask.length) device.queue.writeBuffer(this.buf.evt, 0, this.events.mask);
    device.queue.writeBuffer(this.buf.born, 0, this.cavity.born);
    device.queue.writeBuffer(this.buf.concA, 0, conc);

    // pipelines
    const head = header(this.minerals);
    const shape = crystalShapeWgsl(this.shapes, this.minerals) + crystalSizesWgsl();
    const modules = new Map<string, GPUShaderModule>();
    const layouts = new Map<string, { layout: GPUBindGroupLayout; bindings: BindingInfo[]; pl: GPUPipelineLayout }>();
    await Promise.all(
      Object.entries(KERNELS).map(async ([name, def]) => {
        const code = head + (def.shape ? shape : '') + def.src;
        const key = `${def.shape ? 1 : 0}|${def.src}`;
        if (!modules.has(key)) {
          modules.set(key, await compile(device, name, code));
          const bindings = parseBindings(code);
          const layout = device.createBindGroupLayout({
            label: name,
            entries: bindings.map((b) => ({
              binding: b.binding, visibility: GPUShaderStage.COMPUTE,
              buffer: { type: b.type, ...(b.type === 'uniform' ? { hasDynamicOffset: true } : {}) },
            })),
          });
          layouts.set(key, { layout, bindings, pl: device.createPipelineLayout({ bindGroupLayouts: [layout] }) });
        }
        const module = modules.get(key)!;
        const l = layouts.get(key)!;
        const pipeline = await device.createComputePipelineAsync({ label: name, layout: l.pl, compute: { module, entryPoint: def.entry } });
        const groups = [0, 1].map((v) => this.makeGroup(l.layout, l.bindings, v)) as [GPUBindGroup, GPUBindGroup];
        this.kernels[name] = { pipeline, layout: l.layout, bindings: l.bindings, groups };
      }),
    );
  }

  private makeGroup(layout: GPUBindGroupLayout, bindings: BindingInfo[], orientation: number): GPUBindGroup {
    const b = this.buf;
    const concCur = orientation === 0 ? b.concA : b.concB;
    const concOther = orientation === 0 ? b.concB : b.concA;
    const byBinding: Record<number, GPUBuffer> = {
      1: b.cell, 2: b.delta, 3: b.born, 4: b.fill, 5: b.thick, 6: concCur, 7: concOther, 8: b.supply,
      9: b.crystals, 10: b.accum, 11: b.ccount, 12: b.wgSums, 13: b.stats, 14: b.extra, 15: b.evt,
    };
    return this.device.createBindGroup({
      layout,
      entries: bindings.map((bi) => ({
        binding: bi.binding,
        resource: bi.binding === 0 ? { buffer: this.uniform, size: UNIFORM_SLOT } : { buffer: byBinding[bi.binding] },
      })),
    });
  }

  private packUniform(step: number, end = false): ArrayBuffer {
    const p = this.params;
    const dt = this.yearsPerStep;
    const t = step * dt;
    const comp = compositionAt(this.preset, p, t + dt / 2);
    const slots = mineralSlots({ table: this.minerals, stage: this.preset.stages[comp.stage], comp, params: p, cellCm: this.cellCm, dt });
    const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    const chem =
      (clamp255((comp.fePpm / CHEM_FE_MAX_PPM) * 255) |
        (clamp255((comp.alPpm / CHEM_AL_MAX_PPM) * 255) << 8) |
        (clamp255((comp.mnPpm / CHEM_MN_MAX_PPM) * 255) << 16) |
        (clamp255(p.irradiationDose * 255) << 24)) >>> 0;
    const endT = compositionAt(this.preset, p, this.totalYears).tempC;
    // the silica layer slot (chalcedony, celadonite, opal share one), MINERAL_SLOTS when the stage deposits none
    const layer = slots.findIndex((s) => this.minerals[s.mineral].growth === 'layer' && this.minerals[s.mineral].solute === 'silica-amorphous');
    // bulk reservoir (issue 79): the dissolved supply is the reservoir's monomer averaged over the step, and the silica it settles in the
    // step is the sediment budget; without a reservoir the supply is the inflow and nothing settles
    const res = this.bulk?.between(t, t + dt);
    const v: Record<string, number> = {
      n: this.grid.n, step, seed: this.seed, stage: comp.stage,
      time: t, dt, tempC: comp.tempC, cin: res ? res.meanM : comp.silicaPpm,
      depletion: p.depletionPpm, samThr: p.samThreshold, mnLayer: layer < 0 ? MINERAL_SLOTS : layer, rateR: p.rateR, rateZ: p.rateZ,
      aniso: p.caxisAnisotropy, termElong: p.terminationElongation, levelBands: this.preset.stages[comp.stage]?.levelBands ? 1 : 0,
      bulk: res ? 1 : 0, sedPpm: res ? res.sediment : 0, sedVol: sedimentVolumeFraction(1, p.sedimentPorosity),
      sealT0: p.sealThicknessCm, sealExp: p.sealExponent, recharge: 1 - Math.exp((-p.rechargePerKyr * dt) / 1000), alpha: p.diffusionAlpha,
      calciteAniso: p.calciteAnisotropy, chem, hCm: this.cellCm,
      iters: p.diffusionIters, bubbleFrac: enhydroBubbleFraction(endT), sealThr: p.sealThreshold,
      endMode: this.preset.end === 'auto' ? 0 : this.preset.end === 'drain' ? 1 : 2,
      numWG: Math.ceil(this.grid.n ** 3 / (256 * 16)),
      druse: p.druseTransmission, blend: p.regimeBlend,
      evBits: this.eventBits(step, false), evCuts: this.eventBits(step, true),
      // opal-A born before this is opal-CT at the end of the step; the end of the run adds the preset's ageing after formation
      ageBorn: this.opal ? this.opal.bornLimit(Math.min(t + dt, this.totalYears), end) : 0,
    };
    const buf = new ArrayBuffer(UNIFORM_BYTES);
    const dv = new DataView(buf);
    UNIFORM_FIELDS.forEach(([name, type], i) => {
      if (type === 'u32') dv.setUint32(i * 4, v[name] >>> 0, true);
      else dv.setFloat32(i * 4, v[name], true);
    });
    packSlots(dv, MINERAL_BLOCK_OFFSET, slots);
    return buf;
  }

  /** Bits of the events applied at the start of `step` (only those that cut deposits when `cuts`). */
  private eventBits(step: number, cuts: boolean): number {
    let b = 0;
    for (const e of this.events.events) if (e.step === step && (!cuts || e.cutsDeposits)) b |= e.bit;
    return b >>> 0;
  }

  private dispatch(pass: GPUComputePassEncoder, name: string, slot: number, x: number, y = 1, z = 1, orientation = this.concCur) {
    const k = this.kernels[name];
    pass.setPipeline(k.pipeline);
    pass.setBindGroup(0, k.groups[orientation], [slot * UNIFORM_SLOT]);
    pass.dispatchWorkgroups(x, y, z);
  }

  /** Advance the simulation by `count` steps (stops at the end of the timeline and finalises it). */
  step(count = 1): void {
    if (this.finalized) return;
    let remaining = Math.min(count, this.totalSteps - this.stepIndex);
    while (remaining > 0) {
      const batch = Math.min(remaining, UNIFORM_SLOTS);
      this.encodeBatch(batch);
      remaining -= batch;
    }
    if (this.stepIndex >= this.totalSteps) this.finalize();
  }

  private encodeBatch(batch: number) {
    const { device } = this;
    const n = this.grid.n;
    const g3: [number, number, number] = [n / 8, n / 4, n / 4];
    const linear = Math.ceil(n ** 3 / 128);
    const numWG = Math.ceil(n ** 3 / (256 * 16));
    const enc = device.createCommandEncoder();
    for (let s = 0; s < batch; s++) {
      device.queue.writeBuffer(this.uniform, s * UNIFORM_SLOT, this.packUniform(this.stepIndex + s));
      enc.clearBuffer(this.buf.accum, 0, MAX_CRYSTALS * 16); // the sediment ledger after the crystal words is carried between steps
      const pass = enc.beginComputePass();
      if (this.eventBits(this.stepIndex + s, false)) this.dispatch(pass, 'rupture', s, linear);
      this.dispatch(pass, 'supply', s, ...g3);
      for (let it = 0; it < this.params.diffusionIters; it++) {
        this.dispatch(pass, 'diffuse', s, ...g3, this.concCur);
        this.concCur ^= 1;
      }
      this.dispatch(pass, 'nucCount', s, numWG);
      this.dispatch(pass, 'nucScan', s, 1);
      this.dispatch(pass, 'nucWrite', s, numWG);
      if (this.bulk) {
        this.dispatch(pass, 'sedCount', s, ...g3);
        this.dispatch(pass, 'sedPrep', s, 1);
      }
      this.dispatch(pass, 'growth', s, ...g3);
      this.dispatch(pass, 'apply', s, linear);
      this.dispatch(pass, 'crystal', s, MAX_CRYSTALS / 64);
      if (this.ageSteps.has(this.stepIndex + s)) this.dispatch(pass, 'age', s, linear);
      pass.end();
    }
    device.queue.submit([enc.finish()]);
    this.stepIndex += batch;
    this.versionCounter++;
    this.writeTimeline(this.stepIndex >= this.totalSteps ? TIMELINE_SAMPLES : Math.floor((this.time / this.totalYears) * TIMELINE_SAMPLES));
  }

  private writeTimeline(upTo: number) {
    const end = Math.min(TIMELINE_SAMPLES, upTo);
    const w = end - this.nextTimelineCol;
    if (w <= 0) return;
    const data = new Float32Array(w * 4 * TIMELINE_ROWS);
    for (let c = 0; c < w; c++) {
      const col = timelineColumn(this.preset, this.params, this.nextTimelineCol + c);
      data.set(col.row0, c * 4);
      data.set(col.row1, (w + c) * 4);
      data.set(col.row2, (2 * w + c) * 4);
    }
    this.device.queue.writeTexture({ texture: this.timeline, origin: [this.nextTimelineCol, 0] }, data, { bytesPerRow: w * 16, rowsPerImage: TIMELINE_ROWS }, { width: w, height: TIMELINE_ROWS });
    this.nextTimelineCol = end;
  }

  /** End of growth: drain the remaining fluid to air, or keep it as water with a bubble when the wall sealed first. */
  private finalize() {
    const { device } = this;
    const n = this.grid.n;
    const g3: [number, number, number] = [n / 8, n / 4, n / 4];
    device.queue.writeBuffer(this.uniform, 0, this.packUniform(this.totalSteps - 1, true));
    const enc = device.createCommandEncoder();
    enc.clearBuffer(this.buf.stats, 0, STAT.CLEAR_RUN_WORDS * 4);
    const pass = enc.beginComputePass();
    this.dispatch(pass, 'measure', 0, ...g3);
    this.dispatch(pass, 'decide', 0, 1);
    this.dispatch(pass, 'endApply', 0, ...g3);
    if (this.opal) this.dispatch(pass, 'age', 0, Math.ceil(n ** 3 / 128));
    pass.end();
    device.queue.submit([enc.finish()]);
    this.finalized = true;
    this.versionCounter++;
  }

  /** Read back the sediment ledger (issue 79): what the GPU laid down, what waits in the pool, and every budget handed in. */
  async sedimentLedger(): Promise<SedimentLedger> {
    const w = new Uint32Array(await readBuffer(this.device, this.buf.accum, SED_WORDS * 4, MAX_CRYSTALS * 16));
    return { depositedCells: w[4] / SED_FIX, poolCells: w[2] / SED_FIX, budgetCells: (w[5] * 2 ** 32 + w[6]) / SED_FIX };
  }

  /** Read back statistics. Costs a few ms plus the transfer of about 5 MB. */
  async metrics(): Promise<SimMetrics> {
    const { device } = this;
    const n = this.grid.n;
    const g3: [number, number, number] = [n / 8, n / 4, n / 4];
    const enc = device.createCommandEncoder();
    if (!this.finalized) enc.clearBuffer(this.buf.stats, 0, STAT.CLEAR_RUN_WORDS * 4);
    enc.clearBuffer(this.buf.stats, STAT.MAT * 4, (STAT.WORDS - STAT.MAT) * 4); // the material histogram (32 slots) and the rim words after it
    enc.clearBuffer(this.buf.extra);
    device.queue.writeBuffer(this.uniform, 0, this.packUniform(Math.max(0, Math.min(this.stepIndex, this.totalSteps - 1))));
    const pass = enc.beginComputePass();
    if (!this.finalized) this.dispatch(pass, 'measure', 0, ...g3);
    this.dispatch(pass, 'cellStats', 0, ...g3);
    pass.end();
    device.queue.submit([enc.finish()]);
    const [stats, extra, crystals, count] = await Promise.all([
      readBuffer(device, this.buf.stats, STAT.WORDS * 4),
      readBuffer(device, this.buf.extra, MAX_CRYSTALS * 16),
      readBuffer(device, this.buf.crystals, MAX_CRYSTALS * CRYSTAL_BYTES),
      readBuffer(device, this.buf.ccount, 16),
    ]);
    const s = new Uint32Array(stats);
    const sf = new Float32Array(stats);
    const ex = new Uint32Array(extra);
    const cr = new Uint32Array(crystals);
    const nCrystals = new Uint32Array(count)[0];
    const h3 = this.cellCm ** 3;
    const volumesCm3: Record<string, number> = {};
    MATERIAL_NAMES.forEach((name, i) => { volumesCm3[name] = s[STAT.MAT + i] * h3; });
    const matSum = (pred: (id: number) => boolean) => MATERIALS.reduce((a, d) => a + (pred(d.id) ? s[STAT.MAT + d.id] : 0), 0);
    const solid = matSum((id) => isLayerMat(id) || isCrystalMat(id));
    let alive = 0, surviving = 0, exposed = 0, lenSum = 0, lenMax = 0, lenCount = 0;
    const crf = new Float32Array(crystals);
    const widths: number[] = [];
    for (let id = 1; id <= nCrystals; id++) {
      if (cr[id * 16 + 13]) alive++;
      if (ex[id * 4 + 2] === 0) continue;
      if (ex[id * 4]) {
        exposed++;
        if (ex[id * 4 + 2] < MIN_SURVIVOR_CELLS) continue;
        surviving++;
        const len = (ex[id * 4 + 1] / 256 - 64 + 0.5) * this.cellCm;
        lenSum += len;
        lenCount++;
        lenMax = Math.max(lenMax, len);
        if (cr[id * 16 + 3] === 0) widths.push(2 * crf[id * 16 + 8] * this.cellCm);
      }
    }
    const spread = widthSpread(widths);
    const rimCnt = s[STAT.RIMCNT];
    const wall = s[STAT.WALL];
    const meanPerm = this.finalized ? sf[STAT.MEANPERM] : wall > 0 ? s[STAT.PERM] / 1024 / wall : 0;
    const sealed = this.finalized ? s[STAT.SEALED] === 1 : wall > 0 && meanPerm < this.params.sealThreshold;
    const fluid = matSum(isWaterMat), gas = matSum((id) => isVoidMat(id) && !isWaterMat(id));
    const enhydro = this.finalized && s[STAT.MODE] === 1;
    const comp = compositionAt(this.preset, this.params, this.time);
    return {
      time: this.time,
      totalYears: this.totalYears,
      stage: comp.stage,
      stageName: comp.stageName,
      step: this.stepIndex,
      totalSteps: this.totalSteps,
      done: this.finalized,
      fillFraction: solid / Math.max(1, this.events.cavityCells),
      volumesCm3,
      crystalsNucleated: nCrystals,
      crystalsAlive: alive,
      crystalsSurviving: surviving,
      crystalsExposed: exposed,
      meanCrystalLengthCm: lenCount ? lenSum / lenCount : 0,
      maxCrystalLengthCm: lenMax,
      crystalWidthCm: spread.p,
      crystalSizeSpread: spread.spread,
      rimThicknessCm: rimCnt ? (s[STAT.RIMSUM] / 16 / rimCnt) * this.cellCm : 0,
      rimThicknessMaxCm: (s[STAT.RIMMAX] / 16) * this.cellCm,
      meanWallPermeability: meanPerm,
      sealed,
      enhydroWaterFraction: enhydro && fluid + gas > 0 ? fluid / (fluid + gas) : 0,
      endMode: !this.finalized ? 'running' : enhydro ? 'enhydro' : 'drained',
      cavityVolumeCm3: this.events.cavityCells * this.cellCm ** 3,
    };
  }

  /** Wait until all submitted GPU work has finished (for timing). */
  async idle(): Promise<void> {
    await this.device.queue.onSubmittedWorkDone();
  }

  dispose(): void {
    for (const b of Object.values(this.buf)) b.destroy();
    this.uniform.destroy();
    this.timeline.destroy();
  }
}
