import { describe, expect, it } from 'vitest';
import { fieldRebuildDue } from '../src/render/distanceField';

const base = { live: true, built: true, sameCells: true, nowMs: 1000, builtMs: 900, intervalMs: 250 };

describe('fieldRebuildDue', () => {
  it('waits while a growing state is younger than the interval', () => {
    expect(fieldRebuildDue(base)).toBe(false);
    expect(fieldRebuildDue({ ...base, nowMs: 1149 })).toBe(false);
  });
  it('rebuilds a growing state once the interval has passed', () => {
    expect(fieldRebuildDue({ ...base, nowMs: 1150 })).toBe(true);
  });
  it('always rebuilds the finished state, the first build and a new cell buffer', () => {
    expect(fieldRebuildDue({ ...base, live: false })).toBe(true);
    expect(fieldRebuildDue({ ...base, built: false })).toBe(true);
    expect(fieldRebuildDue({ ...base, sameCells: false })).toBe(true);
  });
});
