// Card text for the start screen: locality, one plain sentence about what you will see, and three colours for the
// stripe. The science behind each preset is in docs/research/presets.md; localities follow its summaries. The preset
// objects carry their own label and description, which are the fallback for ids that are not listed here (a new
// preset still gets a card). Say only what the simulation shows: check a line against the opened view before editing it.

import type { Preset } from '../sim/presets/types';

export interface PresetCard { id: string; name: string; locality: string; tagline: string; swatch: [string, string, string] }

interface Info {
  locality: string;
  tagline: string;
  /** Host or outer rim, the main layers, the inner crystals: the colours the opened geode shows. */
  swatch: [string, string, string];
  /** One sentence for the "What you see" panel about the shape of this preset's cavity or host. */
  host?: string;
}

const INFO: Record<string, Info> = {
  'parana-amethyst': {
    locality: 'Parana basalts, Brazil and Uruguay',
    tagline: 'A green rim, grey agate and a cave of violet points.',
    swatch: ['#3c4a3a', '#a9a5a0', '#8e5fc4'],
  },
  'moroccan-agate': {
    locality: 'High Atlas, Morocco',
    tagline: 'A thin green skin, red bands and blue-grey layers around a lens of quartz crystals.',
    swatch: ['#6f9a78', '#a5472f', '#8aa0b8'],
  },
  'quartz-geode': {
    locality: 'Carbonate beds, Tennessee and the US Midwest',
    tagline: 'A thin skin and a clear quartz druse around an open hollow.',
    swatch: ['#8b8378', '#d8d6d0', '#f2f1ee'],
  },
  'enhydro-agate': {
    locality: 'Basalt nodules, Parana region',
    tagline: 'Sealed shut while still wet: trapped water with a moving bubble.',
    swatch: ['#9a8f7e', '#c9c1b2', '#6fa6c4'],
  },
  thunderegg: {
    locality: 'Rhyolite, Oregon and Saxony',
    tagline: 'A star-shaped cavity lined with blue-grey and white bands and a quartz centre.',
    swatch: ['#a65a42', '#8d97a8', '#e4e2dc'],
    host: ' The cavity is a star with pointed arms, so a cut through it shows a star.',
  },
  septarian: {
    locality: 'Marine mudstones, worldwide',
    tagline: 'Grey rock split into blocks by cracks, lined with brown fibres and filled with yellow calcite.',
    swatch: ['#4d4741', '#b57a2e', '#d4c081'],
    host: ' Cracks split the grey rock into blocks, and the cracks are what the calcite filled.',
  },
  keokuk: {
    locality: 'Warsaw Formation, Iowa and Tennessee',
    tagline: 'A knobbly nodule with a pale rind and a thick crust of quartz crystals.',
    swatch: ['#8a7a52', '#cfccc2', '#8f8d8a'],
    host: ' The outline is knobbly, like a cauliflower, because the nodule grew as joined lumps.',
  },
  free: {
    locality: 'No locality: your own conditions',
    tagline: 'Pick the cavity, the stages and the fluid yourself, then grow.',
    swatch: ['#5a5650', '#9c8fb8', '#d9cfa8'],
    host: ' No locality: you set these conditions, and no known natural geode is claimed to match them.',
  },
  celestine: {
    locality: 'Sakoany, Madagascar',
    tagline: 'Pale blue spears of celestine standing in a white-lined cavity.',
    swatch: ['#b8b6b0', '#dcdad6', '#5f9bbd'],
  },
};

/** A sentence (with a leading space) about the shape of this preset's cavity, or '' when there is nothing to add. */
export const hostNote = (id: string): string => INFO[id]?.host ?? '';

export function cardFor(p: Preset): PresetCard {
  const i = INFO[p.id];
  return { id: p.id, name: p.label, locality: i?.locality ?? '', tagline: i?.tagline ?? p.description, swatch: i?.swatch ?? ['#55504a', '#8a857d', '#c8c3ba'] };
}
