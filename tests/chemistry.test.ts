import { describe, expect, it } from 'vitest';
import {
  amorphousSilicaSolubilityPpm,
  enhydroBubbleFraction,
  growthRegime,
  quartzSolubilityPpm,
  relativeRate,
  waterDensity,
} from '../src/sim/chemistry';

describe('silica solubility', () => {
  it('quartz matches Rimstidt 1997 (11 ppm at 25 °C, about 61 at 100 °C)', () => {
    expect(quartzSolubilityPpm(25)).toBeCloseTo(11.0, 0);
    expect(quartzSolubilityPpm(100)).toBeGreaterThan(55);
    expect(quartzSolubilityPpm(100)).toBeLessThan(67);
  });
  it('amorphous silica is about 120 ppm at 25 °C and always above quartz', () => {
    expect(amorphousSilicaSolubilityPpm(25)).toBeGreaterThan(115);
    expect(amorphousSilicaSolubilityPpm(25)).toBeLessThan(122);
    for (const t of [10, 40, 80, 120]) expect(amorphousSilicaSolubilityPpm(t)).toBeGreaterThan(quartzSolubilityPpm(t));
  });
});

describe('kinetics', () => {
  it('Ea of about 49.8 kJ/mol: rate rises about 4.7x from 25 to 50 °C', () => {
    expect(relativeRate(25)).toBeCloseTo(1, 6);
    expect(relativeRate(50)).toBeGreaterThan(4.3);
    expect(relativeRate(50)).toBeLessThan(5.1);
  });
});

describe('regimes', () => {
  it('selects opal, chalcedony, quartz, none by saturation', () => {
    expect(growthRegime(1000, 25)).toBe('opal');
    expect(growthRegime(200, 25)).toBe('chalcedony');
    expect(growthRegime(50, 25)).toBe('quartz');
    expect(growthRegime(5, 25)).toBe('none');
  });
});

describe('enhydro', () => {
  it('water density is about 998 at 20 °C and 958 at 100 °C', () => {
    expect(waterDensity(20)).toBeCloseTo(998.2, 0);
    expect(waterDensity(100)).toBeCloseTo(958.4, 0);
  });
  it('bubble fraction grows with trapping temperature (about 4 % at 100 °C)', () => {
    expect(enhydroBubbleFraction(100)).toBeGreaterThan(0.035);
    expect(enhydroBubbleFraction(100)).toBeLessThan(0.045);
    expect(enhydroBubbleFraction(50)).toBeLessThan(enhydroBubbleFraction(150));
    expect(enhydroBubbleFraction(20)).toBe(0);
  });
});
