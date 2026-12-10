// The workshop drawer: every parameter of the schema, grouped by category, with unit, range, default, a reset and the
// source key as a small citation. It edits the same Tweaks object as the dials; the controller keeps both in sync.

import { snapParam, type ParamDef, type ParamKey } from '../sim/params';
import type { Preset } from '../sim/presets/types';
import { h } from './dom';
import { formatValue, plural } from './format';
import {
  MAX_BURIAL_M, MIN_CAVITY_SCALE, applyKind, baselineValue, fromSlider, groupedParams, hasPulses, maxCavityScale, paramNote, pulseCount, toSlider, valueOf, type Tweaks,
} from './tweaks';

export interface WorkshopHandlers {
  onParam(key: ParamKey, value: number): void;
  onReset(key: ParamKey): void;
  onPulses(factor: number): void;
  onCavity(scale: number): void;
  onBurial(metres: number): void;
  onResetAll(): void;
  onSeed(seed: number): void;
  onRegrow(): void;
  onClose(): void;
}

export interface Workshop {
  el: HTMLElement;
  /** Re-reads every control from the tweaks and marks the changes that need a regrow. */
  update(preset: Preset, tweaks: Tweaks, pending: string[], seed: number, canRegrow: boolean): void;
  focusFirst(): void;
}

const isLog = (d: ParamDef) => d.min > 0 && d.max / d.min >= 50;

interface Row {
  def: ParamDef;
  range: HTMLInputElement;
  num: HTMLInputElement;
  badge: HTMLElement;
  def_: HTMLElement;
  reset: HTMLButtonElement;
  note: HTMLElement;
  root: HTMLElement;
}

export function buildWorkshop(on: WorkshopHandlers): Workshop {
  const rows: Row[] = [];
  const groups = groupedParams();

  const mkNumber = (min: number, max: number, step: number | string) => h('input', { type: 'number', class: 'num', min, max, step });

  const paramRow = (def: ParamDef): HTMLElement => {
    const log = isLog(def);
    const range = h('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': def.label });
    const num = mkNumber(def.min, def.max, def.multipleOf ?? (def.integer ? 1 : 'any'));
    const badge = h('span', { class: 'badge regrow', text: applyKind(def.key) === 'regrow' ? 'regrow' : '', hidden: true });
    const reset = h('button', { class: 'link', type: 'button', text: 'reset', title: `Back to the default for this locality`, on: { click: () => on.onReset(def.key as ParamKey) } });
    const defaultEl = h('span', { class: 'meta-default' });
    const noteEl = h('p', { class: 'param-note', hidden: true });
    const note = applyKind(def.key) === 'live' ? 'applies at once' : applyKind(def.key) === 'inert' ? 'not drawn yet' : null;
    const root = h('div', { class: 'param', 'data-key': def.key },
      h('div', { class: 'param-head' },
        h('span', { class: 'param-name', text: def.label }),
        def.uncertain ? h('span', { class: 'badge uncertain', title: 'The research marks this value as uncertain, so it may be tuned inside its range', text: 'uncertain' }) : null,
        note ? h('span', { class: 'badge note', text: note }) : null,
        badge,
      ),
      h('div', { class: 'param-ctl' }, range, num, h('span', { class: 'unit', text: def.unit })),
      noteEl,
      h('div', { class: 'param-meta' },
        h('span', { text: `range ${formatValue(def.min, def.min, def.max)} to ${formatValue(def.max, def.min, def.max)}` }),
        defaultEl, reset,
        h('cite', { class: 'src', title: 'Source key, see docs/research', text: def.source }),
      ),
    );
    range.addEventListener('input', () => {
      let v = fromSlider(Number(range.value) / 1000, def, log);
      v = def.integer || def.multipleOf ? snapParam(def, v) : Number(v.toPrecision(3));
      on.onParam(def.key as ParamKey, v);
    });
    num.addEventListener('change', () => { const v = Number(num.value); if (Number.isFinite(v)) on.onParam(def.key as ParamKey, v); else num.value = ''; });
    rows.push({ def, range, num, badge, def_: defaultEl, reset, note: noteEl, root });
    return root;
  };

  // Preset shape: pulses and cavity are edits of the preset, not schema parameters.
  const pulseRange = h('input', { type: 'range', min: 0, max: 12, step: 1, 'aria-label': 'Fluid pulses' });
  const pulseText = h('span', { class: 'param-value' });
  const pulseBadge = h('span', { class: 'badge regrow', text: 'regrow', hidden: true });
  const cavRange = h('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': 'Cavity size' });
  const cavText = h('span', { class: 'param-value' });
  const cavBadge = h('span', { class: 'badge regrow', text: 'regrow', hidden: true });
  const burRange = h('input', { type: 'range', min: 0, max: MAX_BURIAL_M / 50, step: 1, 'aria-label': 'Burial depth' });
  const burText = h('span', { class: 'param-value' });
  const burBadge = h('span', { class: 'badge regrow', text: 'regrow', hidden: true });
  burRange.addEventListener('input', () => on.onBurial(Number(burRange.value) * 50));
  let current: Preset | null = null;
  pulseRange.addEventListener('input', () => on.onPulses(Number(pulseRange.value) / 4));
  cavRange.addEventListener('input', () => {
    if (!current) return;
    const max = maxCavityScale(current);
    on.onCavity(Number((MIN_CAVITY_SCALE + (Number(cavRange.value) / 1000) * (max - MIN_CAVITY_SCALE)).toFixed(2)));
  });
  const shape = h('section', { class: 'group' },
    h('h3', { text: 'This locality' }),
    h('p', { class: 'blurb', text: 'Three edits of the preset itself, not schema parameters.' }),
    h('div', { class: 'param' },
      h('div', { class: 'param-head' }, h('span', { class: 'param-name', text: 'Fluid pulses' }), pulseBadge),
      h('div', { class: 'param-ctl' }, pulseRange, pulseText),
      h('div', { class: 'param-meta' }, h('span', { text: 'multiplier on the supply pulses of each pulsed stage' }), h('cite', { class: 'src', text: 'preset stage pulse (sim choice)' }))),
    h('div', { class: 'param' },
      h('div', { class: 'param-head' }, h('span', { class: 'param-name', text: 'Cavity size' }), cavBadge),
      h('div', { class: 'param-ctl' }, cavRange, cavText),
      h('div', { class: 'param-meta' }, h('span', { text: 'multiplier on the cavity radii' }), h('cite', { class: 'src', text: 'preset cavity (Gilg2003 for size range)' }))),
    h('div', { class: 'param' },
      h('div', { class: 'param-head' }, h('span', { class: 'param-name', text: 'Burial depth' }), burBadge),
      h('div', { class: 'param-ctl' }, burRange, burText),
      h('p', { class: 'param-note', text: 'Gives a depth to every stage that has none. A stage with its own temperature keeps it: depth then sets the pressure only. The depth scale and pressure ratio below work on top of it.' }),
      h('div', { class: 'param-meta' }, h('span', { text: 'metres, 0 leaves the stages as they are' }), h('cite', { class: 'src', text: 'sim choice, see docs/sim-model.md' }))),
  );

  const seedInput = h('input', { id: 'ws-seed', type: 'number', min: 0, step: 1, class: 'num', on: { change: (e) => on.onSeed(Number((e.target as HTMLInputElement).value) || 0) } });
  const sections = groups.map((g) => h('section', { class: 'group' },
    h('h3', { text: g.category.title }),
    h('p', { class: 'blurb', text: g.category.blurb }),
    ...g.params.map(paramRow)));

  const summary = h('span', { class: 'pending-text', text: '' });
  const regrowBtn = h('button', { class: 'btn primary', type: 'button', text: 'Regrow', on: { click: () => on.onRegrow() } });
  const closeBtn = h('button', { class: 'btn icon', type: 'button', 'aria-label': 'Close the workshop', title: 'Close (Esc)', text: 'Close', on: { click: () => on.onClose() } });
  const resetAll = h('button', { class: 'btn', type: 'button', text: 'Reset all', on: { click: () => on.onResetAll() } });

  const el = h('aside', { class: 'workshop', id: 'workshop', role: 'dialog', 'aria-label': 'Workshop', 'aria-modal': 'false' },
    h('header', { class: 'workshop-head' },
      h('div', {}, h('h2', { text: 'Workshop' }), h('p', { class: 'blurb', text: 'Every parameter of the model. Changes apply when you regrow.' })),
      closeBtn),
    h('div', { class: 'workshop-body' },
      h('section', { class: 'group' },
        h('label', { class: 'seed', for: 'ws-seed' }, h('span', { text: 'Seed' }), seedInput),
        h('div', { class: 'row-actions' }, resetAll)),
      shape, ...sections),
    h('footer', { class: 'workshop-foot' }, summary, regrowBtn),
  );

  return {
    el,
    focusFirst() { closeBtn.focus(); },
    update(preset, t, pending, seed, canRegrow) {
      current = preset;
      const has = (k: string) => pending.includes(k);
      for (const r of rows) {
        const v = valueOf(preset, t, r.def.key as ParamKey);
        const base = baselineValue(preset, r.def.key as ParamKey);
        if (document.activeElement !== r.range) r.range.value = String(Math.round(toSlider(v, r.def, isLog(r.def)) * 1000));
        if (document.activeElement !== r.num) r.num.value = formatValue(v, r.def.min, r.def.max).replace(/,/g, '');
        r.def_.textContent = `default ${formatValue(base, r.def.min, r.def.max)}`;
        r.reset.hidden = Math.abs(v - base) < 1e-12;
        r.root.classList.toggle('changed', Math.abs(v - base) >= 1e-12);
        r.badge.hidden = !has(r.def.key);
        const note = paramNote(r.def.key, preset, t);
        r.note.textContent = note ?? '';
        r.note.hidden = !note;
        r.root.classList.toggle('inert', !!note);
      }
      const pc = hasPulses(preset);
      pulseRange.disabled = !pc;
      pulseRange.value = String(Math.round(t.pulseFactor * 4));
      pulseText.textContent = pc ? `x${t.pulseFactor} (about ${plural(pulseCount(preset, t.pulseFactor), 'pulse')})` : 'this locality has no pulses';
      pulseBadge.hidden = !has('pulses');
      const maxC = maxCavityScale(preset);
      cavRange.value = String(Math.round(((t.cavityScale - MIN_CAVITY_SCALE) / (maxC - MIN_CAVITY_SCALE)) * 1000));
      cavText.textContent = `x${Number(t.cavityScale.toFixed(2))}`;
      cavBadge.hidden = !has('cavity');
      burRange.value = String(Math.round(t.burialM / 50));
      burText.textContent = t.burialM <= 0 ? 'none' : t.burialM >= 1000 ? `${Number((t.burialM / 1000).toFixed(2))} km` : `${Math.round(t.burialM)} m`;
      burBadge.hidden = !has('burial');
      if (document.activeElement !== seedInput) seedInput.value = String(seed);
      const n = pending.length;
      summary.textContent = n === 0 ? 'Nothing to regrow' : `${plural(n, 'change')} to regrow`;
      regrowBtn.disabled = n === 0 || !canRegrow;
      regrowBtn.textContent = n === 0 ? 'Regrow' : `Regrow with ${plural(n, 'change')}`;
    },
  };
}
