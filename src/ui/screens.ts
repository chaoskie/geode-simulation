// Full-screen views: start, loading and fatal. Plain DOM, styled by style.css.

import { FREE_ID, freePreset, type FreeSpec } from '../sim/presets/free';
import type { Preset } from '../sim/presets/types';
import { clear, h } from './dom';
import { buildFreeEditor } from './freeEditor';
import { cardFor } from './presetInfo';

export const INTRO =
  'Grow a geode from published geochemistry. Pick a locality or set your own conditions, then watch silica settle on the wall of a hidden cavity, layer by layer and crystal by crystal, over a million years squeezed into a few minutes. When it is done, crack it or saw it open and read what grew inside.';

export interface StartScreen {
  el: HTMLElement;
  setSelected(id: string | null): void;
  setSeed(seed: number): void;
  /** Shows a free grow spec in the editor (after a reset; the editor's own edits are already shown). */
  setFree(spec: FreeSpec): void;
}

export interface StartHandlers {
  onSelect(id: string): void;
  onStart(): void;
  onSeed(seed: number): void;
  onShuffle(): void;
  /** The free grow conditions changed (issue 71). */
  onFree(spec: FreeSpec): void;
}

/** The start screen: one card per preset, then the free grow card, whose editor opens below the cards when it is picked. */
export function buildStart(presets: Preset[], seed: number, free: FreeSpec, on: StartHandlers): StartScreen {
  const radios = new Map<string, HTMLInputElement>();
  const editor = buildFreeEditor(free, (s) => on.onFree(s));
  editor.el.hidden = true;
  const cards = [...presets, freePreset(free)].map((p) => {
    const c = cardFor(p);
    const input = h('input', { type: 'radio', name: 'preset', value: p.id, class: 'card-input', on: { change: () => on.onSelect(p.id) } });
    radios.set(p.id, input);
    return h('label', { class: 'card' },
      input,
      h('span', { class: 'card-body' },
        h('span', { class: 'card-swatch', style: `background: linear-gradient(90deg, ${c.swatch[0]} 0 30%, ${c.swatch[1]} 30% 65%, ${c.swatch[2]} 65%)`, 'aria-hidden': 'true' }),
        h('span', { class: 'card-name', text: c.name }),
        c.locality ? h('span', { class: 'card-locality', text: c.locality }) : null,
        h('span', { class: 'card-line', text: c.tagline }),
      ),
    );
  });

  const seedInput = h('input', {
    id: 'seed-input', type: 'number', min: 0, step: 1, value: seed, class: 'num',
    on: { change: (e) => on.onSeed(Number((e.target as HTMLInputElement).value) || 0) },
  });
  const start = h('button', { class: 'btn primary big', type: 'button', text: 'Start growing', on: { click: () => on.onStart() } });
  const el = h('section', { class: 'screen start', 'aria-labelledby': 'start-title' },
    h('div', { class: 'start-inner' },
      h('p', { class: 'eyebrow', text: 'A growth simulation' }),
      h('h1', { id: 'start-title', text: 'Geode' }),
      h('p', { class: 'lede', text: INTRO }),
      h('div', { class: 'cards', role: 'radiogroup', 'aria-label': 'Locality' }, ...cards),
      editor.el,
      h('div', { class: 'start-actions' },
        h('label', { class: 'seed', for: 'seed-input' }, h('span', { text: 'Seed' }), seedInput),
        h('button', { class: 'btn', type: 'button', text: 'Shuffle', title: 'Pick another seed for a different geode', on: { click: () => on.onShuffle() } }),
        start,
      ),
      h('p', { class: 'fine', text: 'The same locality (or the same free conditions) and seed always grow the same geode. Durations are relative: real ones are uncertain by orders of magnitude.' }),
    ),
  );
  return {
    el,
    setSelected(id) { for (const [k, r] of radios) r.checked = k === id; start.disabled = !id; editor.el.hidden = id !== FREE_ID; },
    setSeed(n) { seedInput.value = String(n); },
    setFree(spec) { editor.set(spec); },
  };
}

export interface LoadingScreen { el: HTMLElement; setText(title: string, detail?: string): void }

export function buildLoading(): LoadingScreen {
  const title = h('p', { class: 'loading-title', text: 'Preparing the simulation' });
  const detail = h('p', { class: 'fine', text: 'Compiling the growth kernels. This takes a few seconds.' });
  const el = h('section', { class: 'screen loading', role: 'status', 'aria-live': 'polite' },
    h('div', { class: 'loading-inner' }, h('div', { class: 'spinner', 'aria-hidden': 'true' }), title, detail));
  return { el, setText(t, d) { title.textContent = t; if (d !== undefined) detail.textContent = d; } };
}

export interface FatalScreen { el: HTMLElement; show(message: string, onBack?: () => void): void }

export function buildFatal(): FatalScreen {
  const msg = h('p', { class: 'fatal-msg' });
  const actions = h('div', { class: 'start-actions center' });
  const el = h('section', { class: 'screen fatal', role: 'alert' },
    h('div', { class: 'loading-inner' },
      h('h1', { text: 'Geode' }),
      h('p', { class: 'lede', text: 'This simulation needs WebGPU, and it could not start here.' }),
      msg,
      h('p', { class: 'fine', text: 'Try a recent Chrome, Edge or Safari on a device with a graphics card. There is no fallback: the simulation and the ray marcher both run on the GPU.' }),
      actions),
  );
  return {
    el,
    show(message, onBack) {
      msg.textContent = message;
      clear(actions);
      if (onBack) actions.append(h('button', { class: 'btn primary', type: 'button', text: 'Back to start', on: { click: onBack } }));
    },
  };
}

/** Used by main.ts when WebGPU is missing, before the controller exists. */
export function showFatalScreen(message: string) {
  const root = document.getElementById('ui')!;
  clear(root);
  const f = buildFatal();
  f.show(message);
  root.append(f.el);
  root.classList.add('ui');
}
