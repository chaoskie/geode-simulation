// The pure functions of hillclimb/science.mjs: the druse density slope behind shellFalloff, and the scoping of global
// parameters to the presets they can change.
import { describe, expect, it } from 'vitest';
// @ts-ignore: plain JS module without declarations
import { affectedPresets, crystalDensitySlope, mineralParamUsers } from '../hillclimb/science.mjs';
import { MINERALS, stageMinerals } from '../src/sim/minerals';
import { PARAMS } from '../src/sim/params';
import { PRESETS } from '../src/sim/presets';

interface Shell { rCm: number; crystals: number; cells: number }
const slopeOrNull = crystalDensitySlope as (shells: Shell[], thicknessCm: number) => number | null;
/** The slope of a profile that has one. */
const slopeOf = (shells: Shell[], thicknessCm: number): number => slopeOrNull(shells, thicknessCm) as number;

/** 0.25 cm shells from `rMin` to `rMax`; the density peaks at `base` and falls by k e-folds per `thick` cm inward, nothing outside. */
function druse(base: number, thick: number, k: number, rMin = 1, rMax = 5): Shell[] {
  const out: Shell[] = [];
  for (let r = rMin + 0.125; r < rMax; r += 0.25) {
    if (r > base) continue;
    const cells = 4000 * r * r;
    out.push({ rCm: r, crystals: Math.max(1, Math.round(cells * 0.2 * Math.exp((-k * (base - r)) / thick))), cells });
  }
  return out;
}

describe('crystalDensitySlope (shellFalloff)', () => {
  it('recovers the e-folds per druse thickness of an exponential fall', () => {
    expect(slopeOf(druse(4.5, 1.3, 1.8), 1.3)).toBeCloseTo(1.8, 1);
    expect(slopeOf(druse(4.5, 1.3, 0.5), 1.3)).toBeCloseTo(0.5, 1);
  });

  it('is normalised to the druse thickness', () => {
    // the same profile in cm, read against a druse twice as thick, falls twice as fast per druse thickness
    const s = druse(4.5, 1.3, 1.8);
    expect(slopeOf(s, 2.6)).toBeCloseTo(slopeOf(s, 1.3) * 2, 6);
  });

  it('does not jump when the druse base crosses a 1 cm edge (the flip of the old two-shell ratio)', () => {
    const v: number[] = [];
    for (let base = 3.6; base <= 4.6; base += 0.05) v.push(slopeOf(druse(base, 1.3, 1.8), 1.3));
    expect(Math.max(...v) - Math.min(...v)).toBeLessThan(0.1);
  });

  it('is zero for a flat profile, and missing where the density rises to the innermost shell (no druse base to fit from)', () => {
    expect(Math.abs(slopeOf(druse(4.5, 1.3, 0), 1.3))).toBeLessThan(0.05);
    expect(slopeOrNull(druse(4.5, 1.3, -1), 1.3)).toBeNull();
  });

  it('is not moved by a thin tail of a few tall crystals', () => {
    const s = druse(4.5, 1.3, 1.8);
    const tail = [1.1, 1.3, 1.5].map((r) => ({ rCm: r, crystals: 1, cells: 4000 * r * r }));
    const withTail = slopeOf([...tail, ...s.filter((q) => q.rCm > 1.6)], 1.3);
    expect(Math.abs(withTail - slopeOf(s, 1.3))).toBeLessThan(0.15);
  });

  it('returns null (missing, not scored) for degenerate input', () => {
    expect(slopeOrNull([], 1)).toBeNull();
    expect(slopeOrNull(druse(4.5, 1.3, 1.8), 0)).toBeNull();
    expect(slopeOrNull([{ rCm: 4, crystals: 5, cells: 100 }, { rCm: 3, crystals: 2, cells: 100 }], 1)).toBeNull();
    expect(slopeOrNull([{ rCm: 4, crystals: 5, cells: 0 }, { rCm: 3, crystals: 2, cells: 0 }, { rCm: 2, crystals: 1, cells: 0 }], 1)).toBeNull();
    // no shell with enough crystals to be the base
    expect(slopeOrNull([4, 3, 2, 1].map((r) => ({ rCm: r, crystals: 2, cells: 100 })), 1)).toBeNull();
    // the densest shell with enough crystals is the innermost: nothing inward to fit
    expect(slopeOrNull([{ rCm: 1, crystals: 9, cells: 100 }, { rCm: 2, crystals: 3, cells: 100 }, { rCm: 3, crystals: 3, cells: 100 }, { rCm: 4, crystals: 3, cells: 100 }], 1)).toBeNull();
  });

  it('is not zeroed by a tiny, dense shell at the cavity centre (quartz-geode seed 6)', () => {
    const s = druse(4.5, 1.3, 1.8);
    // 2 crystals on 32 cells: the highest density of all, but a Poisson count of 2 on a tiny area
    const withCentre = [{ rCm: 0.125, crystals: 2, cells: 32 }, ...s];
    expect(slopeOf(withCentre, 1.3)).toBeGreaterThan(1.2);
    expect(Math.abs(slopeOf(withCentre, 1.3) - slopeOf(s, 1.3))).toBeLessThan(0.3);
  });
});

describe('affectedPresets (scoping of global parameters)', () => {
  const ids = Object.keys(PRESETS);
  const users = mineralParamUsers(MINERALS, PARAMS.map((p) => p.key)) as Map<string, Set<string>>;
  const param = (key: string) => PARAMS.find((p) => p.key === key)!;
  const scope = (key: string, presets = PRESETS) => affectedPresets(param(key), ids, presets, users, stageMinerals) as string[];
  const withMineral = (id: string) => ids.filter((p) => PRESETS[p].stages.some((st) => stageMinerals(st).some((m) => m.id === id)));

  it('finds the parameters each mineral reads in the mineral table', () => {
    expect([...users.get('celestineRateScale')!]).toEqual(['celestine']);
    expect([...users.get('pyriteNucleation')!]).toEqual(['pyrite']);
    expect([...users.get('dolomiteSpacingCm')!]).toEqual(['dolomite']);
    expect([...users.get('calciteEaKJ')!].sort()).toEqual(['calcite', 'calcite-fringe']);
    expect(users.get('nucleationDensity')!.has('quartz')).toBe(true);
    expect(users.has('temperatureOffsetC')).toBe(false);
  });

  it('limits celestine, pyrite and dolomite parameters to the presets that use the mineral', () => {
    for (const [prefix, mineral] of [['celestine', 'celestine'], ['pyrite', 'pyrite'], ['dolomite', 'dolomite']]) {
      const used = withMineral(mineral);
      expect(used.length).toBeGreaterThan(0);
      expect(used.length).toBeLessThan(ids.length);
      for (const suffix of ['RateScale', 'EaKJ', 'Nucleation', 'SpacingCm']) expect(scope(prefix + suffix)).toEqual(used);
    }
  });

  it('limits calcite parameters to presets with a calcite phase or mineral', () => {
    const used = ids.filter((p) => withMineral('calcite').includes(p) || withMineral('calcite-fringe').includes(p));
    expect(scope('calciteRateScale')).toEqual(used);
    expect(scope('calciteSpacingCm')).toEqual(withMineral('calcite').filter((p) => !PRESETS[p].params || !('calciteSpacingCm' in PRESETS[p].params!)));
  });

  it('leaves out a preset that overrides the parameter itself', () => {
    expect(scope('secondarySqz')).not.toContain('parana-amethyst');
    expect(scope('druseTransmission')).not.toContain('parana-amethyst');
  });

  it('scopes the fluid and bulk reservoir parameters to presets with a fluid stage (read from the parameter label)', () => {
    const withFluid = ids.filter((p) => PRESETS[p].stages.some((s) => s.fluid));
    expect(withFluid).toEqual(['parana-amethyst', 'thunderegg']);
    // the sol barrier also gates the opal mineral (issue 59), so it reaches the preset with an opal stage and no fluid block
    expect(scope('nucleationBarrierKT').sort()).toEqual([...withFluid, 'moroccan-agate'].sort());
    for (const key of ['solParticleNm', 'polyvalentCritMM', 'flocExponent', 'colloidGelGL', 'bulkExchangePerKyr', 'colloidSettleYears', 'sedimentPorosity']) {
      expect(scope(key)).toEqual(withFluid.filter((p) => !PRESETS[p].params || !(key in PRESETS[p].params!)));
    }
  });

  it('keeps every preset for a parameter no mineral or stage option reads', () => {
    const free = (key: string) => ids.filter((p) => !PRESETS[p].params || !(key in PRESETS[p].params!));
    expect(scope('temperatureOffsetC')).toEqual(free('temperatureOffsetC'));
    expect(scope('sealExponent')).toEqual(free('sealExponent'));
  });

  it('scopes a stage-option parameter to presets with a stage that has the option, unless the preset overrides it', () => {
    const stage = (fluid: boolean) => ({ ...PRESETS['quartz-geode'].stages[0], fluid: fluid ? PRESETS.thunderegg.stages[0].fluid : undefined });
    const fake = {
      dry: { ...PRESETS['quartz-geode'], params: undefined, stages: [stage(false)] },
      wet: { ...PRESETS['quartz-geode'], params: undefined, stages: [stage(false), stage(true)] },
      own: { ...PRESETS['quartz-geode'], params: { bulkExchangePerKyr: 300 }, stages: [stage(true)] },
    };
    const run = (key: string) => affectedPresets(param(key), Object.keys(fake), fake, users, stageMinerals) as string[];
    expect(run('bulkExchangePerKyr')).toEqual(['wet']);
    expect(run('colloidSettleYears')).toEqual(['wet', 'own']);
  });
});
