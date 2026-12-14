// The heads-up display over the canvas: top bar, dials, controls dock with the timeline, cut panel and info card.
// It owns no state: the controller pushes the model and numbers in through `sync`, and user input goes out through
// the handlers.

import { paramDef } from '../sim/params';
import type { Preset } from '../sim/presets/types';
import type { Description, Zone } from './describe';
import { zoneHighlight } from './highlight';
import { h, clear } from './dom';
import { formatRate, formatValue, formatYears, formatYearsShort, plural, trim } from './format';
import type { CutKind, DragMode, Model, StopAfter } from './model';
import { canCut, canRegrow, canResume, showsXray } from './model';
import { DIALS, dialBaseline, dialRange, dialUse, dialValue, fromSlider, hasPulses, pulseCount, readoutText, toSlider, type DialDef, type StageReadout, type Tweaks } from './tweaks';

export interface HudHandlers {
  /** Pause: halts the growing geode where it is, ready to cut. */
  onPlay(): void;
  onResume(): void;
  onStopAfter(stopAfter: StopAfter): void;
  onSpeed(yearsPerSecond: number): void;
  onXray(): void;
  onFinish(): void;
  onWorkshop(): void;
  onDial(id: string, value: number): void;
  onRegrow(): void;
  onPlane(fraction: number): void;
  onFacePlane(): void;
  onDragMode(mode: DragMode): void;
  onCut(kind: CutKind): void;
  onClose(): void;
  onNewGeode(): void;
  onToggleInfo(): void;
  /** The zone of the info card to highlight on the geode (hovered with a mouse, or picked), null for none. */
  onHighlightZone(id: Zone['id'] | null): void;
}

export interface HudView {
  model: Model;
  preset: Preset;
  tweaks: Tweaks;
  pending: string[];
  yearsPerSecond: number;
  /** Years per second the GPU actually delivers when it cannot keep up with the asked speed, else null. */
  limitedTo: number | null;
  finishing: boolean;
  planeFraction: number;
  planeOffsetCm: number;
  /** An enhydro (water trapped under a sealed wall) can be tilted to move its bubble. */
  canTilt: boolean;
  /** What a drag does now (the model's choice, with tilt only for an enhydro). */
  dragMode: DragMode;
}

const svg = (path: string, extra = '') =>
  `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="currentColor" ${extra}>${path}</svg>`;
const ICONS = {
  play: svg('<path d="M8 5.5v13l11-6.5z"/>'),
  pause: svg('<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>'),
  xray: svg('<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2v14a7 7 0 0 1 0-14z"/>'),
  end: svg('<path d="M5 5.5v13l8-6.5zM13 5.5v13l8-6.5z"/>'),
  work: svg('<path d="M4 7h10.1a3 3 0 0 1 5.8 0H20v2h-.1a3 3 0 0 1-5.8 0H4zm0 8h2.1a3 3 0 0 1 5.8 0H20v2h-8.1a3 3 0 0 1-5.8 0H4z"/>'),
};
const icon = (html: string) => { const s = h('span', { class: 'ico' }); s.innerHTML = html; return s; };

const STAGE_COLOURS: Record<string, string> = { celadonite: '#6d8a64', chalcedony: '#b4a79a', opal: '#d9a0a0', quartz: '#9a78d0', calcite: '#e5dcc4' };

export interface Hud {
  el: HTMLElement;
  planeCanvas: HTMLCanvasElement;
  dragSurface: HTMLElement;
  sync(v: HudView): void;
  setTimeline(preset: Preset, readouts: StageReadout[]): void;
  setProgress(time: number, total: number, stage: number): void;
  /** `pickable` says which zones point at a part of the geode (default: those with a zoneHighlight of their own). */
  setInfo(d: Description | null, pickable?: (id: Zone['id']) => boolean): void;
  setNotice(text: string): void;
}

export function buildHud(on: HudHandlers): Hud {
  // ----- top bar -----
  const presetName = h('span', { class: 'pill', text: '' });
  const workshopBtn = h('button', { class: 'btn', type: 'button', 'aria-controls': 'workshop', 'aria-expanded': 'false', on: { click: () => on.onWorkshop() } }, icon(ICONS.work), h('span', { text: 'Workshop' }));
  const topbar = h('header', { class: 'topbar' }, h('div', { class: 'brand' }, h('span', { class: 'brand-name', text: 'Geode' }), presetName), workshopBtn);

  // ----- dials -----
  const dialEls = new Map<string, { range: HTMLInputElement; value: HTMLElement; badge: HTMLElement; row: HTMLElement; def: DialDef }>();
  const dialRows = DIALS.map((def) => {
    const range = h('input', { type: 'range', min: 0, max: 1000, step: 1, id: `dial-${def.id}`, 'aria-describedby': `dial-hint-${def.id} dial-use-${def.id}` });
    const value = h('output', { class: 'dial-value', for: `dial-${def.id}` });
    const badge = h('span', { class: 'badge regrow', text: 'regrow', hidden: true });
    const row = h('div', { class: 'dial' },
      h('div', { class: 'dial-head' }, h('label', { for: `dial-${def.id}`, text: def.label }), badge, value),
      range,
      h('p', { class: 'dial-hint', id: `dial-hint-${def.id}`, text: def.hint }),
      h('p', { class: 'dial-hint dial-use', id: `dial-use-${def.id}`, text: '' }));
    dialEls.set(def.id, { range, value, badge, row, def });
    return row;
  });
  const regrowBtn = h('button', { class: 'btn primary wide', type: 'button', text: 'Regrow', on: { click: () => on.onRegrow() } });
  const dialsNote = h('p', { class: 'dial-note', text: 'Changes apply when you regrow: the geode grows again from the start. Heat treatment shows at once.' });
  const dialsBody = h('div', { class: 'dials-body' }, ...dialRows, dialsNote, regrowBtn);
  const dials = h('details', { class: 'dials panel', open: true },
    h('summary', {}, h('span', { text: 'Dials' }), h('span', { class: 'sum-hint', text: 'for this locality' })),
    dialsBody);
  // closed by default on narrow screens
  if (window.matchMedia('(max-width: 760px)').matches) dials.removeAttribute('open');
  for (const def of DIALS) {
    const e = dialEls.get(def.id)!;
    e.range.addEventListener('input', () => {
      const r = currentRange(def);
      let v = fromSlider(Number(e.range.value) / 1000, r, def.log);
      v = Math.round(v / def.step) * def.step;
      on.onDial(def.id, Number(v.toFixed(4)));
    });
  }
  let presetNow: Preset | null = null;
  const currentRange = (def: DialDef) => dialRange(def, presetNow!);

  // ----- growing controls -----
  const playBtn = h('button', { class: 'btn primary', type: 'button', on: { click: () => on.onPlay() } });
  const speedRange = h('input', { type: 'range', min: 0, max: 1000, step: 1, id: 'speed', 'aria-describedby': 'speed-text' });
  const speedText = h('output', { class: 'speed-text', id: 'speed-text', for: 'speed' });
  const sp = paramDef('yearsPerSecond');
  speedRange.addEventListener('input', () => on.onSpeed(Number(fromSlider(Number(speedRange.value) / 1000, sp, true).toPrecision(2))));
  const xrayBtn = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', title: 'Show a cut-away of the growing geode', on: { click: () => on.onXray() } }, icon(ICONS.xray), h('span', { text: 'X-ray' }));
  const finishBtn = h('button', { class: 'btn', type: 'button', title: 'Run the rest of the timeline as fast as the GPU allows', on: { click: () => on.onFinish() } }, icon(ICONS.end), h('span', { class: 'finish-text', text: 'Grow to the end' }));
  const growRow = h('div', { class: 'dock-row grow-row' },
    playBtn,
    h('div', { class: 'speed' }, h('label', { for: 'speed', text: 'Speed' }), speedRange, speedText),
    xrayBtn, finishBtn);

  // ----- cut panel (fully grown) -----
  const planeRange = h('input', { type: 'range', min: -100, max: 100, step: 1, id: 'plane-pos', 'aria-describedby': 'plane-text' });
  const planeText = h('output', { class: 'plane-text', id: 'plane-text', for: 'plane-pos' });
  planeRange.addEventListener('input', () => on.onPlane(Number(planeRange.value) / 100));
  const dragPlane = h('button', { class: 'seg-btn', type: 'button', text: 'Turns the plane', 'aria-pressed': 'true', on: { click: () => on.onDragMode('plane') } });
  const dragCamera = h('button', { class: 'seg-btn', type: 'button', text: 'Moves the camera', 'aria-pressed': 'false', on: { click: () => on.onDragMode('camera') } });
  const dragTilt = h('button', { class: 'seg-btn', type: 'button', text: 'Tilts the geode', title: 'Tilt it to watch the bubble in the water move (shown as a cut-away)', 'aria-pressed': 'false', hidden: true, on: { click: () => on.onDragMode('tilt') } });
  const faceBtn = h('button', { class: 'link', type: 'button', text: 'Face the camera', on: { click: () => on.onFacePlane() } });
  const crackBtn = h('button', { class: 'btn primary', type: 'button', text: 'Crack it open', title: 'A rough, natural break', on: { click: () => on.onCut('crack') } });
  const sawBtn = h('button', { class: 'btn primary', type: 'button', text: 'Saw and polish', title: 'A flat, glossy cut', on: { click: () => on.onCut('saw') } });
  const cutState = h('strong', { text: 'Fully grown.' });
  const cutIntro = h('div', { class: 'cut-intro' }, cutState, h('span', { text: ' Choose where to cut. The faint outline is the plane.' }));
  const resumeBtn = h('button', { class: 'btn small', type: 'button', hidden: true, title: 'Let the geode grow on from here', on: { click: () => on.onResume() } }, icon(ICONS.play), h('span', { text: 'Resume' }));
  const cutRow = h('div', { class: 'cut-row' },
    h('div', { class: 'cut-top' },
      cutIntro,
      h('div', { class: 'cut-links' }, resumeBtn, faceBtn)),
    h('div', { class: 'cut-main' },
      h('div', { class: 'speed' }, h('label', { for: 'plane-pos', text: 'Plane position' }), planeRange, planeText),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Dragging on the geode' }, h('span', { class: 'seg-label', text: 'Drag' }), dragPlane, dragCamera, dragTilt),
      h('div', { class: 'cut-buttons' }, crackBtn, sawBtn)));

  // ----- opened controls -----
  const closeBtn = h('button', { class: 'btn', type: 'button', text: 'Close it again', on: { click: () => on.onClose() } });
  const newBtn = h('button', { class: 'btn primary', type: 'button', text: 'New geode', on: { click: () => on.onNewGeode() } });
  const infoBtn = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', text: 'What you see', on: { click: () => on.onToggleInfo() } });
  const openedRow = h('div', { class: 'dock-row opened-row' }, closeBtn, infoBtn, newBtn);

  const notice = h('p', { class: 'notice', role: 'status', 'aria-live': 'polite', hidden: true });

  // ----- timeline -----
  const segs = h('div', { class: 'tl-segs' });
  const fill = h('div', { class: 'tl-fill' });
  const head = h('div', { class: 'tl-head' });
  const track = h('div', { class: 'tl-track', role: 'progressbar', 'aria-label': 'Simulated age', 'aria-valuemin': 0, 'aria-valuemax': 100 }, segs, fill, head);
  const ageText = h('span', { class: 'tl-age', text: '' });
  const stageText = h('span', { class: 'tl-stage', text: '' });
  const totalText = h('span', { class: 'tl-total', text: '' });
  const ptText = h('p', { class: 'tl-pt', 'aria-live': 'polite', text: '' });
  // where growth stops by itself: the end, every stage end, or the end of one stage (issue 72)
  const stopSelect = h('select', { id: 'stop-after', class: 'stop-select' }) as HTMLSelectElement;
  stopSelect.addEventListener('change', () => {
    const v = stopSelect.value;
    on.onStopAfter(v === 'end' ? null : v === 'each' ? 'each' : Number(v));
  });
  const stopRow = h('div', { class: 'stop-row' }, h('label', { for: 'stop-after', text: 'Stop' }), stopSelect);
  const timeline = h('div', { class: 'timeline' }, track, h('div', { class: 'tl-labels' }, ageText, stageText, totalText), ptText, stopRow);
  let stageEls: HTMLElement[] = [];
  let readoutsNow: StageReadout[] = [];
  let currentStage = 0;
  let pinned: number | null = null;
  const showReadout = () => {
    const i = pinned ?? currentStage;
    const r = readoutsNow[i];
    ptText.textContent = r ? `${r.name}: ${readoutText(r)}` : '';
    stageEls.forEach((e, k) => e.classList.toggle('picked', pinned !== null && k === pinned));
  };
  let stageNames: string[] = [];
  let totalNow = 0;

  const dock = h('div', { class: 'dock panel' }, notice, growRow, cutRow, openedRow, timeline);

  // ----- info card -----
  const infoBody = h('div', { class: 'info-body' });
  // highlight (issue 73): a mouse hover previews a zone, a click (or tap, or Enter on its button) picks it, a second click lets go.
  // Touch and pen have no hover, so for them only the pick counts.
  let zoneEls: HTMLElement[] = [];
  let pickedZone: Zone['id'] | null = null;
  let hoverZone: Zone['id'] | null = null;
  let shownZone: Zone['id'] | null = null;
  const showZone = () => {
    const z = hoverZone ?? pickedZone;
    for (const e of zoneEls) {
      e.classList.toggle('picked', e.dataset.zone === pickedZone);
      e.classList.toggle('lit', e.dataset.zone === z);
      e.querySelector('.zone-pick')?.setAttribute('aria-pressed', String(e.dataset.zone === pickedZone));
    }
    if (z !== shownZone) { shownZone = z; on.onHighlightZone(z); }
  };
  const infoHide = h('button', { class: 'btn small', type: 'button', text: 'Hide', on: { click: () => on.onToggleInfo() } });
  const info = h('aside', { class: 'info panel', 'aria-label': 'What you see' }, h('div', { class: 'info-top' }, h('h2', { text: 'What you see' }), infoHide), infoBody);

  const planeCanvas = h('canvas', { class: 'plane-canvas', 'aria-hidden': 'true' });
  const dragSurface = h('div', { class: 'drag-surface', 'aria-hidden': 'true' });
  const el = h('div', { class: 'hud' }, planeCanvas, dragSurface, topbar, dials, h('div', { class: 'stack' }, info, dock));

  return {
    el, planeCanvas, dragSurface,
    setTimeline(preset, readouts) {
      presetNow = preset;
      readoutsNow = readouts;
      pinned = null;
      clear(segs);
      const total = preset.stages.reduce((a, s) => a + s.durationYears, 0);
      totalNow = total;
      stageNames = preset.stages.map((s) => s.name);
      stageEls = preset.stages.map((s, i) => {
        const seg = h('div', { class: 'tl-seg', tabindex: 0, style: `flex: ${s.durationYears} 1 0; --c: ${STAGE_COLOURS[s.phases[0]] ?? '#888'}`,
          title: `${s.name}: ${formatYears(s.durationYears)}, ${readoutText(readouts[i])}`, 'aria-label': `${s.name}: ${formatYears(s.durationYears)}, ${readoutText(readouts[i])}` },
          h('span', { class: 'tl-name', text: s.name }));
        seg.dataset.index = String(i);
        // hover or focus shows the stage's temperature and pressure; a click pins it, a second click lets go
        seg.addEventListener('click', () => { pinned = pinned === i ? null : i; showReadout(); });
        seg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pinned = pinned === i ? null : i; showReadout(); } });
        seg.addEventListener('pointerenter', () => { pinned === null && (ptText.textContent = `${s.name}: ${readoutText(readouts[i])}`); });
        seg.addEventListener('pointerleave', showReadout);
        return seg;
      });
      segs.append(...stageEls);
      stopSelect.replaceChildren(
        h('option', { value: 'end', text: 'at the end' }),
        h('option', { value: 'each', text: 'after every stage' }),
        ...preset.stages.slice(0, -1).map((s, i) => h('option', { value: String(i), text: `after ${s.name}` })));
      showReadout();
      totalText.textContent = `of ${formatYears(total)}`;
    },
    setProgress(time, total, stage) {
      const f = total > 0 ? Math.min(1, time / total) : 0;
      fill.style.width = `${f * 100}%`;
      head.style.left = `${f * 100}%`;
      track.setAttribute('aria-valuenow', String(Math.round(f * 100)));
      track.setAttribute('aria-valuetext', `${formatYears(time)} of ${formatYears(total)}`);
      ageText.textContent = `Age ${formatYears(time)}`;
      stageText.textContent = stageNames[stage] ?? '';
      stageEls.forEach((e, i) => e.classList.toggle('current', i === stage));
      if (stage !== currentStage) { currentStage = stage; showReadout(); }
      if (total !== totalNow) totalText.textContent = `of ${formatYears(total)}`;
    },
    setInfo(d, pickableOf = (id) => zoneHighlight(id) !== null) {
      clear(infoBody);
      zoneEls = [];
      pickedZone = null; hoverZone = null;
      showZone();
      if (!d) return;
      zoneEls = d.zones.map((z) => {
        const pickable = pickableOf(z.id);
        const title = pickable
          ? h('button', { class: 'zone-pick', type: 'button', 'aria-pressed': 'false', title: 'Show it on the geode', text: z.title })
          : z.title;
        const li = h('li', { class: `zone zone-${z.id}${pickable ? ' pickable' : ''}` },
          h('span', { class: 'zone-swatch', style: `background:${z.swatch}`, 'aria-hidden': 'true' }),
          h('div', {}, h('h3', {}, title), h('p', { text: z.text })));
        li.dataset.zone = z.id;
        if (pickable) {
          li.addEventListener('click', () => { pickedZone = pickedZone === z.id ? null : z.id; showZone(); });
          li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hoverZone = z.id; showZone(); } });
          li.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && hoverZone === z.id) { hoverZone = null; showZone(); } });
        }
        return li;
      });
      infoBody.append(
        h('p', { class: 'info-heading', text: d.heading }),
        h('p', { class: 'info-intro', text: d.intro }),
        h('p', { class: 'info-hint', text: 'Point at an entry, or tap it, to see that part on the geode.' }),
        h('ol', { class: 'zones' }, ...zoneEls));
    },
    setNotice(text) { notice.textContent = text; notice.hidden = !text; },
    sync(v) {
      const m = v.model;
      const phase = m.phase;
      const growing = phase === 'growing';
      const grown = canCut(m);
      const opened = phase === 'opened' || phase === 'opening' || phase === 'closing';
      presetName.textContent = v.preset.label;
      workshopBtn.setAttribute('aria-expanded', String(m.workshopOpen));
      growRow.hidden = !growing;
      cutRow.hidden = !grown;
      // halted before the end: the cut panel says where, and offers to grow on
      const halt = m.halt;
      const haltStage = halt ? v.preset.stages[halt.stage]?.name ?? '' : '';
      cutState.textContent = !halt ? 'Fully grown.' : halt.stageEnd ? `Paused after ${haltStage}.` : `Paused in ${haltStage}, at ${formatYears(halt.time)}.`;
      resumeBtn.hidden = !canResume(m);
      stopRow.hidden = !(growing || canResume(m));
      const stopValue = m.stopAfter === null ? 'end' : String(m.stopAfter);
      if (stopSelect.value !== stopValue && stopSelect.querySelector(`option[value="${stopValue}"]`)) stopSelect.value = stopValue;
      openedRow.hidden = !opened;
      dock.hidden = false;
      for (const b of [closeBtn, newBtn, infoBtn]) b.disabled = phase === 'opening' || phase === 'closing';
      infoBtn.setAttribute('aria-pressed', String(m.showInfo));
      info.hidden = !(phase === 'opened' && m.showInfo);
      // a hidden card gets no pointerleave, so a hover would come back lit when the card shows again: drop it (the pick stays)
      if (info.hidden && hoverZone !== null) { hoverZone = null; queueMicrotask(showZone); }
      dials.hidden = opened;
      // play / pause
      playBtn.replaceChildren(icon(ICONS.pause), h('span', { text: 'Pause' }));
      playBtn.setAttribute('aria-label', 'Pause growth here, to cut it or grow on');
      xrayBtn.setAttribute('aria-pressed', String(showsXray(m)));
      finishBtn.disabled = v.finishing;
      (finishBtn.querySelector('.finish-text') as HTMLElement).textContent = v.finishing ? 'Growing...' : 'Grow to the end';
      speedRange.value = String(Math.round(toSlider(v.yearsPerSecond, sp, true) * 1000));
      speedText.textContent = v.limitedTo !== null && !v.finishing && m.playing ? `${formatRate(v.yearsPerSecond)} (this GPU manages ${formatYearsShort(v.limitedTo)}/s)` : formatRate(v.yearsPerSecond);
      // cut panel
      dragPlane.setAttribute('aria-pressed', String(v.dragMode === 'plane'));
      dragCamera.setAttribute('aria-pressed', String(v.dragMode === 'camera'));
      dragTilt.hidden = !v.canTilt;
      dragTilt.setAttribute('aria-pressed', String(v.dragMode === 'tilt'));
      faceBtn.textContent = v.dragMode === 'tilt' ? 'Level it' : 'Face the camera';
      planeText.textContent = Math.abs(v.planeOffsetCm) < 0.05 ? 'through the centre' : `${trim(Math.abs(v.planeOffsetCm), 1)} cm off centre`;
      if (document.activeElement !== planeRange) planeRange.value = String(Math.round(v.planeFraction * 100));
      // dials
      presetNow = v.preset;
      for (const def of DIALS) {
        const e = dialEls.get(def.id)!;
        const r = dialRange(def, v.preset);
        const val = dialValue(def, v.preset, v.tweaks);
        if (document.activeElement !== e.range) e.range.value = String(Math.round(toSlider(val, r, def.log) * 1000));
        e.value.textContent = dialText(def, v.preset, val);
        const key = def.kind === 'param' ? def.key! : def.kind === 'pulses' ? 'pulses' : def.kind === 'burial' ? 'burial' : 'cavity';
        const use = dialUse(def, v.preset);
        e.row.hidden = !use.shown;
        e.row.classList.toggle('inert', !use.effective);
        const useEl = e.row.querySelector('.dial-use') as HTMLElement;
        useEl.textContent = use.note ?? '';
        useEl.hidden = !use.note;
        e.badge.hidden = !v.pending.includes(key);
        e.row.classList.toggle('changed', Math.abs(val - dialBaseline(def, v.preset)) > 1e-9);
        e.range.disabled = (def.kind === 'pulses' && !hasPulses(v.preset)) || !use.effective;
      }
      const n = v.pending.length;
      regrowBtn.hidden = n === 0 || !canRegrow(m);
      regrowBtn.textContent = `Regrow with ${plural(n, 'change')}`;
      dialsNote.hidden = regrowBtn.hidden;
    },
  };
}

function dialText(def: DialDef, preset: Preset, v: number): string {
  const r = dialRange(def, preset);
  if (def.kind === 'pulses') return hasPulses(preset) ? (v === 0 ? 'none' : `about ${plural(pulseCount(preset, v), 'pulse')}`) : 'no pulses here';
  if (def.id === 'heat') return v <= 0 ? 'off' : `${Math.round(v)} °C`;
  if (def.id === 'burial') return v <= 0 ? 'none' : v >= 1000 ? `${trim(v / 1000, 2)} km` : `${Math.round(v)} m`;
  if (def.id === 'gradient') return `${Math.round(v)} °C/km`;
  if (def.id === 'temperature') return `${v > 0 ? '+' : ''}${trim(v, 1)} °C`;
  if (def.id === 'seeds') return `${formatValue(v, r.min, r.max)} per cell`;
  return `x${trim(v, 2)}`;
}
