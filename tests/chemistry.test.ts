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

describe('amorphous silica above 75 °C', () => {
  const am = amorphousSilicaSolubilityPpm;
  const fr = (t: number) => 10 ** (-731 / (t + 273.15) + 4.52);
  it("keeps the van't Hoff numbers at and below 75 °C", () => {
    expect(am(25)).toBeCloseTo(119.9, 1);
    expect(am(75)).toBeCloseTo(302.0, 1);
  });
  it('is continuous at 75 °C', () => {
    expect(Math.abs(am(75 + 1e-9) - am(75)) / am(75)).toBeLessThan(1e-6);
  });
  it('is monotonic from 0 to 250 °C', () => {
    for (let t = 1; t <= 250; t++) expect(am(t)).toBeGreaterThan(am(t - 1));
  });
  it('lies between the absolute and the rescaled Fournier and Rowe curve at 100 °C', () => {
    expect(am(100)).toBeCloseTo(403.6, 0);
    expect(am(100)).toBeGreaterThan(fr(100));
    expect(am(100)).toBeLessThan((fr(100) * am(75)) / fr(75));
  });
  it('equals Fournier and Rowe from 150 °C (160, 200 °C) and stays near Gunnarsson and Arnorsson at 250 °C', () => {
    expect(am(160)).toBeCloseTo(fr(160), 6);
    expect(am(200)).toBeCloseTo(944.1, 0);
    expect(am(250)).toBeCloseTo(1326.5, 0);
    const T = 250 + 273.15;
    const ga = 10 ** (-8.476 - 485.24 / T - 2.268e-6 * T * T + 3.068 * Math.log10(T)) * 60.08 * 1000;
    expect(Math.abs(am(250) / ga - 1)).toBeLessThan(0.07);
  });
  it('stays above quartz to 250 °C', () => {
    for (const t of [100, 160, 200, 250]) expect(am(t)).toBeGreaterThan(quartzSolubilityPpm(t));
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
    expect(growthRegime(1000, 25, 4)).toBe('opal');
    expect(growthRegime(200, 25, 4)).toBe('chalcedony');
    expect(growthRegime(50, 25, 4)).toBe('quartz');
    expect(growthRegime(5, 25, 4)).toBe('none');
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
