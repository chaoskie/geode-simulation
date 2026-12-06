import { enhydroAgate } from './enhydro-agate';
import { moroccanAgate } from './moroccan-agate';
import { thunderegg } from './thunderegg';
import { paranaAmethyst } from './parana-amethyst';
import { quartzGeode } from './quartz-geode';
import type { Preset } from './types';

export * from './types';

export const PRESETS: Record<string, Preset> = {
  [paranaAmethyst.id]: paranaAmethyst,
  [moroccanAgate.id]: moroccanAgate,
  [quartzGeode.id]: quartzGeode,
  [enhydroAgate.id]: enhydroAgate,
  [thunderegg.id]: thunderegg,
};

export const presetIds = () => Object.keys(PRESETS);

export function getPreset(id: string): Preset {
  const p = PRESETS[id];
  if (!p) throw new Error(`unknown preset "${id}", known: ${presetIds().join(', ')}`);
  return p;
}
