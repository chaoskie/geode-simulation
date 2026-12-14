// The interface controller: owns the UI model, the tweaks and the running simulation, and wires the views to the
// renderer. The decisions live in model.ts, tweaks.ts, plane.ts and describe.ts (pure and tested); this file is glue.

import { orbitBasis } from '../render/camera';
import type { CutKind } from './model';
import type { CutPlane, Mat3, V3 } from '../render/cut';
import { IDENTITY } from '../render/water';
import { paramDef } from '../sim/params';
import { FREE_ID, defaultFreeSpec, freePreset, type FreeSpec } from '../sim/presets/free';
import type { Preset } from '../sim/presets/types';
import type { SimMetrics, Simulation } from '../sim/simulation';
import { stageEndSteps, stageIndexAt } from '../sim/timeline';
import { describeGeode, type Zone } from './describe';
import { zoneHighlight } from './highlight';
import { clear } from './dom';
import type { Engine } from './engine';
import { buildHud } from './hud';
import { canCut, canResume, initialModel, reduce, showsHud, showsXray, type Event, type Model } from './model';
import { haltAt, nextStop, stepsBeforeStop, stopAfterFor } from './stops';
import {
  clamp, defaultPlaneNormal, easeInOutCubic, exteriorGoal, halvesGoal, lerpCamera, planeFrom, planeReach, projectOutline, rotateNormal,
  NO_INSETS, tiltByDrag, xrayPlane, xrayPlaneTilted, type CameraGoal, type Insets,
} from './plane';
import { buildFatal, buildLoading, buildStart } from './screens';
import {
  DIALS, buildPreset, cloneTweaks, noTweaks, overridesFor, pendingChanges, resetParam, resolvedParams, setDial, setParam, stageReadouts, valueOf, type Tweaks,
} from './tweaks';
import { buildWorkshop } from './workshop';

export interface UiOptions { start: string | null; seed: number }

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const openMs = () => (reducedMotion() ? 1 : 1800);
const backdropFor = (id: string): 'parana' | 'morocco' => (id === 'moroccan-agate' || id === 'enhydro-agate' ? 'morocco' : 'parana');

const isPhone = () => window.innerWidth <= 760;

export function startUi(engine: Engine, opts: UiOptions) {
  const { renderer, canvas } = engine;
  const root = document.getElementById('ui')!;
  clear(root);
  root.classList.add('ui');

  const presets = engine.presets();
  let model: Model = { ...initialModel(), seed: opts.seed };
  /** Free grow (issue 71): the conditions the user set, kept across runs; `base` is freePreset(free) while the free card is picked. */
  let free: FreeSpec = defaultFreeSpec();
  /** A preset by id; FREE_ID builds the free geode from the current conditions. */
  const presetById = (id: string | null): Preset | undefined => (id === FREE_ID ? freePreset(free) : presets.find((p) => p.id === id));
  let base: Preset = presetById(opts.start) ?? presets[0];
  /** The preset as the running simulation sees it (pulses and cavity applied). */
  let running: Preset = base;
  let tweaks: Tweaks = noTweaks();
  let applied: Tweaks = noTweaks();
  let appliedSeed = model.seed;
  let yps = paramDef('yearsPerSecond').default;

  let sim: Simulation | null = null;
  let busy = false;
  let finishing = false;
  let acc = 0;
  let stepMs: number | null = null;
  let limitedTo: number | null = null;
  let metrics: Promise<SimMetrics> | null = null;
  let planeNormal: V3 = [0, 0, 1];
  let planeFraction = 0;
  let startCam: CameraGoal | null = null;
  let autoScaled = new URLSearchParams(location.search).has('scale');
  /** The finished geode trapped water under a sealed wall (an enhydro): it can be tilted, and cutting it lets the water run out. */
  let enhydro = false;
  /** Tilt of the whole geode while the tilt drag is on (model to world). */
  let tilt: Mat3 = IDENTITY;
  let viewSig = '';
  let flying: Promise<void> = Promise.resolve();
  /** The step at which each stage of the running simulation ends (stops and halts land exactly on these). */
  let endSteps: number[] = [];
  /** Zone of the info card that is hovered or picked (issue 73); shown on the geode only while the card is. */
  let highlightZone: Zone['id'] | null = null;

  // ----- views -----
  const start = buildStart(presets, model.seed, free, {
    onSelect: (id) => select(id),
    onStart: () => { if (model.presetId) begin(); },
    onSeed: (n) => { dispatch({ type: 'seed', seed: n }); },
    onShuffle: () => { dispatch({ type: 'seed', seed: 1 + Math.floor(Math.random() * 9999) }); },
    onFree: (spec) => {
      free = spec;
      if (model.presetId !== FREE_ID) return;
      base = freePreset(free); running = base;
      keepStopValid(); // a stop after a stage that was just removed would point past the timeline
    },
  });
  const loading = buildLoading();
  const fatal = buildFatal();
  const hud = buildHud({
    onPlay: () => { void halt(); },
    onResume: () => resume(),
    onStopAfter: (stopAfter) => dispatch({ type: 'setStopAfter', stopAfter }),
    onSpeed: (v) => setSpeed(v),
    onXray: () => dispatch({ type: 'toggleXray' }),
    onFinish: () => { if (!model.playing) dispatch({ type: 'togglePlay' }); finishing = true; render(); },
    onWorkshop: () => toggleWorkshop(),
    onDial: (id, v) => { const d = DIALS.find((x) => x.id === id); if (d) setTweaks(setDial(d, base, tweaks, v)); },
    onRegrow: () => regrow(),
    onPlane: (f) => { planeFraction = f; render(); },
    onFacePlane: () => { if (dragModeNow() === 'tilt') { tilt = IDENTITY; viewSig = ''; } else planeNormal = defaultPlaneNormal(renderer.getCamera()); render(); },
    onDragMode: (mode) => dispatch({ type: 'setDragMode', mode }),
    onCut: (kind) => { void cut(kind); },
    onClose: () => { void close(); },
    onNewGeode: () => newGeode(),
    onToggleInfo: () => dispatch({ type: 'toggleInfo' }),
    onHighlightZone: (id) => { highlightZone = id; render(); },
  });
  const workshop = buildWorkshop({
    onParam: (key, v) => { if (key === 'yearsPerSecond') yps = v; setTweaks(setParam(base, tweaks, key, v)); },
    onReset: (key) => { if (key === 'yearsPerSecond') yps = paramDef(key).default; setTweaks(resetParam(tweaks, key)); },
    onPulses: (f) => setTweaks({ ...tweaks, pulseFactor: f }),
    onCavity: (s) => setTweaks({ ...tweaks, cavityScale: s }),
    onBurial: (m) => setTweaks({ ...tweaks, burialM: Math.round(m) }),
    onResetAll: () => { yps = paramDef('yearsPerSecond').default; setTweaks(noTweaks()); },
    onSeed: (n) => dispatch({ type: 'seed', seed: n }),
    onRegrow: () => regrow(),
    onClose: () => closeWorkshop(),
  });
  root.append(hud.el, workshop.el, start.el, loading.el, fatal.el);

  /** Fractions of the window the panels cover right now (and the info card, which appears after a cut). */
  function measureInsets(): Insets {
    const W = window.innerWidth, H = window.innerHeight;
    const rect = (sel: string) => {
      const el = hud.el.querySelector<HTMLElement>(sel);
      return el && !el.hidden && el.getClientRects().length ? el.getBoundingClientRect() : null;
    };
    const dials = rect('.dials'), stack = rect('.stack');
    const phone = isPhone();
    let left = 0, right = 0;
    if (!phone) {
      if (dials) left = (dials.right + 20) / W;
      if (model.showInfo && (model.phase === 'opening' || model.phase === 'opened')) right = 392 / W;
    }
    return { left, right, top: 58 / H, bottom: stack ? (H - stack.top + 14) / H : 0 };
  }
  const aspectNow = () => canvas.clientWidth / Math.max(1, canvas.clientHeight);

  // ----- model plumbing -----
  function dispatch(e: Event) {
    const next = reduce(model, e);
    if (next === model) return;
    model = next;
    render();
  }

  function pendingNow(): string[] {
    const p = pendingChanges(applied, tweaks);
    if (sim && model.seed !== appliedSeed) p.push('seed');
    return p;
  }

  function setTweaks(t: Tweaks) { tweaks = t; render(); }
  function setSpeed(v: number) { yps = v; tweaks = setParam(base, tweaks, 'yearsPerSecond', v); render(); }

  function toggleWorkshop() {
    const was = model.workshopOpen;
    dispatch({ type: 'toggleWorkshop' });
    if (!was && model.workshopOpen) workshop.focusFirst();
  }
  function closeWorkshop() {
    if (!model.workshopOpen) return;
    dispatch({ type: 'closeWorkshop' });
    (hud.el.querySelector('.topbar .btn') as HTMLElement | null)?.focus();
  }

  /** The drag mode in force: tilting only exists for an enhydro. */
  const dragModeNow = () => (model.dragMode === 'tilt' && !(enhydro && canCut(model)) ? 'plane' : model.dragMode);
  const tiltOn = () => canCut(model) && enhydro && model.dragMode === 'tilt';

  function render() {
    const m = model;
    root.dataset.phase = m.phase;
    start.el.hidden = m.phase !== 'start';
    loading.el.hidden = m.phase !== 'loading';
    fatal.el.hidden = m.phase !== 'fatal';
    hud.el.hidden = !showsHud(m);
    workshop.el.classList.toggle('open', m.workshopOpen);
    workshop.el.toggleAttribute('inert', !m.workshopOpen);
    workshop.el.setAttribute('aria-hidden', String(!m.workshopOpen));
    if (m.phase === 'fatal') fatal.show(m.message, engine.gpu ? () => dispatch({ type: 'recover' }) : undefined);
    start.setSelected(m.presetId);
    start.setSeed(m.seed);
    const pending = pendingNow();
    const reach = planeReach(running.cavity.nodule.radiiCm);
    hud.sync({
      model: m, preset: base, tweaks, pending, yearsPerSecond: yps, limitedTo, finishing,
      planeFraction, planeOffsetCm: planeFraction * reach, canTilt: enhydro && canCut(m), dragMode: dragModeNow(),
    });
    workshop.update(base, tweaks, pending, m.seed, m.phase === 'growing' || m.phase === 'grown');
    const dragMode = dragModeNow();
    hud.dragSurface.classList.toggle('active', canCut(m) && (dragMode === 'plane' || dragMode === 'tilt'));
    renderer.setHeat(valueOf(base, tweaks, 'heatTreatmentC')); // display only: recolours at once, never regrows
    renderer.setHighlight(m.phase === 'opened' && m.showInfo && highlightZone ? zoneHighlight(highlightZone, { preset: running, halt: m.halt }) : null); // display only
    renderer.requestFrame();
  }

  // ----- choosing a locality -----
  function select(id: string) {
    const p = presetById(id);
    if (!p) return;
    base = p; running = p;
    tweaks = noTweaks(); applied = noTweaks();
    yps = paramDef('yearsPerSecond').default;
    dispatch({ type: 'select', presetId: id });
    keepStopValid();
    engine.showBackdrop(backdropFor(id));
    viewSig = '';
    render();
  }

  /** Drops a stop choice that names a stage the current preset does not have (fewer stages, or free grow stages removed). */
  function keepStopValid() {
    const stopAfter = stopAfterFor(model.stopAfter, base.stages.length);
    if (stopAfter !== model.stopAfter) dispatch({ type: 'setStopAfter', stopAfter });
  }

  // ----- growing -----
  async function begin() {
    dispatch({ type: 'start' });
    if ((model as Model).phase === 'loading') await grow();
  }

  function regrow() {
    if (model.phase !== 'growing' && model.phase !== 'grown') return;
    dispatch({ type: 'regrow' });
    if ((model as Model).phase === 'loading') void grow();
  }

  async function grow() {
    loading.setText(`Growing a ${base.label.toLowerCase()}`, 'Compiling the growth kernels. This takes a few seconds.');
    try {
      while (busy) await new Promise((r) => setTimeout(r, 16));
      finishing = false; metrics = null; acc = 0; limitedTo = null; enhydro = false; tilt = IDENTITY;
      const preset = buildPreset(base, tweaks);
      sim = await engine.loadSim(preset, model.seed, overridesFor(tweaks));
      running = preset;
      endSteps = stageEndSteps(preset, sim.yearsPerStep, sim.totalSteps);
      applied = cloneTweaks(tweaks);
      appliedSeed = model.seed;
    } catch (e) {
      sim = null;
      dispatch({ type: 'error', message: `The simulation could not start: ${(e as Error).message ?? e}` });
      return;
    }
    renderer.setCut(null);
    viewSig = '';
    hud.setTimeline(running, stageReadouts(running, resolvedParams(running, applied)));
    hud.setInfo(null);
    hud.setProgress(0, sim.totalYears, 0);
    dispatch({ type: 'loaded' });
    renderer.setCamera(exteriorGoal(sim.grid.sizeCm, aspectNow(), 0.6, 0.3, measureInsets()));
    applyView();
    if (!autoScaled) {
      autoScaled = true;
      busy = true;
      try { await renderer.autoScale(22); } finally { busy = false; }
    }
  }

  const stageOf = (t: number) => stageIndexAt(running, t);

  async function stepOnce(dt: number) {
    const s = sim;
    if (!s || busy || model.phase !== 'growing' || !model.playing) return;
    const budgetMs = finishing ? 60 : 14;
    const cap = Math.max(1, Math.floor(budgetMs / (stepMs ?? 8)));
    let n: number;
    if (finishing) n = cap;
    else {
      acc += (dt * yps) / s.yearsPerStep;
      n = Math.min(Math.floor(acc), cap);
      acc -= n;
      if (acc > cap) { acc = cap; limitedTo = Math.round((cap * s.yearsPerStep) / Math.max(dt, 0.016)); } else limitedTo = null;
    }
    // a stop at a stage end caps the batch so the run lands exactly on it; "Grow to the end" runs past every stop
    const stop = finishing ? null : nextStop(model.stopAfter, endSteps, s.stepCount, s.totalSteps);
    n = stepsBeforeStop(n, s.stepCount, stop);
    if (n < 1) return;
    busy = true;
    try {
      const t0 = performance.now();
      s.step(n);
      await s.idle();
      const ms = (performance.now() - t0) / n;
      stepMs = stepMs === null ? ms : stepMs * 0.7 + ms * 0.3;
      if (s !== sim) return;
      renderer.setState(s.state, { live: !s.done }); // the finished geode always gets its exact distance field
      hud.setProgress(s.time, s.totalYears, stageOf(s.time));
      if (s.done) {
        finishing = false;
        metrics = s.metrics();
        void metrics.then((r) => { if (s === sim) { enhydro = r.endMode === 'enhydro'; render(); } });
        planeNormal = defaultPlaneNormal(renderer.getCamera());
        planeFraction = 0;
        dispatch({ type: 'finished' });
        applyView();
        const cam = renderer.getCamera();
        flying = frames(700, ((from) => (t: number) => renderer.setCamera(lerpCamera(from, exteriorGoal(s.grid.sizeCm, aspectNow(), cam.yaw, cam.pitch, measureInsets()), easeInOutCubic(t))))({ ...cam }));
      }
    } catch (e) {
      dispatch({ type: 'error', message: `The simulation stopped: ${(e as Error).message ?? e}` });
    } finally {
      busy = false;
    }
    if (stop !== null && s === sim && s.stepCount === stop && model.phase === 'growing') await halt();
  }

  /** Halt a growing geode where it is (Pause, or a stop at a stage end): it can then be cut, resumed or regrown. */
  async function halt() {
    if (model.phase !== 'growing') return;
    while (busy) await new Promise((r) => setTimeout(r, 4));
    const s = sim;
    if (!s || s.done || model.phase !== 'growing') return; // the step in flight finished the run
    finishing = false; metrics = null; acc = 0; limitedTo = null;
    renderer.setState(s.state); // not live: the cut gets the exact distance field of this state
    planeNormal = defaultPlaneNormal(renderer.getCamera());
    planeFraction = 0;
    const h = haltAt(endSteps, s.stepCount, s.time, stageOf(s.time));
    hud.setProgress(s.time, s.totalYears, h.stage); // at a stage end the timeline marks the stage just grown, not the next one
    dispatch({ type: 'halt', halt: h });
    applyView();
  }

  function resume() {
    if (!canResume(model)) return;
    metrics = null; acc = 0; tilt = IDENTITY;
    renderer.setTiltMatrix(IDENTITY);
    viewSig = '';
    dispatch({ type: 'resume' });
    applyView();
  }

  // ----- the view while growing and while choosing the plane -----
  function applyView() {
    const m = model;
    if (m.phase === 'growing' || m.phase === 'start') {
      if (m.phase === 'growing' ? showsXray(m) : true) {
        const cam = renderer.getCamera();
        const sig = `x${cam.yaw.toFixed(4)},${cam.pitch.toFixed(4)}`;
        if (sig !== viewSig) { viewSig = sig; renderer.setCut(xrayPlane(cam), 'saw', 0, { keep: 'B', water: true }); }
      } else if (viewSig !== 'whole') { viewSig = 'whole'; renderer.setCut(null); }
    } else if (m.phase === 'grown') {
      if (tiltOn()) {
        // the rock is opaque, so a tilted enhydro is shown as a cut-away window facing the camera, water level in the world
        const cam = renderer.getCamera();
        const sig = `t${cam.yaw.toFixed(4)},${cam.pitch.toFixed(4)},${tilt.map((v) => v.toFixed(4)).join(',')}`;
        if (sig !== viewSig) { viewSig = sig; renderer.setTiltMatrix(tilt); renderer.setCut(xrayPlaneTilted(cam, tilt), 'saw', 0, { keep: 'B', water: true }); }
      } else if (viewSig !== 'whole') { viewSig = 'whole'; renderer.setTiltMatrix(IDENTITY); renderer.setCut(null); }
    }
  }

  // ----- cutting -----
  function currentPlane(): CutPlane {
    return planeFrom(planeNormal, planeFraction, planeReach(running.cavity.nodule.radiiCm));
  }

  const frames = (ms: number, step: (t: number) => void) => new Promise<void>((resolve) => {
    const t0 = performance.now();
    const f = (now: number) => {
      const t = clamp((now - t0) / ms, 0, 1);
      step(t);
      if (t < 1) requestAnimationFrame(f); else resolve();
    };
    requestAnimationFrame(f);
  });

  async function cut(kind: CutKind) {
    if (!canCut(model) || !sim) return;
    await flying;
    if (!canCut(model) || !sim) return;
    const plane = currentPlane();
    const size = sim.grid.sizeCm;
    const from: CameraGoal = { ...renderer.getCamera() };
    startCam = from;
    tilt = IDENTITY;
    renderer.setTiltMatrix(IDENTITY); // the halves are opened upright
    const water = enhydro ? 'drain' : false;
    dispatch({ type: 'crack', kind });
    const goal = halvesGoal(plane, size, aspectNow(), measureInsets());
    viewSig = 'cut';
    renderer.setCut(plane, kind, 0, { water });
    await frames(openMs(), (t) => {
      const e = easeInOutCubic(t);
      renderer.setCut(plane, kind, e, { water });
      renderer.setCamera(lerpCamera(from, goal, e));
    });
    const m = await (metrics ?? sim.metrics());
    hud.setInfo(describeGeode(m, running, kind, resolvedParams(running, tweaksOfRun()).feScale, model.halt), (id) => zoneHighlight(id, { preset: running, halt: model.halt }) !== null);
    dispatch({ type: 'opened' });
    if (isPhone() && model.showInfo) dispatch({ type: 'toggleInfo' });
  }

  const tweaksOfRun = () => applied;

  async function close() {
    if (model.phase !== 'opened' || !sim || !model.cut) return;
    const plane = currentPlane();
    const kind = model.cut;
    const size = sim.grid.sizeCm;
    const from: CameraGoal = { ...renderer.getCamera() };
    const to: CameraGoal = startCam ?? exteriorGoal(size, aspectNow());
    dispatch({ type: 'close' });
    await frames(openMs() * 0.8, (t) => {
      const e = easeInOutCubic(t);
      renderer.setCut(plane, kind, 1 - e, { water: enhydro ? 'drain' : false });
      renderer.setCamera(lerpCamera(from, to, e));
    });
    renderer.setCut(null);
    viewSig = 'whole';
    dispatch({ type: 'closed' });
  }

  function newGeode() {
    if (model.phase !== 'growing' && model.phase !== 'grown' && model.phase !== 'opened') return;
    sim = null; finishing = false; enhydro = false; tilt = IDENTITY;
    dispatch({ type: 'newGeode' });
    tweaks = noTweaks(); applied = noTweaks();
    engine.showBackdrop(backdropFor(base.id));
    renderer.setCut(null);
    viewSig = '';
    render();
  }

  // ----- the plane outline and plane dragging -----
  const outline = hud.planeCanvas;
  const octx = outline.getContext('2d')!;
  let outlineSig = '';
  function drawOutline() {
    const w = outline.clientWidth, hh = outline.clientHeight;
    if (!sim || model.phase !== 'grown' || tiltOn()) {
      if (outlineSig !== '') { octx.clearRect(0, 0, outline.width, outline.height); outlineSig = ''; }
      return;
    }
    const cam = renderer.getCamera();
    const plane = currentPlane();
    const sig = [w, hh, cam.yaw, cam.pitch, cam.distance, ...cam.target, ...plane.normal, plane.offset, model.dragMode].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join(',');
    if (sig === outlineSig) return;
    outlineSig = sig;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (outline.width !== Math.round(w * dpr) || outline.height !== Math.round(hh * dpr)) { outline.width = Math.round(w * dpr); outline.height = Math.round(hh * dpr); }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, w, hh);
    const radii = running.cavity.nodule.radiiCm;
    const r = (radii[0] + radii[1] + radii[2]) / 3;
    const chord = Math.sqrt(Math.max(0.0025 * r * r, r * r - plane.offset * plane.offset)) * 1.04;
    const pts = projectOutline(plane, chord, cam, w, hh);
    octx.beginPath();
    let pen = false;
    for (const p of pts) {
      if (!p) { pen = false; continue; }
      if (!pen) { octx.moveTo(p.x, p.y); pen = true; } else octx.lineTo(p.x, p.y);
    }
    octx.closePath();
    octx.fillStyle = 'rgba(190, 170, 235, 0.07)';
    octx.fill();
    octx.setLineDash([7, 6]);
    octx.lineWidth = 1.5;
    octx.strokeStyle = 'rgba(214, 200, 250, 0.7)';
    octx.stroke();
    octx.setLineDash([]);
  }

  let drag: { id: number; x: number; y: number } | null = null;
  const surface = hud.dragSurface;
  surface.addEventListener('pointerdown', (e) => {
    if (!surface.classList.contains('active') || drag) return;
    surface.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (tiltOn()) tilt = tiltByDrag(tilt, renderer.getCamera(), dx, dy);
    else planeNormal = rotateNormal(planeNormal, orbitBasis(renderer.getCamera()), dx, dy);
  });
  const endDrag = (e: PointerEvent) => { if (drag && drag.id === e.pointerId) drag = null; };
  surface.addEventListener('pointerup', endDrag);
  surface.addEventListener('pointercancel', endDrag);
  surface.addEventListener('wheel', (e) => {
    e.preventDefault();
    const cam = renderer.getCamera();
    renderer.setCamera({ distance: clamp(cam.distance * Math.exp(e.deltaY * 0.0012), 2.5, 80) });
  }, { passive: false });

  // Alt + arrow keys turn the plane for people who do not use a pointer.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeWorkshop(); return; }
    if (!e.altKey || !canCut(model)) return;
    const step = 12;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    if (tiltOn()) tilt = tiltByDrag(tilt, renderer.getCamera(), v[0], v[1]);
    else planeNormal = rotateNormal(planeNormal, orbitBasis(renderer.getCamera()), v[0], v[1]);
  });

  // ----- the frame loop -----
  let last = performance.now();
  let spin = 0;
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    void stepOnce(dt);
    if (model.phase === 'start' && engine.sim() === null && !busy) {
      // a slow turn behind the start screen, at a calm frame rate
      spin += dt;
      if (spin > 0.045) {
        const cam = renderer.getCamera();
        const wide = !isPhone();
        const g = exteriorGoal(16, aspectNow(), cam.yaw + spin * 0.07, 0.22, wide ? { left: 0.5, right: 0, top: 0, bottom: 0 } : NO_INSETS);
        renderer.setCamera(g);
        spin = 0;
        applyView();
      }
    } else applyView();
    drawOutline();
  };

  window.addEventListener('resize', () => { outlineSig = ''; renderer.requestFrame(); });
  void engine.gpu.device.lost.then((info) => dispatch({ type: 'error', message: `The GPU connection was lost (${info.reason}). ${info.message}` }));

  // ----- go -----
  const sizeCm = presets.length ? presets[0].cavity.boxCm : 16;
  renderer.setCamera(exteriorGoal(sizeCm, aspectNow(), 0.6, 0.25));
  render();
  renderer.start();
  requestAnimationFrame(tick);
  setTimeout(() => {
    dispatch({ type: 'ready' });
    const first = presetById(opts.start);
    if (first) { select(first.id); void begin(); } else select(base.id);
  }, 0);
}
