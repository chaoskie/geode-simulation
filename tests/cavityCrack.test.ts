import { describe, expect, it } from 'vitest';
import { cavityIsEnclosed, countLobes, crackDirections, crackLobes, crackRadiusProfile, generateCavity, makeCrackField, type CavitySpec } from '../src/sim/cavity';
import { PRESETS } from '../src/sim/presets';
import { septarianBlocksCavity, septarianCavity, thundereggCavity, thundereggWedgeCavity } from './cavityFixtures';

function fnv(c: Uint32Array): string {
  let h = 0x811c9dc5;
  for (const v of c) {
    h ^= v;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}
const same = (a: Uint32Array, b: Uint32Array) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('existing cavity shapes are unchanged', () => {
  // grid hashes at n = 64 recorded on the commit before the crack shape existed
  const base: Record<string, string> = {
    'parana-amethyst@1': 'f7daff06',
    'parana-amethyst@2': 'cc97f2b3',
    'moroccan-agate@1': 'fecf3b92',
    'moroccan-agate@2': '6596a23b',
    'quartz-geode@1': '20dabe8e',
    'quartz-geode@2': 'd2e0adbf',
    'enhydro-agate@1': 'ecf5f59c',
    'enhydro-agate@2': 'b5bead24',
    'celestine@1': '25615942',
    'celestine@2': 'bd11efb8',
  };
  it('every preset grid hashes as before', { timeout: 60_000 }, () => {
    const got: Record<string, string> = {};
    for (const p of Object.values(PRESETS).filter((q) => q.cavity.cavity.shape !== 'crack' && q.cavity.cavity.shape !== 'cauliflower')) for (const s of [1, 2]) got[`${p.id}@${s}`] = fnv(generateCavity(p.cavity, 64, s).cell);
    expect(got).toEqual(base);
  });
});

describe('crack cavity', { timeout: 60_000 }, () => {
  const variants: [string, CavitySpec][] = [['dodecahedron', thundereggCavity], ['random', septarianCavity]];

  it.each(variants)('%s: deterministic per seed, different for another seed', (_n, spec) => {
    const a = generateCavity(spec, 64, 3);
    const b = generateCavity(spec, 64, 3);
    const c = generateCavity(spec, 64, 4);
    expect(same(a.cell, b.cell)).toBe(true);
    expect(same(a.cell, c.cell)).toBe(false);
  });

  it.each(variants)('%s: enclosed for seeds 1 to 4 with a real cavity', (_n, spec) => {
    for (let seed = 1; seed <= 4; seed++) {
      const g = generateCavity(spec, 96, seed);
      expect(g.counts.cavity).toBeGreaterThan(5000);
      expect(cavityIsEnclosed(g)).toBe(true);
    }
  });

  it('the field is a pure function of position and seed', () => {
    const f1 = makeCrackField(septarianCavity.cavity.crack!, 6.8, 5);
    const f2 = makeCrackField(septarianCavity.cavity.crack!, 6.8, 5);
    for (let i = 0; i < 300; i++) {
      const p = [Math.sin(i * 1.7) * 6, Math.cos(i * 2.3) * 6, Math.sin(i * 0.9) * 6] as const;
      expect(f1.inside(...p)).toBe(f2.inside(...p));
    }
  });

  it('directions: 12 unit vectors for the dodecahedron, the requested count for random, seed dependent', () => {
    const d = crackDirections('dodecahedron', 1);
    expect(d.length).toBe(12);
    for (const v of d) expect(Math.hypot(...v)).toBeCloseTo(1, 9);
    expect(crackDirections({ random: 9 }, 1).length).toBe(9);
    expect(crackDirections('dodecahedron', 1)).not.toEqual(crackDirections('dodecahedron', 2));
  });

  it('cracks are widest at the centre and close toward the rim (width along a bisector direction)', () => {
    const c = { ...thundereggCavity.cavity.crack!, jitter: 0, coreRadiusCm: 0.01 };
    const field = makeCrackField(c, 6, 1);
    const dirs = crackDirections('dodecahedron', 1, 0);
    // a point on the sheet between sectors 0 and its nearest neighbour: along n0 + n1
    let best = 1;
    for (let j = 1; j < 12; j++) if (dirs[0][0] * dirs[j][0] + dirs[0][1] * dirs[j][1] + dirs[0][2] * dirs[j][2] > dirs[0][0] * dirs[best][0] + dirs[0][1] * dirs[best][1] + dirs[0][2] * dirs[best][2]) best = j;
    const a: [number, number, number] = [dirs[0][0] + dirs[best][0], dirs[0][1] + dirs[best][1], dirs[0][2] + dirs[best][2]];
    const l = Math.hypot(...a);
    const e = [a[0] / l, a[1] / l, a[2] / l];
    const o = [dirs[0][0] - dirs[best][0], dirs[0][1] - dirs[best][1], dirs[0][2] - dirs[best][2]];
    const ol = Math.hypot(...o);
    const halfWidth = (r: number) => {
      let w = 0;
      for (let t = 0; t < 2; t += 0.005) if (field.inside(e[0] * r + (o[0] / ol) * t, e[1] * r + (o[1] / ol) * t, e[2] * r + (o[2] / ol) * t)) w = t;
      return w;
    };
    expect(halfWidth(0.5)).toBeGreaterThan(halfWidth(2));
    expect(halfWidth(2)).toBeGreaterThan(halfWidth(4));
    expect(halfWidth(4)).toBeGreaterThan(halfWidth(5.5));
    expect(halfWidth(5.9)).toBe(0); // closed beyond the reach
  });

  it('the central void is a ball and shells are partial', () => {
    const f = makeCrackField({ partition: 'dodecahedron', widthCm: 0.2, taperExp: 1, reachFrac: 0.5, coreRadiusCm: 1, shells: [{ radiusFrac: 0.6, widthCm: 0.6 }] }, 6, 2);
    expect(f.inside(0.9, 0, 0)).toBe(true);
    let on = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      // directions spread over the sphere at the shell radius
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      if (f.inside(3.6 * r * Math.cos(a), 3.6 * y, 3.6 * r * Math.sin(a))) on++;
    }
    expect(on).toBeGreaterThan(N * 0.2);
    expect(on).toBeLessThan(N * 0.95);
    // the shell is closed beyond 0.8 R
    const far = makeCrackField({ partition: 'dodecahedron', widthCm: 0.2, taperExp: 1, reachFrac: 0.5, coreRadiusCm: 0.5, shells: [{ radiusFrac: 0.85, widthCm: 1 }] }, 6, 2);
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      expect(far.inside(5.1 * r * Math.cos(a), 5.1 * y, 5.1 * r * Math.sin(a))).toBe(false);
    }
  });

  it('exterior ribs raise the nodule radius at the star points only', () => {
    const plain: CavitySpec = { ...thundereggCavity, nodule: { ...thundereggCavity.nodule, bumpAmp: 0 }, cavity: { ...thundereggCavity.cavity, noiseAmp: 0, crack: { ...thundereggCavity.cavity.crack!, ribAmp: 0 } } };
    const ribbed: CavitySpec = { ...plain, cavity: { ...plain.cavity, crack: { ...plain.cavity.crack!, ribAmp: 0.6 } } };
    const a = generateCavity(plain, 64, 1);
    const b = generateCavity(ribbed, 64, 1);
    const total = (g: typeof a) => g.counts.cavity + g.counts.host;
    expect(total(b)).toBeGreaterThan(total(a));
    expect(b.counts.cavity).toBe(a.counts.cavity);
  });

  it('shape crack without a crack spec throws', () => {
    expect(() => generateCavity({ ...thundereggCavity, cavity: { ...thundereggCavity.cavity, crack: undefined } }, 16, 1)).toThrow();
  });
});

describe('lobe count (S5 metric)', { timeout: 60_000 }, () => {
  it('a central cut of the dodecahedron variant shows 4 to 5 lobes on seeds 1 to 4', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const n = crackLobes(thundereggCavity, seed);
      expect(n, `seed ${seed}`).toBeGreaterThanOrEqual(4);
      expect(n, `seed ${seed}`).toBeLessThanOrEqual(5);
    }
  });
  it('countLobes counts circular maxima above the core', () => {
    const prof = Array.from({ length: 360 }, (_, i) => 1 + 4 * Math.max(0, Math.cos((i * Math.PI * 2 * 5) / 360)) ** 6);
    expect(countLobes(prof, 1)).toBe(5);
    expect(countLobes(new Array(360).fill(1), 1)).toBe(0);
  });
  it('the profile of the plain star is the cavity radius per angle', () => {
    const field = makeCrackField(thundereggCavity.cavity.crack!, 6, 1);
    const p = crackRadiusProfile(field, 6, { angles: 90 });
    expect(p.length).toBe(90);
    for (const r of p) expect(r).toBeGreaterThanOrEqual(2.3);
  });
});

describe('wedge cavity (coreFaceCm, openFrac)', { timeout: 60_000 }, () => {
  const wedge = thundereggWedgeCavity.cavity.crack!;
  it('keeps distinct wedges: 3.5 to 6 lobes on seeds 1 to 4', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const n = crackLobes(thundereggWedgeCavity, seed);
      expect(n, `seed ${seed}`).toBeGreaterThanOrEqual(3.5);
      expect(n, `seed ${seed}`).toBeLessThanOrEqual(6);
    }
  });
  it('the default values change nothing', () => {
    const base = thundereggCavity.cavity.crack!;
    const a = makeCrackField(base, 6, 3);
    const b = makeCrackField({ ...base, coreFaceCm: 0, openFrac: 1 }, 6, 3);
    for (let i = 0; i < 400; i++) {
      const p = [Math.sin(i * 1.3) * 6, Math.cos(i * 2.1) * 6, Math.sin(i * 0.7) * 6] as const;
      expect(a.inside(...p)).toBe(b.inside(...p));
    }
  });
  it('the face core is a polyhedron: its radius varies with direction, a sphere is constant', () => {
    const only = { ...wedge, widthCm: 0.01, coreRadiusCm: 0.01, jitter: 0 };
    const radii = (c: typeof only) => {
      const f = makeCrackField(c, 6.3, 1);
      const out: number[] = [];
      for (let k = 0; k < 120; k++) {
        const a = (k / 120) * Math.PI * 2;
        let r = 0;
        while (r < 6 && f.inside(Math.cos(a) * r, Math.sin(a) * r, 0)) r += 0.02;
        out.push(r);
      }
      return out;
    };
    const poly = radii({ ...only, coreFaceCm: 2.6 });
    const ratio = Math.max(...poly) / Math.min(...poly);
    expect(ratio).toBeGreaterThan(1.15);
    const sphere = radii({ ...only, coreFaceCm: 0, coreRadiusCm: 2.6 });
    expect(Math.max(...sphere) / Math.min(...sphere)).toBeLessThan(1.03);
  });
  it('a lower openFrac closes some boundaries: fewer cavity cells', () => {
    const count = (c: typeof wedge) => {
      const f = makeCrackField(c, 6.3, 2);
      let k = 0;
      for (let z = -6; z <= 6; z += 0.25) for (let y = -6; y <= 6; y += 0.25) for (let x = -6; x <= 6; x += 0.25) if (f.inside(x, y, z)) k++;
      return k;
    };
    expect(count({ ...wedge, openFrac: 0.5 })).toBeLessThan(count({ ...wedge, openFrac: 1 }));
  });
});

describe('geometry round options (additive, default off)', { timeout: 60_000 }, () => {
  const crackOf = (s: CavitySpec) => s.cavity.crack!;
  const clone = (s: CavitySpec): CavitySpec => JSON.parse(JSON.stringify(s));
  it('coreWobble 0 and minWidthCm 0 leave the grid identical to the spec without them', () => {
    const b0 = clone(septarianBlocksCavity);
    const b1 = clone(septarianBlocksCavity);
    crackOf(b0).coreWobble = undefined;
    crackOf(b1).coreWobble = 0;
    crackOf(b0).blocks!.minWidthCm = undefined;
    crackOf(b1).blocks!.minWidthCm = 0;
    expect(same(generateCavity(b0, 48, 2).cell, generateCavity(b1, 48, 2).cell)).toBe(true);
  });
  it('coreWobble makes the central void irregular and keeps it enclosed', () => {
    const wob = clone(septarianBlocksCavity);
    const flat = clone(septarianBlocksCavity);
    crackOf(flat).coreWobble = 0;
    expect(same(generateCavity(wob, 48, 1).cell, generateCavity(flat, 48, 1).cell)).toBe(false);
    for (let seed = 1; seed <= 4; seed++) expect(cavityIsEnclosed(generateCavity(wob, 96, seed))).toBe(true);
  });
  it('the septarian block network reaches the rim: cracks are open between 88 and 98 percent of the reach', () => {
    const field = makeCrackField(crackOf(septarianBlocksCavity), septarianBlocksCavity.cavity.radiiCm[0], 1);
    let hit = 0;
    for (let i = 0; i < 4000; i++) {
      const u = Math.sin(i * 12.9898) * 0.5 + 0.5, v = Math.cos(i * 78.233) * 0.5 + 0.5;
      const th = 2 * Math.PI * u, z = 2 * v - 1, q = Math.sqrt(1 - z * z), r = field.reachCm * (0.88 + 0.1 * ((i * 0.618) % 1));
      if (field.inside(r * q * Math.cos(th), r * z, r * q * Math.sin(th))) hit++;
    }
    expect(hit).toBeGreaterThan(40);
  });
  it('the thunderegg wedge cavity is larger than the first-round one and enclosed on seeds 1 to 4', () => {
    const a = generateCavity(thundereggCavity, 64, 1), w = generateCavity(thundereggWedgeCavity, 64, 1);
    expect(w.counts.cavity).toBeGreaterThan(a.counts.cavity);
    for (let seed = 1; seed <= 4; seed++) expect(cavityIsEnclosed(generateCavity(thundereggWedgeCavity, 96, seed))).toBe(true);
  });
});
