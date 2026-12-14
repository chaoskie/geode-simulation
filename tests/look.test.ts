import { describe, expect, it } from 'vitest';
import { LOOKS } from '../src/render/look';
import { MAX_OPTICS_MINERALS, UNIFORM_VEC4S, sceneWgsl } from '../src/render/sceneShader';
import { MINERALS, OPTICS_MODELS } from '../src/sim/minerals';

describe('looks', () => {
  it('every look defines every knob', () => {
    const optional = ['fibrous', 'calciteFeGain'];
    const keys = Object.keys(LOOKS.parana).sort();
    for (const [name, look] of Object.entries(LOOKS)) expect(Object.keys(look).filter((k) => !optional.includes(k)).sort(), name).toEqual(keys);
  });
  it('quartz has its own look, colourless and with the parana basalt host kept for parana only', () => {
    const q = LOOKS.quartz;
    expect(q).toBeDefined();
    expect(q.amethystGain).toBeLessThan(LOOKS.parana.amethystGain);
    // parana: grey basalt (the channels of the host stay close together)
    expect(Math.max(...LOOKS.parana.host) - Math.min(...LOOKS.parana.host)).toBeLessThan(0.05);
  });
});

describe('calcite look', () => {
  it('keeps the calcite knobs inside their documented bounds', () => {
    for (const [name, look] of Object.entries(LOOKS)) {
      expect(look.calciteIor, name).toBeGreaterThanOrEqual(1.486);
      expect(look.calciteIor, name).toBeLessThanOrEqual(1.658);
      expect(look.calciteMilk, name).toBeGreaterThanOrEqual(0);
      expect(look.calciteMilk, name).toBeLessThanOrEqual(0.6);
      for (const c of look.calciteSigma) { expect(c, name).toBeGreaterThanOrEqual(0); expect(c, name).toBeLessThanOrEqual(0.5); }
      // honey: blue is absorbed most
      expect(look.calciteSigma[2], name).toBeGreaterThan(look.calciteSigma[0]);
    }
  });
});

describe('scene shader', () => {
  it('switches the crystal shape by kind and has no quartz-only ray call left', () => {
    const src = sceneWgsl();
    expect(src).not.toContain('qzRayN');
    expect(src).toContain('crystalRayN(kind, ro, rdc, sz)');
    expect(src).toContain('crystalFaceNormal(kind,');
    expect(src).not.toContain('QZ_N[u32(h.z)]');
  });
  it('has exactly one call site of traceHalf, shadeSolid and shadeCrystal (the driver compiles each call site as a copy)', () => {
    const src = sceneWgsl();
    const calls = (name: string) => (src.match(new RegExp(`(?<!fn )\\b${name}\\(`, 'g')) ?? []).length;
    expect(calls('traceHalf')).toBe(1);
    expect(calls('shadeSolid')).toBe(1);
    expect(calls('shadeCrystal')).toBe(1);
  });
  it('declares as many uniform vec4s as the renderer uploads', () => {
    const src = sceneWgsl();
    const start = src.indexOf('struct Uniforms {');
    const block = src.slice(start, src.indexOf('\n}', start));
    const arrays = [...block.matchAll(/array<vec4f, (\d+)>/g)].reduce((n, m) => n + Number(m[1]), 0);
    const count = (block.replace(/array<vec4f, \d+>/g, '').match(/vec4[fu]\b/g) ?? []).length + arrays;
    expect(count).toBe(UNIFORM_VEC4S);
  });
});

describe('optics table', () => {
  it('is read by the scene shader through the mineral of the shape and keeps no quartz or calcite constant in the crystal paths', () => {
    const src = sceneWgsl();
    expect(src).toContain('fn crModel(');
    expect(src).toContain('OPT_OPAQUE_METAL');
    expect(src).toMatch(/fn crIor\(kind: u32\) -> f32 \{ return optA\(kind\)\.x; \}/);
    expect(src).not.toContain('U.calcB.x');
    expect(src).not.toContain('NQ.y');
  });
  it('takes the iron gain of a ferroan calcite from the optics row and defaults to none', () => {
    expect(sceneWgsl()).toContain('fn tableSigma(cid: u32, fe: f32)');
    expect(sceneWgsl()).toContain('optC(kind).w');
    for (const [name, look] of Object.entries(LOOKS)) {
      expect(look.calciteFeGain ?? 0, name).toBeGreaterThanOrEqual(0);
      expect(look.calciteFeGain ?? 0, name).toBeLessThanOrEqual(1);
    }
    expect(LOOKS.parana.calciteFeGain ?? 0).toBe(0);
    expect(LOOKS.septarian.calciteFeGain ?? 0).toBe(0); // off until the spar cut shows zoning (look.ts comment)
  });
  it('names the models in the order of OPTICS_MODELS', () => {
    const src = sceneWgsl();
    OPTICS_MODELS.forEach((m, i) => expect(src).toContain(`const OPT_${m.toUpperCase().replace(/-/g, '_')}: u32 = ${i}u;`));
  });
  it('refuses a mineral table longer than the optics array', () => {
    const many = Array.from({ length: MAX_OPTICS_MINERALS + 1 }, (_, i) => ({ ...MINERALS[0], id: `m${i}` }));
    expect(() => sceneWgsl(many)).toThrow();
  });
});
