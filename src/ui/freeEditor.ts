// The free grow editor on the start screen (issue 71): the geode's cavity and an ordered list of stages, each with its open dials and a
// fluid block. It keeps the spec it shows: every edit makes a new spec (with free.ts) and also goes out through onChange, where the
// controller keeps it. Structural edits (add, remove, move, mineral) rebuild the stage list; a value edit only rewrites the inputs, so
// typing and Tab keep their place.

import { FLUID_INPUTS, type FluidKey } from '../sim/fluid';
import {
  FREE_GEODE_FIELDS, FREE_MINERALS, FREE_STAGE_FIELDS, MAX_FREE_STAGES, type FreeFieldDef, type FreeMineral, type FreeShape, type FreeSpec,
} from '../sim/presets/free';
import { clear, h } from './dom';
import { formatYears } from './format';
import { addStage, canAddStage, canRemoveStage, moveStage, removeStage, setGeode, setShape, setStageField, setStageFluid, setStageMineral } from './free';

export interface FreeEditor {
  el: HTMLElement;
}

const trimNum = (v: number) => String(Number(v.toFixed(3)));

export function buildFreeEditor(initial: FreeSpec, onChange: (spec: FreeSpec) => void): FreeEditor {
  let spec = initial;
  /** Takes a new spec. A structural edit rebuilds the stage list and then moves focus to `focusId`, so a keyboard user keeps their place. */
  const emit = (next: FreeSpec, rebuild: boolean, focusId?: string) => {
    spec = next; onChange(next);
    if (!rebuild) { syncValues(); return; }
    drawStages();
    if (focusId) (el.querySelector<HTMLElement>(`#${focusId}:not(:disabled)`) ?? el.querySelector<HTMLElement>(`#${focusId.replace(/-[a-z]+$/, '-mineral')}`) ?? addBtn).focus();
  };

  /** Inputs by a stable id, so a value edit elsewhere can be shown without rebuilding. */
  const inputs = new Map<string, { el: HTMLInputElement; read: (s: FreeSpec) => number }>();

  function numField(id: string, label: string, unit: string, min: number, max: number, step: number | 'any', title: string,
    read: (s: FreeSpec) => number, write: (s: FreeSpec, v: number) => FreeSpec): HTMLElement {
    // the range and its reason: a tooltip for the pointer, a description for screen readers
    const el = h('input', { id, type: 'number', class: 'num', min, max, step, value: trimNum(read(spec)), title, 'aria-describedby': `${id}-why` });
    el.addEventListener('change', () => {
      const v = Number(el.value);
      if (Number.isFinite(v) && el.value !== '') emit(write(spec, v), false);
      el.value = trimNum(read(spec)); // the snapped value, also in the focused field (Enter keeps the focus here)
    });
    inputs.set(id, { el, read });
    // the description sits outside the label, so it is not read as part of the field's name
    return h('div', {},
      h('label', { class: 'free-field', for: id, title }, h('span', { class: 'free-label', text: label }), el, h('span', { class: 'unit', text: unit })),
      h('span', { id: `${id}-why`, class: 'sr-only', text: title }));
  }

  const fieldOf = <K extends string>(d: FreeFieldDef<K>, id: string, read: (s: FreeSpec) => number, write: (s: FreeSpec, v: number) => FreeSpec) =>
    numField(id, d.label, d.unit, d.min, d.max, d.step, `Range ${d.min} to ${d.max} ${d.unit}. ${d.source}`, read, write);

  function syncValues() {
    for (const { el, read } of inputs.values()) if (document.activeElement !== el) el.value = trimNum(read(spec));
    total.textContent = `${spec.stages.length} of ${MAX_FREE_STAGES} stages, ${formatYears(spec.stages.reduce((a, s) => a + s.durationKyr * 1000, 0))} in all.`;
  }

  // ----- the cavity -----
  const shapeSel = h('select', { id: 'free-shape', class: 'num' },
    h('option', { value: 'round', text: 'Round' }), h('option', { value: 'lens', text: 'Lens (flattened)' }));
  shapeSel.value = spec.shape;
  shapeSel.addEventListener('change', () => emit(setShape(spec, shapeSel.value as FreeShape), false));
  const geode = h('fieldset', { class: 'free-geode' },
    h('legend', { text: 'Cavity' }),
    h('label', { class: 'free-field', for: 'free-shape' }, h('span', { class: 'free-label', text: 'Shape' }), shapeSel),
    ...FREE_GEODE_FIELDS.map((d) => fieldOf(d, `free-${d.key}`, (s) => s[d.key], (s, v) => setGeode(s, d.key, v))),
  );

  // ----- the stages -----
  const list = h('ol', { class: 'free-stages' });
  const addBtn = h('button', { class: 'btn', type: 'button', text: 'Add a stage', on: { click: () => emit(addStage(spec), true, `free-s${spec.stages.length}-mineral`) } });
  const total = h('span', { class: 'fine' });

  function drawStages() {
    for (const k of [...inputs.keys()]) if (k.startsWith('free-s')) inputs.delete(k);
    clear(list);
    spec.stages.forEach((st, i) => {
      const n = i + 1;
      const mineral = h('select', { id: `free-s${i}-mineral`, class: 'num', 'aria-label': `Stage ${n} grows` },
        ...FREE_MINERALS.map((m) => h('option', { value: m.id, text: m.label })));
      mineral.value = st.mineral;
      mineral.addEventListener('change', () => emit(setStageMineral(spec, i, mineral.value as FreeMineral), true, mineral.id));
      // focus after a rebuild: the same button on the stage that moved, or the mineral of the stage that took a removed one's place
      const btn = (key: string, text: string, label: string, enabled: boolean, f: () => FreeSpec, focusId: () => string) =>
        h('button', { id: `free-s${i}-${key}`, class: 'link', type: 'button', text, 'aria-label': label, disabled: !enabled, on: { click: () => emit(f(), true, focusId()) } });
      const fields = FREE_STAGE_FIELDS.filter((d) => d.key !== 'calciteDrive' || st.mineral === 'calcite')
        .map((d) => fieldOf(d, `free-s${i}-${d.key}`, (s) => s.stages[i]?.[d.key] ?? d.min, (s, v) => setStageField(s, i, d.key, v)));
      const fluid = FLUID_INPUTS.map((d) => numField(`free-s${i}-fluid-${d.key}`, d.label, d.unit, d.min, d.max, d.key === 'pH' ? 0.1 : 'any',
        `Range ${d.min} to ${d.max} ${d.unit}. ${d.source}`, (s) => s.stages[i]?.fluid[d.key as FluidKey] ?? d.default, (s, v) => setStageFluid(s, i, d.key, v)));
      // each stage is a named group, so a screen reader hears "Stage 2" before its "Duration"
      list.append(h('li', { class: 'free-stage', role: 'group', 'aria-labelledby': `free-s${i}-n` },
        h('div', { class: 'free-stage-head' },
          h('span', { id: `free-s${i}-n`, class: 'free-stage-n', text: `Stage ${n}` }), mineral,
          h('span', { class: 'free-stage-btns' },
            btn('earlier', 'Earlier', `Move stage ${n} earlier`, i > 0, () => moveStage(spec, i, -1), () => `free-s${i - 1}-earlier`),
            btn('later', 'Later', `Move stage ${n} later`, i < spec.stages.length - 1, () => moveStage(spec, i, 1), () => `free-s${i + 1}-later`),
            btn('remove', 'Remove', `Remove stage ${n}`, canRemoveStage(spec), () => removeStage(spec, i), () => `free-s${Math.min(i, spec.stages.length - 2)}-mineral`))),
        h('div', { class: 'free-grid' }, ...fields),
        h('details', { class: 'free-fluid' }, h('summary', { text: 'Fluid: pH and salts' }), h('div', { class: 'free-grid' }, ...fluid)),
      ));
    });
    addBtn.disabled = !canAddStage(spec);
    syncValues();
  }

  const el = h('section', { class: 'free', 'aria-label': 'Free grow conditions' },
    h('p', { class: 'fine', text: 'Set the cavity and the stages, in the order they grow. Each value stays inside a range the model has a source for; hover a field to read it. Nothing here is matched to a real locality.' }),
    geode,
    h('div', { class: 'free-list' }, list),
    h('div', { class: 'start-actions' }, addBtn, total),
  );
  drawStages();

  return { el };
}
