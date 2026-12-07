// What the interface needs from the app shell (main.ts). Kept as an interface so the UI modules do not import main.ts.

import type { Gpu } from '../gpu';
import type { Renderer } from '../render/renderer';
import type { ParamOverrides } from '../sim/params';
import type { Preset } from '../sim/presets/types';
import type { Simulation } from '../sim/simulation';

export interface Engine {
  gpu: Gpu;
  renderer: Renderer;
  canvas: HTMLCanvasElement;
  /** Every preset the simulation knows, in display order. */
  presets(): Preset[];
  /** Creates a simulation, shows it, and replaces (and disposes) the previous one. */
  loadSim(preset: Preset, seed: number, overrides: ParamOverrides): Promise<Simulation>;
  /** Frees the running simulation and shows a synthetic volume behind the start screen. */
  showBackdrop(variant: 'parana' | 'morocco'): void;
  /** The running simulation, if any. */
  sim(): Simulation | null;
}
