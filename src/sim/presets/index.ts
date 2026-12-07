import { celestine } from './celestine';
import { enhydroAgate } from './enhydro-agate';
import { keokuk } from './keokuk';
import { moroccanAgate } from './moroccan-agate';
import { thunderegg } from './thunderegg';
import { paranaAmethyst } from './parana-amethyst';
import { quartzGeode } from './quartz-geode';
import { septarian } from './septarian';
import { septarianCheck } from './septarian-check';
import type { Preset } from './types';

export * from './types';

export const PRESETS: Record<string, Preset> = {
  [paranaAmethyst.id]: paranaAmethyst,
  [moroccanAgate.id]: moroccanAgate,
  [quartzGeode.id]: quartzGeode,
  [enhydroAgate.id]: enhydroAgate,
  [thunderegg.id]: thunderegg,
  [septarian.id]: septarian,
  [keokuk.id]: keokuk,
  [celestine.id]: celestine,
};

/** Presets reachable by id (sim-check, tests) but not listed in the UI. */
export const HIDDEN_PRESETS: Record<string, Preset> = {
  [septarianCheck.id]: septarianCheck,
};

export const presetIds = () => Object.keys(PRESETS);

export function getPreset(id: string): Preset {
  const p = PRESETS[id] ?? HIDDEN_PRESETS[id];
  if (!p) throw new Error(`unknown preset "${id}", known: ${presetIds().join(', ')}`);
  return p;
}
