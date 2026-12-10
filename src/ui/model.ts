// The UI state machine: which screen is showing and which controls are live. Pure, so it is unit tested without a DOM
// or a GPU. The controller turns events (button clicks, simulation progress) into `reduce` calls and renders the result.
//
//   boot -> start -> loading -> growing -> grown -> opening -> opened -> closing -> grown
//                                   \-> loading (regrow)       \-> start (new geode)
//
// A halt (pause, or a stop at a stage end) also takes growing to grown, with `halt` set: the geode can then be cut as it is, and
// `resume` takes it back to growing.

export type Phase = 'boot' | 'start' | 'loading' | 'growing' | 'grown' | 'opening' | 'opened' | 'closing' | 'fatal';
export type CutKind = 'crack' | 'saw';
/** What a drag on the geode does: turn the cut plane, move the camera, or (enhydros only) tilt the geode to move the bubble. */
export type DragMode = 'plane' | 'camera' | 'tilt';
/** Where growth stops by itself: at the end of the timeline (null), after every stage, or after stage N (0-based). */
export type StopAfter = number | 'each' | null;
/** A run halted before the end of its timeline. */
export interface Halt {
  /** Stage the run stopped in, or the stage it just finished when `stageEnd` is set (0-based). */
  stage: number;
  /** True when the run stopped exactly at the end of `stage`. */
  stageEnd: boolean;
  /** Simulated years at the halt. */
  time: number;
}

export interface Model {
  phase: Phase;
  presetId: string | null;
  seed: number;
  playing: boolean;
  /** Cut-away view while growing. */
  xray: boolean;
  workshopOpen: boolean;
  dragMode: DragMode;
  cut: CutKind | null;
  showInfo: boolean;
  message: string;
  /** Set while the geode is halted before the end (phase grown, opening, opened or closing); null for a fully grown one. */
  halt: Halt | null;
  /** Where growth stops by itself. Kept across regrows. */
  stopAfter: StopAfter;
}

export type Event =
  | { type: 'ready' }
  | { type: 'select'; presetId: string }
  | { type: 'seed'; seed: number }
  | { type: 'start' }
  | { type: 'loaded' }
  | { type: 'finished' }
  | { type: 'halt'; halt: Halt }
  | { type: 'resume' }
  | { type: 'setStopAfter'; stopAfter: StopAfter }
  | { type: 'regrow' }
  | { type: 'crack'; kind: CutKind }
  | { type: 'opened' }
  | { type: 'close' }
  | { type: 'closed' }
  | { type: 'newGeode' }
  | { type: 'error'; message: string }
  | { type: 'recover' }
  | { type: 'togglePlay' }
  | { type: 'toggleXray' }
  | { type: 'toggleWorkshop' }
  | { type: 'closeWorkshop' }
  | { type: 'setDragMode'; mode: DragMode }
  | { type: 'toggleInfo' };

export const initialModel = (): Model => ({
  phase: 'boot', presetId: null, seed: 1, playing: true, xray: true, workshopOpen: false, dragMode: 'plane', cut: null, showInfo: true, message: '',
  halt: null, stopAfter: null,
});

const ANIMATING: Phase[] = ['opening', 'closing'];

export function reduce(m: Model, e: Event): Model {
  switch (e.type) {
    case 'ready':
      return m.phase === 'boot' ? { ...m, phase: 'start' } : m;
    case 'select':
      return m.phase === 'start' ? { ...m, presetId: e.presetId } : m;
    case 'seed':
      return m.phase === 'start' || m.phase === 'growing' || m.phase === 'grown' ? { ...m, seed: Math.max(0, Math.floor(e.seed)) } : m;
    case 'start':
      return m.phase === 'start' && m.presetId ? { ...m, phase: 'loading', playing: true, xray: true } : m;
    case 'loaded':
      return m.phase === 'loading' ? { ...m, phase: 'growing', cut: null, showInfo: true } : m;
    case 'finished':
      return m.phase === 'growing' ? { ...m, phase: 'grown', xray: false, halt: null } : m;
    case 'halt':
      return m.phase === 'growing' ? { ...m, phase: 'grown', xray: false, playing: true, halt: e.halt } : m;
    case 'resume':
      return m.phase === 'grown' && m.halt ? { ...m, phase: 'growing', playing: true, xray: true, halt: null } : m;
    case 'setStopAfter':
      return { ...m, stopAfter: e.stopAfter };
    case 'regrow':
      return m.phase === 'growing' || m.phase === 'grown' ? { ...m, phase: 'loading', playing: true, xray: true, cut: null, halt: null } : m;
    case 'crack':
      return m.phase === 'grown' ? { ...m, phase: 'opening', cut: e.kind } : m;
    case 'opened':
      return m.phase === 'opening' ? { ...m, phase: 'opened', showInfo: true } : m;
    case 'close':
      return m.phase === 'opened' ? { ...m, phase: 'closing' } : m;
    case 'closed':
      return m.phase === 'closing' ? { ...m, phase: 'grown', cut: null } : m;
    case 'newGeode':
      return m.phase === 'growing' || m.phase === 'grown' || m.phase === 'opened'
        ? { ...m, phase: 'start', cut: null, playing: true, xray: true, workshopOpen: false, message: '', halt: null } : m;
    case 'error':
      return { ...m, phase: 'fatal', message: e.message };
    case 'recover':
      return m.phase === 'fatal' ? { ...m, phase: 'start', message: '', playing: true, xray: true, cut: null, workshopOpen: false, halt: null } : m;
    case 'togglePlay':
      return m.phase === 'growing' ? { ...m, playing: !m.playing } : m;
    case 'toggleXray':
      return m.phase === 'growing' ? { ...m, xray: !m.xray } : m;
    case 'toggleWorkshop':
      return m.phase === 'boot' || m.phase === 'start' || m.phase === 'fatal' ? m : { ...m, workshopOpen: !m.workshopOpen };
    case 'closeWorkshop':
      return m.workshopOpen ? { ...m, workshopOpen: false } : m;
    case 'setDragMode':
      return { ...m, dragMode: e.mode };
    case 'toggleInfo':
      return m.phase === 'opened' ? { ...m, showInfo: !m.showInfo } : m;
  }
}

export const isAnimating = (m: Model) => ANIMATING.includes(m.phase);
/** The plane preview and the cut buttons belong to the closed geode, fully grown or halted. */
export const canCut = (m: Model) => m.phase === 'grown';
/** Phases in which the simulation advances. */
export const isStepping = (m: Model) => m.phase === 'growing' && m.playing;
/** Whether the cut-away view follows the camera. */
export const showsXray = (m: Model) => m.phase === 'growing' && m.xray;
/** Whether the closed geode is halted before the end and can resume growing. */
export const canResume = (m: Model) => m.phase === 'grown' && m.halt !== null;
/** Whether a regrow can be requested (changed dials apply by restarting the simulation). */
export const canRegrow = (m: Model) => m.phase === 'growing' || m.phase === 'grown';
export const showsHud = (m: Model) => m.phase === 'growing' || m.phase === 'grown' || m.phase === 'opening' || m.phase === 'opened' || m.phase === 'closing';
