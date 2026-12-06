// Card text for the start screen: locality and a line about what makes each preset special. The science behind each
// preset is in docs/research/presets.md; the preset objects carry their own label and description, which are the
// fallback for ids that are not listed here (a new preset still gets a card).

import type { Preset } from '../sim/presets/types';

export interface PresetCard { id: string; name: string; locality: string; tagline: string; swatch: [string, string, string] }

const INFO: Record<string, { locality: string; tagline: string; swatch: [string, string, string] }> = {
  'parana-amethyst': {
    locality: 'Parana basalts, Brazil and Uruguay',
    tagline: 'A green rim, grey agate and a cave of violet points.',
    swatch: ['#3c4a3a', '#a9a5a0', '#8e5fc4'],
  },
  'moroccan-agate': {
    locality: 'Western Atlas, Morocco',
    tagline: 'Pink and red bands that fill almost the whole lens.',
    swatch: ['#c98c8c', '#a5472f', '#8aa0b8'],
  },
  'quartz-geode': {
    locality: 'Limestone beds, North America',
    tagline: 'A thin skin and a clear quartz druse around an open hollow.',
    swatch: ['#8b8378', '#d8d6d0', '#f2f1ee'],
  },
  'enhydro-agate': {
    locality: 'Volcanic nodules, worldwide',
    tagline: 'Sealed shut while still wet: trapped water with a moving bubble.',
    swatch: ['#9a8f7e', '#c9c1b2', '#6fa6c4'],
  },
};

export function cardFor(p: Preset): PresetCard {
  const i = INFO[p.id];
  return { id: p.id, name: p.label, locality: i?.locality ?? '', tagline: i?.tagline ?? p.description, swatch: i?.swatch ?? ['#55504a', '#8a857d', '#c8c3ba'] };
}
