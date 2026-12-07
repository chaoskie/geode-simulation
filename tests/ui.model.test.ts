import { describe, expect, it } from 'vitest';
import { canCut, canRegrow, initialModel, isAnimating, isStepping, reduce, showsHud, showsXray, type Event, type Model } from '../src/ui/model';

const run = (events: Event[], from: Model = initialModel()) => events.reduce(reduce, from);
const toGrowing = (): Model => run([{ type: 'ready' }, { type: 'select', presetId: 'parana-amethyst' }, { type: 'start' }, { type: 'loaded' }]);

describe('ui state machine', () => {
  it('walks the whole path: start, load, grow, cut, open, close, new geode', () => {
    let m = initialModel();
    expect(m.phase).toBe('boot');
    m = run([{ type: 'ready' }], m);
    expect(m.phase).toBe('start');
    m = run([{ type: 'select', presetId: 'moroccan-agate' }, { type: 'start' }], m);
    expect(m.phase).toBe('loading');
    m = run([{ type: 'loaded' }], m);
    expect(m.phase).toBe('growing');
    expect(isStepping(m)).toBe(true);
    m = run([{ type: 'finished' }], m);
    expect(m.phase).toBe('grown');
    expect(canCut(m)).toBe(true);
    m = run([{ type: 'crack', kind: 'saw' }], m);
    expect(m.phase).toBe('opening');
    expect(m.cut).toBe('saw');
    expect(isAnimating(m)).toBe(true);
    m = run([{ type: 'opened' }], m);
    expect(m.phase).toBe('opened');
    expect(m.showInfo).toBe(true);
    m = run([{ type: 'close' }, { type: 'closed' }], m);
    expect(m.phase).toBe('grown');
    expect(m.cut).toBeNull();
    m = run([{ type: 'crack', kind: 'crack' }, { type: 'opened' }, { type: 'newGeode' }], m);
    expect(m.phase).toBe('start');
    expect(m.presetId).toBe('moroccan-agate');
  });

  it('cannot start without a preset', () => {
    expect(run([{ type: 'ready' }, { type: 'start' }]).phase).toBe('start');
  });

  it('ignores events that do not fit the phase', () => {
    const start = run([{ type: 'ready' }]);
    for (const e of [{ type: 'finished' }, { type: 'crack', kind: 'saw' }, { type: 'opened' }, { type: 'close' }, { type: 'togglePlay' }, { type: 'newGeode' }] as Event[]) {
      expect(reduce(start, e)).toBe(start);
    }
    const growing = toGrowing();
    expect(reduce(growing, { type: 'crack', kind: 'crack' })).toBe(growing);
    expect(reduce(growing, { type: 'close' })).toBe(growing);
    expect(canCut(growing)).toBe(false);
  });

  it('does not cut or start a new geode while the halves are moving', () => {
    const opening = run([{ type: 'finished' }, { type: 'crack', kind: 'crack' }], toGrowing());
    expect(opening.phase).toBe('opening');
    expect(reduce(opening, { type: 'newGeode' })).toBe(opening);
    expect(reduce(opening, { type: 'crack', kind: 'saw' })).toBe(opening);
    const closing = run([{ type: 'opened' }, { type: 'close' }], opening);
    expect(closing.phase).toBe('closing');
    expect(reduce(closing, { type: 'newGeode' })).toBe(closing);
  });

  it('play, pause and x-ray only act while growing', () => {
    let m = toGrowing();
    expect(showsXray(m)).toBe(true);
    m = run([{ type: 'togglePlay' }], m);
    expect(isStepping(m)).toBe(false);
    m = run([{ type: 'toggleXray' }], m);
    expect(showsXray(m)).toBe(false);
    m = run([{ type: 'finished' }], m);
    expect(reduce(m, { type: 'togglePlay' })).toBe(m);
    expect(reduce(m, { type: 'toggleXray' })).toBe(m);
  });

  it('turns x-ray off when growth is done so the plane preview shows the whole geode', () => {
    const m = run([{ type: 'finished' }], toGrowing());
    expect(m.xray).toBe(false);
    expect(showsXray(m)).toBe(false);
  });

  it('regrow restarts from loading and resumes playing with x-ray on', () => {
    let m = run([{ type: 'togglePlay' }, { type: 'toggleXray' }], toGrowing());
    expect(canRegrow(m)).toBe(true);
    m = run([{ type: 'regrow' }], m);
    expect(m.phase).toBe('loading');
    expect(m.playing).toBe(true);
    expect(m.xray).toBe(true);
    expect(canRegrow(m)).toBe(false);
    expect(run([{ type: 'finished' }, { type: 'regrow' }], toGrowing()).phase).toBe('loading');
  });

  it('opens and closes the workshop, but not on the start screen', () => {
    const start = run([{ type: 'ready' }]);
    expect(reduce(start, { type: 'toggleWorkshop' })).toBe(start);
    let m = run([{ type: 'toggleWorkshop' }], toGrowing());
    expect(m.workshopOpen).toBe(true);
    m = run([{ type: 'closeWorkshop' }], m);
    expect(m.workshopOpen).toBe(false);
    m = run([{ type: 'toggleWorkshop' }, { type: 'finished' }, { type: 'newGeode' }], toGrowing());
    expect(m.workshopOpen).toBe(false);
  });

  it('the info card can be hidden and comes back for the next cut', () => {
    let m = run([{ type: 'finished' }, { type: 'crack', kind: 'crack' }, { type: 'opened' }, { type: 'toggleInfo' }], toGrowing());
    expect(m.showInfo).toBe(false);
    m = run([{ type: 'close' }, { type: 'closed' }, { type: 'crack', kind: 'saw' }, { type: 'opened' }], m);
    expect(m.showInfo).toBe(true);
  });

  it('an error leads to the fatal screen from anywhere and the HUD hides', () => {
    const m = reduce(toGrowing(), { type: 'error', message: 'no gpu' });
    expect(m.phase).toBe('fatal');
    expect(m.message).toBe('no gpu');
    expect(showsHud(m)).toBe(false);
    expect(showsHud(toGrowing())).toBe(true);
    expect(reduce(m, { type: 'recover' }).phase).toBe('start');
    expect(reduce(toGrowing(), { type: 'recover' }).phase).toBe('growing');
  });

  it('keeps the seed between phases and clamps it to a non-negative integer', () => {
    let m = run([{ type: 'ready' }, { type: 'seed', seed: 7.9 }]);
    expect(m.seed).toBe(7);
    m = run([{ type: 'seed', seed: -3 }], m);
    expect(m.seed).toBe(0);
  });
});
