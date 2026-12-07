import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/sim/presets';
import { cardFor } from '../src/ui/presetInfo';

describe('start cards', () => {
  const cards = Object.values(PRESETS).map(cardFor);
  it('give every listed preset a locality, a short line and its own colours', () => {
    expect(cards.length).toBe(Object.keys(PRESETS).length);
    for (const c of cards) {
      expect(c.locality, c.id).not.toBe('');
      expect(c.tagline.length, c.id).toBeLessThanOrEqual(100);
      expect(c.swatch.every((s) => /^#[0-9a-f]{6}$/.test(s)), c.id).toBe(true);
      expect(c.swatch, c.id).not.toEqual(['#55504a', '#8a857d', '#c8c3ba']);
    }
    expect(new Set(cards.map((c) => c.swatch.join())).size).toBe(cards.length);
  });
  it('promise nothing the simulation does not show, and use no em dash', () => {
    for (const c of cards) {
      expect(c.tagline, c.id).not.toMatch(/water-level|horizontal/i);
      expect(`${c.locality} ${c.tagline}`, c.id).not.toContain('—');
    }
    expect(cardFor(PRESETS['moroccan-agate']).tagline).not.toContain('almost the whole');
  });
  it('falls back to the preset description for an unlisted id', () => {
    const c = cardFor({ ...PRESETS['quartz-geode'], id: 'new-one', description: 'A fallback.' });
    expect(c.tagline).toBe('A fallback.');
    expect(c.locality).toBe('');
  });
});
