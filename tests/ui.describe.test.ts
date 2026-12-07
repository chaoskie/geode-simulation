import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/sim/presets';
import { describeGeode, quartzIronPpm, type MetricsLike } from '../src/ui/describe';
import { formatLength, formatRate, formatYears, formatYearsShort, formatValue } from '../src/ui/format';

const base: MetricsLike = {
  fillFraction: 0.58, cavityVolumeCm3: 100, totalYears: 1_350_000, time: 1_350_000,
  volumesCm3: { Celadonite: 3, Chalcedony: 30, OpalCT: 0, Quartz: 22, Calcite: 3, Fluid: 0, Gas: 42 },
  crystalsNucleated: 4210, crystalsSurviving: 380, meanCrystalLengthCm: 1.2, maxCrystalLengthCm: 2.1,
  rimThicknessCm: 0.62, rimThicknessMaxCm: 1.1, enhydroWaterFraction: 0, endMode: 'drained', sealed: false,
};

describe('describeGeode', () => {
  const parana = PRESETS['parana-amethyst'];
  it('gives one zone per feature, from the metrics', () => {
    const d = describeGeode(base, parana, 'saw');
    expect(d.zones.map((z) => z.id)).toEqual(['host', 'rim', 'bands', 'crystals', 'calcite', 'hollow', 'time']);
    const text = Object.fromEntries(d.zones.map((z) => [z.id, z.text]));
    expect(text.rim).toContain('6 mm');
    expect(text.rim).toContain('1.1 cm');
    expect(text.crystals).toContain('380 crystals survived out of 4,210');
    expect(text.crystals).toContain('violet');
    expect(text.hollow).toContain('58%');
    expect(text.hollow).toContain('not an enhydro');
    expect(text.time).toContain('1.35 million years');
    expect(d.heading).toBe('Sawn and polished');
  });
  it('reports an enhydro with its water share, and a cracked face differently from a sawn one', () => {
    const d = describeGeode({ ...base, endMode: 'enhydro', enhydroWaterFraction: 0.99, sealed: true }, PRESETS['enhydro-agate'], 'crack');
    const hollow = d.zones.find((z) => z.id === 'hollow')!;
    expect(hollow.title).toBe('Water pocket');
    expect(hollow.text).toContain('99%');
    expect(d.heading).toBe('Cracked open');
    expect(d.zones.find((z) => z.id === 'bands')!.text).toContain('rough');
  });
  it('leaves out zones that are not there and handles no survivors and a full cavity', () => {
    const d = describeGeode(
      { ...base, volumesCm3: { Chalcedony: 90 }, fillFraction: 0.99, crystalsNucleated: 50, crystalsSurviving: 0, rimThicknessCm: 0 },
      PRESETS['moroccan-agate'], 'saw',
    );
    const ids = d.zones.map((z) => z.id);
    expect(ids).not.toContain('rim');
    expect(ids).not.toContain('calcite');
    expect(d.zones.find((z) => z.id === 'crystals')!.text).toContain('none stands free');
    expect(d.zones.find((z) => z.id === 'hollow')!.text).toContain('solid');
  });
  it('mentions a steady supply when the preset has no pulses, and little iron when the quartz has none', () => {
    const quartz = PRESETS['quartz-geode'];
    expect(quartzIronPpm(quartz, 1)).toBeLessThanOrEqual(20);
    const d = describeGeode(base, quartz, 'saw');
    expect(d.zones.find((z) => z.id === 'crystals')!.text).toContain('stays clear');
    expect(quartzIronPpm(PRESETS['parana-amethyst'], 2)).toBeGreaterThan(quartzIronPpm(PRESETS['parana-amethyst'], 1));
  });
  it('never uses an em dash', () => {
    for (const p of Object.values(PRESETS)) {
      const d = describeGeode(base, p, 'crack');
      expect([d.heading, d.intro, ...d.zones.map((z) => z.text)].join(' ')).not.toContain('—');
    }
  });
});

describe('describeGeode for the carbonate and sulfate presets', () => {
  const none: MetricsLike = { ...base, volumesCm3: {}, crystalsNucleated: 0, crystalsSurviving: 0, rimThicknessCm: 0 };
  it('names fibrous calcite and late calcite crystals without calling them a coat', () => {
    const d = describeGeode({ ...none, volumesCm3: { FibrousCalcite: 20, Calcite: 24 }, crystalsNucleated: 100, crystalsSurviving: 40 }, PRESETS.septarian, 'saw');
    const text = Object.fromEntries(d.zones.map((z) => [z.id, z.text]));
    expect(text.fringe).toContain('fibres');
    expect(text.fringe).toContain('20%');
    expect(text.calcite).toContain('separate crystals');
    expect(text.calcite).not.toContain('silica');
    expect(text.calcite).not.toContain('coat');
    expect(text.crystals).toContain('They are calcite.');
    expect(text.host).toContain('Cracks split');
  });
  it('says calcite came after the silica when there is silica', () => {
    const d = describeGeode(base, PRESETS['parana-amethyst'], 'saw');
    const text = d.zones.find((z) => z.id === 'calcite')!.text;
    expect(text).toContain('once the silica was over');
    expect(text).not.toContain('coat');
  });
  it('describes celestine spears and the quartz beside them', () => {
    const d = describeGeode({ ...base, volumesCm3: { Chalcedony: 7, Quartz: 20, Celestine: 26 } }, PRESETS.celestine, 'saw');
    const text = Object.fromEntries(d.zones.map((z) => [z.id, z.text]));
    expect(text.celestine).toContain('spears');
    expect(text.celestine).toContain('26%');
    expect(text.crystals).toContain('They are quartz and celestine.');
  });
  it('gives the star and the knobbly outline in the host zone, and nothing for other presets', () => {
    const host = (id: string) => describeGeode(base, PRESETS[id], 'saw').zones[0].text;
    expect(host('thunderegg')).toContain('star');
    expect(host('keokuk')).toContain('knobbly');
    expect(host('quartz-geode')).not.toContain('star');
  });
});

describe('formatting', () => {
  it('formats years, rates and lengths in words', () => {
    expect(formatYears(1_350_000)).toBe('1.35 million years');
    expect(formatYears(60_000)).toBe('60,000 years');
    expect(formatYearsShort(340_000)).toBe('340 kyr');
    expect(formatYearsShort(1_350_000)).toBe('1.35 Myr');
    expect(formatRate(10_000)).toBe('10,000 years per second');
    expect(formatRate(1e6)).toBe('1 million years per second');
    expect(formatLength(0.04)).toBe('0.4 mm');
    expect(formatLength(0.62)).toBe('6 mm');
    expect(formatLength(2.14)).toBe('2.1 cm');
    expect(formatValue(0.0213, 0.005, 1)).toBe('0.021');
    expect(formatValue(49.8, 45, 55)).toBe('49.8');
  });
});
