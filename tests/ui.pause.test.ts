import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/sim/presets';
import { stageEndSteps, stageEnds, stageIndexAt, stageStarts } from '../src/sim/timeline';
import { describeGeode, type MetricsLike } from '../src/ui/describe';
import { canCut, canRegrow, canResume, initialModel, isStepping, reduce, showsXray, type Event, type Halt, type Model } from '../src/ui/model';
import { haltAt, nextStop, stepsBeforeStop } from '../src/ui/stops';

// Pause the growth and cut the geode at any stage (issue 72): the model, the stops at stage ends and the text of a halted cut.

const run = (events: Event[], from: Model = initialModel()) => events.reduce(reduce, from);
const toGrowing = (): Model => run([{ type: 'ready' }, { type: 'select', presetId: 'parana-amethyst' }, { type: 'start' }, { type: 'loaded' }]);
const halt: Halt = { stage: 1, stageEnd: true, time: 120_000 };

describe('halting a growing geode', () => {
  it('halts into the cut state, cuts, closes, and resumes growing', () => {
    let m = run([{ type: 'toggleXray' }, { type: 'halt', halt }], toGrowing());
    expect(m.phase).toBe('grown');
    expect(m.halt).toEqual(halt);
    expect(canCut(m)).toBe(true);
    expect(canResume(m)).toBe(true);
    expect(isStepping(m)).toBe(false);
    m = run([{ type: 'crack', kind: 'saw' }, { type: 'opened' }], m);
    expect(m.phase).toBe('opened');
    expect(m.halt).toEqual(halt);
    expect(canResume(m)).toBe(false);
    expect(reduce(m, { type: 'resume' })).toBe(m);
    m = run([{ type: 'close' }, { type: 'closed' }], m);
    expect(m.phase).toBe('grown');
    expect(m.halt).toEqual(halt);
    m = run([{ type: 'resume' }], m);
    expect(m.phase).toBe('growing');
    expect(m.halt).toBeNull();
    expect(isStepping(m)).toBe(true);
    expect(showsXray(m)).toBe(true);
  });

  it('a fully grown geode has no halt and cannot resume', () => {
    const m = run([{ type: 'halt', halt }, { type: 'resume' }, { type: 'finished' }], toGrowing());
    expect(m.phase).toBe('grown');
    expect(m.halt).toBeNull();
    expect(canResume(m)).toBe(false);
    expect(reduce(m, { type: 'resume' })).toBe(m);
    expect(reduce(m, { type: 'halt', halt })).toBe(m);
  });

  it('regrow and new geode clear the halt; the stop choice is kept across a regrow', () => {
    let m = run([{ type: 'setStopAfter', stopAfter: 2 }, { type: 'halt', halt }], toGrowing());
    expect(canRegrow(m)).toBe(true);
    m = run([{ type: 'regrow' }], m);
    expect(m.phase).toBe('loading');
    expect(m.halt).toBeNull();
    expect(m.stopAfter).toBe(2);
    m = run([{ type: 'loaded' }, { type: 'halt', halt }, { type: 'newGeode' }], m);
    expect(m.phase).toBe('start');
    expect(m.halt).toBeNull();
  });

  it('only halts while growing', () => {
    for (const m of [initialModel(), run([{ type: 'ready' }])]) expect(reduce(m, { type: 'halt', halt })).toBe(m);
  });
});

describe('stops at stage ends', () => {
  const ends = [10, 25, 25, 40, 60];
  it('runs to the end without a stop', () => {
    expect(nextStop(null, ends, 0, 60)).toBeNull();
  });
  it('stops at every stage end before the last when asked for each stage', () => {
    expect(nextStop('each', ends, 0, 60)).toBe(10);
    expect(nextStop('each', ends, 10, 60)).toBe(25);
    expect(nextStop('each', ends, 25, 60)).toBe(40);
    expect(nextStop('each', ends, 40, 60)).toBeNull(); // the end of the last stage finishes the run, it is not a halt
  });
  it('stops once after one chosen stage, and not again once past it', () => {
    expect(nextStop(3, ends, 0, 60)).toBe(40);
    expect(nextStop(3, ends, 40, 60)).toBeNull();
    expect(nextStop(4, ends, 0, 60)).toBeNull();
  });
  it('caps a batch so it lands on the stop', () => {
    expect(stepsBeforeStop(50, 0, 10)).toBe(10);
    expect(stepsBeforeStop(5, 0, 10)).toBe(5);
    expect(stepsBeforeStop(5, 0, null)).toBe(5);
  });
  it('names the stage a halt finished, or the one it stopped in', () => {
    expect(haltAt(ends, 25, 2500, 3)).toEqual({ stage: 2, stageEnd: true, time: 2500 });
    expect(haltAt(ends, 30, 3000, 3)).toEqual({ stage: 3, stageEnd: false, time: 3000 });
  });
});

describe('stage end helpers', () => {
  const p = PRESETS['parana-amethyst'];
  it('stage ends follow the starts, and the end steps land on or after each end', () => {
    const starts = stageStarts(p), ends = stageEnds(p);
    for (let i = 0; i + 1 < starts.length; i++) expect(ends[i]).toBe(starts[i + 1]);
    const dt = 250, total = Math.ceil(ends[ends.length - 1] / dt);
    const steps = stageEndSteps(p, dt, total);
    expect(steps[steps.length - 1]).toBe(total);
    steps.forEach((s, i) => { expect(s * dt).toBeGreaterThanOrEqual(ends[i]); expect((s - 1) * dt).toBeLessThan(ends[i]); });
    expect(stageIndexAt(p, 0)).toBe(0);
    expect(stageIndexAt(p, ends[0])).toBe(1);
    expect(stageIndexAt(p, ends[ends.length - 1] * 2)).toBe(p.stages.length - 1);
  });
});

describe('describing a halted cut', () => {
  const p = PRESETS['parana-amethyst'];
  const m: MetricsLike = {
    fillFraction: 0.12, cavityVolumeCm3: 100, totalYears: 1_350_000, time: 200_000,
    volumesCm3: { Celadonite: 3, Chalcedony: 9, OpalCT: 0, Quartz: 0, Calcite: 0, Fluid: 88, Gas: 0 },
    crystalsNucleated: 0, crystalsSurviving: 0, meanCrystalLengthCm: 0, maxCrystalLengthCm: 0,
    rimThicknessCm: 0.3, rimThicknessMaxCm: 0.5, enhydroWaterFraction: 0, endMode: 'running', sealed: false,
  };
  it('says growth is paused, the cavity is still full of fluid, and where it stopped', () => {
    const d = describeGeode(m, p, 'saw', 1, { stage: 1, stageEnd: true, time: 200_000 });
    const text = Object.fromEntries(d.zones.map((z) => [z.id, z.text]));
    expect(d.heading).toBe('Sawn and polished while growing');
    expect(text.hollow).toContain('12%');
    expect(text.hollow).toContain('still full of fluid');
    expect(text.hollow).not.toContain('drained');
    expect(text.time).toContain(`at the end of the stage "${p.stages[1].name}"`);
    const mid = describeGeode(m, p, 'crack', 1, { stage: 2, stageEnd: false, time: 200_000 });
    expect(mid.zones.find((z) => z.id === 'time')!.text).toContain(`in the stage "${p.stages[2].name}"`);
  });
});
