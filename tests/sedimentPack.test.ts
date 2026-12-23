import { describe, expect, it } from 'vitest';
import { sedimentVolumeFraction } from '../src/sim/bulkFluid';
import { resolveParams } from '../src/sim/params';
import { getPreset } from '../src/sim/presets';
import { Simulation, UNIFORM_FIELDS } from '../src/sim/simulation';
import { compositionAt } from '../src/sim/timeline';

// The bulk reservoir (issue 79) reaches the GPU as uniform fields: `cin` (the reservoir's monomer averaged over the step), `sedPpm` (silica
// settled in the step), `sedVol` (sediment volume per ppm) and the flag `bulk`. The CPU packing and the WGSL struct are generated from one
// field list (UNIFORM_FIELDS), so reading the packed buffer at a field's offset is what the kernel sees. tests/sedimentGpu.test.ts checks
// the effect on the GPU.

type Packer = { packUniform(step: number): ArrayBuffer };

function cpuSim(id: string) {
  const preset = getPreset(id);
  const params = resolveParams(preset.params, { gridN: 96 });
  // the constructor does CPU work only (cavity, event plan, reservoir); the GPU is touched in init(), which is not called here
  const sim = new (Simulation as unknown as new (d: unknown, p: typeof preset, seed: number, pv: typeof params, t: object) => Simulation)(null, preset, 1, params, {});
  const pack = (step: number) => (sim as unknown as Packer).packUniform(step);
  return { preset, params, sim, pack };
}

const field = (buf: ArrayBuffer, name: string) => {
  const i = UNIFORM_FIELDS.findIndex(([n]) => n === name);
  expect(i, `field ${name}`).toBeGreaterThanOrEqual(0);
  const dv = new DataView(buf);
  return UNIFORM_FIELDS[i][1] === 'u32' ? dv.getUint32(i * 4, true) : dv.getFloat32(i * 4, true);
};

describe('packed uniform carries the bulk reservoir', () => {
  it('has the sediment fields and none of the flat-band gate fields', () => {
    const names = UNIFORM_FIELDS.map(([n]) => n);
    for (const n of ['settleW', 'gravity', 'settle', 'settleWall']) expect(names).not.toContain(n);
    expect(UNIFORM_FIELDS.find(([n]) => n === 'bulk')?.[1]).toBe('u32');
    expect(UNIFORM_FIELDS.find(([n]) => n === 'sedPpm')?.[1]).toBe('f32');
    expect(UNIFORM_FIELDS.find(([n]) => n === 'sedVol')?.[1]).toBe('f32');
  });

  it('thunderegg: cin is the mean reservoir monomer of the step and sedPpm the silica settled in it', () => {
    const { sim, params, pack } = cpuSim('thunderegg');
    expect(sim.bulk).not.toBeNull();
    let settled = 0, quiet = 0;
    for (let s = 0; s < sim.totalSteps; s += 3) {
      const t = s * sim.yearsPerStep;
      const r = sim.bulk!.between(t, t + sim.yearsPerStep);
      const b = pack(s);
      expect(field(b, 'bulk')).toBe(1);
      expect(field(b, 'cin')).toBeCloseTo(r.meanM, 2);
      expect(field(b, 'sedPpm') / Math.max(1, r.sediment)).toBeCloseTo(r.sediment / Math.max(1, r.sediment), 5);
      expect(field(b, 'sedVol') / sedimentVolumeFraction(1, params.sedimentPorosity)).toBeCloseTo(1, 5);
      if (r.sediment > 0) settled++; else quiet++;
    }
    expect(settled).toBeGreaterThan(0);
    expect(quiet).toBeGreaterThan(0);
  });

  it('a preset without a fluid block packs the inflow and no sediment', () => {
    const { sim, preset, params, pack } = cpuSim('quartz-geode');
    expect(sim.bulk).toBeNull();
    for (let s = 0; s < sim.totalSteps; s += 11) {
      const b = pack(s);
      expect(field(b, 'bulk')).toBe(0);
      expect(field(b, 'sedPpm')).toBe(0);
      expect(field(b, 'cin')).toBe(Math.fround(compositionAt(preset, params, (s + 0.5) * sim.yearsPerStep).silicaPpm));
    }
  });
});
