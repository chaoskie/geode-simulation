import { describe, expect, it } from 'vitest';
import { resolveParams } from '../src/sim/params';
import { getPreset } from '../src/sim/presets';
import { Simulation, UNIFORM_FIELDS } from '../src/sim/simulation';
import { compositionAt } from '../src/sim/timeline';

// The flat-band gate reaches the GPU as the uniform field settleW (issue 52). The CPU packing and the WGSL struct are generated from one
// field list (UNIFORM_FIELDS), so reading the packed buffer at that field's offset is what the kernel sees. A gate packed as zero, or a
// field that moved, would leave the flat bands off with no other test failing; tests/flatBandGpu.test.ts checks the effect on the GPU.

type Packer = { packUniform(step: number): ArrayBuffer };

describe('packed uniform carries the flat-band gate', () => {
  const preset = getPreset('thunderegg');
  const params = resolveParams(preset.params, { gridN: 96 });
  // the constructor does CPU work only (cavity, event plan); the GPU is touched in init(), which is not called here
  const sim = new (Simulation as unknown as new (d: unknown, p: typeof preset, seed: number, pv: typeof params, t: object) => Simulation)(null, preset, 1, params, {});
  const pack = (step: number) => (sim as unknown as Packer).packUniform(step);
  const field = (buf: ArrayBuffer, name: string) => {
    const i = UNIFORM_FIELDS.findIndex(([n]) => n === name);
    expect(i, `field ${name}`).toBeGreaterThanOrEqual(0);
    const dv = new DataView(buf);
    return UNIFORM_FIELDS[i][1] === 'u32' ? dv.getUint32(i * 4, true) : dv.getFloat32(i * 4, true);
  };
  const weightAt = (step: number) => compositionAt(preset, params, step * sim.yearsPerStep + sim.yearsPerStep / 2).fluid.settleWeight;

  it('has settleW as an f32 field', () => {
    const f = UNIFORM_FIELDS.find(([n]) => n === 'settleW');
    expect(f?.[1]).toBe('f32');
  });

  it('packs comp.fluid.settleWeight at the settleW offset, open and shut', () => {
    let open = -1, shutWall = -1, shutFlat = -1;
    for (let s = 0; s < sim.totalSteps; s++) {
      const comp = compositionAt(preset, params, s * sim.yearsPerStep + sim.yearsPerStep / 2);
      const w = comp.fluid.settleWeight;
      if (comp.stage === 2 && w > 0.9 && open < 0) open = s;
      if (comp.stage === 1 && w === 0 && shutWall < 0) shutWall = s;
      if (comp.stage === 2 && w === 0 && shutFlat < 0) shutFlat = s;
    }
    expect(open, 'a step with the gate open').toBeGreaterThanOrEqual(0);
    expect(shutWall, 'a step with the gate shut (wall stage)').toBeGreaterThanOrEqual(0);
    expect(shutFlat, 'a step between pulses of the flat stage').toBeGreaterThanOrEqual(0);
    const o = pack(open);
    expect(field(o, 'settleW')).toBeGreaterThan(0.9);
    expect(field(o, 'settleW')).toBeCloseTo(weightAt(open), 6);
    expect(field(o, 'levelBands')).toBe(1);
    expect(field(o, 'stage')).toBe(2);
    for (const s of [shutWall, shutFlat]) expect(field(pack(s), 'settleW')).toBe(0);
    expect(field(pack(shutWall), 'levelBands')).toBe(0);
    expect(field(pack(shutFlat), 'levelBands')).toBe(1);
  });

  it('packs every step of the run with the timeline weight', () => {
    for (let s = 0; s < sim.totalSteps; s += 7) expect(field(pack(s), 'settleW')).toBeCloseTo(weightAt(s), 6);
  });
});
