// Plain-words description of a cut geode, zone by zone, generated from the simulation metrics. No DOM.

import type { SimMetrics } from '../sim/simulation';
import type { Preset } from '../sim/presets/types';
import type { CutKind, Halt } from './model';
import { formatLength, formatYears, percent, plural } from './format';
import { pulseCount } from './tweaks';
import { hostNote } from './presetInfo';
import { stageIndexAt } from '../sim/timeline';

export type MetricsLike = Pick<
  SimMetrics,
  | 'fillFraction' | 'volumesCm3' | 'crystalsNucleated' | 'crystalsSurviving' | 'meanCrystalLengthCm' | 'maxCrystalLengthCm'
  | 'rimThicknessCm' | 'rimThicknessMaxCm' | 'enhydroWaterFraction' | 'endMode' | 'sealed' | 'cavityVolumeCm3' | 'totalYears' | 'time'
>;

export interface Zone {
  id: 'host' | 'rim' | 'bands' | 'crystals' | 'fringe' | 'calcite' | 'celestine' | 'hollow' | 'time';
  title: string;
  /** CSS colour of the small swatch next to the title. */
  swatch: string;
  text: string;
}

export interface Description { heading: string; intro: string; zones: Zone[] }

const MIN_SHARE = 0.01;

/** Highest iron (ppm, before the user's scale) of any quartz stage of the preset; > 20 is amethyst territory (RPC2013, uncertain). */
export function quartzIronPpm(preset: Preset, feScale: number): number {
  let fe = 0;
  for (const s of preset.stages) if (s.phases.includes('quartz')) for (const [, v] of s.fePpm.pts) fe = Math.max(fe, v);
  return fe * feScale;
}

/** `halt` is the halt record of a geode cut before the end of its timeline (issue 72); the metrics then say endMode 'running'. */
export function describeGeode(m: MetricsLike, preset: Preset, cut: CutKind, feScale = 1, halt: Halt | null = null): Description {
  const v = m.volumesCm3;
  const cavity = Math.max(1e-9, m.cavityVolumeCm3);
  const share = (name: string) => (v[name] ?? 0) / cavity;
  const zones: Zone[] = [];

  zones.push({
    id: 'host', title: 'Host rock', swatch: '#4a4038',
    text: `The rock around the edge is where the cavity opened. It did not change. Everything inside grew on its inner wall.${hostNote(preset.id)}`,
  });

  const lining = share('Celadonite') + share('Chalcedony') + share('OpalA') + share('OpalCT');
  if (m.rimThicknessCm > 0 && lining > MIN_SHARE) {
    const skin = share('Celadonite') > MIN_SHARE ? 'A green celadonite skin coated the wall first, then fine-grained silica built on it. ' : 'Fine-grained silica built up on the wall. ';
    zones.push({
      id: 'rim', title: 'Rim', swatch: '#6a7a5c',
      text: `${skin}The lining is ${formatLength(m.rimThicknessCm)} thick on average and up to ${formatLength(m.rimThicknessMaxCm)} at its thickest.`,
    });
  }

  const agate = share('Chalcedony') + share('OpalA') + share('OpalCT');
  if (agate > MIN_SHARE) {
    const pulses = pulseCount(preset);
    const pulseText = pulses > 0 ? ` The preset sends about ${plural(pulses, 'pulse')} of fresh fluid through the wall, and each leaves a band.` : ' The supply was steady, so the layers are fine and even.';
    const how = cut === 'saw' ? 'Polishing makes the bands stand out.' : 'A cracked face is rough, so the bands are harder to read.';
    zones.push({
      id: 'bands', title: pulses > 0 ? 'Agate bands' : 'Chalcedony', swatch: '#b9a58f',
      text: `Chalcedony grows as tiny fibres, layer after layer, and fills ${percent(agate, 0)} of the original hollow. ${how}${pulseText}`,
    });
  }

  if (share('FibrousCalcite') > MIN_SHARE) {
    zones.push({
      id: 'fringe', title: 'Fibrous calcite', swatch: '#b57a2e',
      text: `Brown calcite grew first as fine fibres standing side by side on the walls, and fills ${percent(share('FibrousCalcite'), 0)} of the original hollow. The brown lining on the walls is made of it.`,
    });
  }

  if (m.crystalsNucleated > 0) {
    const kept = m.crystalsSurviving;
    const iron = quartzIronPpm(preset, feScale);
    const kinds = [share('Quartz') > MIN_SHARE && 'quartz', share('Calcite') > MIN_SHARE && 'calcite', share('Celestine') > MIN_SHARE && 'celestine'].filter(Boolean) as string[];
    const kindText = kinds.length ? ` They are ${kinds.join(' and ')}.` : '';
    const colour = preset.stages.some((s) => s.phases.includes('quartz'))
      ? iron > 20 ? ' Where iron was in the fluid, the quartz turns violet.' : ' There was little iron, so the quartz stays clear.'
      : '';
    const length = kept > 0 ? ` The average crystal reaches ${formatLength(m.meanCrystalLengthCm)} into the cavity, the longest ${formatLength(m.maxCrystalLengthCm)}.` : '';
    zones.push({
      id: 'crystals', title: 'Crystals', swatch: '#8e5fc4',
      text: kept > 0
        ? `${kept.toLocaleString('en-US')} ${kept === 1 ? 'crystal' : 'crystals'} survived out of ${m.crystalsNucleated.toLocaleString('en-US')} that started on the wall. Neighbours crowd each other out, and the ones pointing into the cavity win.${kindText}${length}${colour}`
        : `${m.crystalsNucleated.toLocaleString('en-US')} crystals started on the wall but none stands free: the lining closed over them.`,
    });
  }

  if (share('Calcite') > MIN_SHARE) {
    const late = lining + share('Quartz') > MIN_SHARE ? ', once the silica was over' : '';
    zones.push({
      id: 'calcite', title: 'Calcite', swatch: '#e7dfc9',
      text: `Calcite grew last as separate crystals, from cool fluid${late}. Together they fill ${percent(share('Calcite'), 0)} of the original hollow.`,
    });
  }

  if (share('Celestine') > MIN_SHARE) {
    zones.push({
      id: 'celestine', title: 'Celestine', swatch: '#5f9bbd',
      text: `The pale blue spears are celestine, strontium sulfate. They are large, separate crystals that grew last, pointing into the open hollow, and fill ${percent(share('Celestine'), 0)} of the original hollow.`,
    });
  }

  const water = m.endMode === 'enhydro';
  const halted = m.endMode === 'running';
  const fill = m.fillFraction;
  zones.push({
    id: 'hollow', title: water ? 'Water pocket' : 'Hollow', swatch: water ? '#6fa6c4' : '#15151a',
    text: halted
      ? `${percent(fill, 0)} of the original cavity has filled so far. Growth is paused, so the rest is still full of fluid. A real geode cut now would spill it; the view leaves it out so the deposits show.`
      : water
      ? `The wall sealed before the hollow filled, so ${percent(m.enhydroWaterFraction, 0)} of what is left is trapped water with a bubble of vapour. This is an enhydro. Cutting it open lets the water out.`
      : fill > 0.97 ? 'The cavity is solid: growth filled it completely.'
      : `${percent(fill, 0)} of the original cavity filled. The rest is empty: the fluid drained away when the supply stopped${m.sealed ? ' after the wall had sealed' : ''}. This is not an enhydro.`,
  });

  const stageName = preset.stages[halt?.stage ?? stageIndexAt(preset, m.time)]?.name ?? '';
  const where = halt?.stageEnd ? `at the end of the stage "${stageName}"` : `in the stage "${stageName}"`;
  zones.push({
    id: 'time', title: 'Time', swatch: '#c8c3ba',
    text: halted
      ? `Growth stopped at ${formatYears(m.time)} of ${formatYears(m.totalYears)}, ${where}. Resume to let it grow on from here. Real durations are uncertain by orders of magnitude, so read this as a relative timeline.`
      : `The simulation covers ${formatYears(m.totalYears)}. Real durations are uncertain by orders of magnitude, so read this as a relative timeline.`,
  });

  const heading = (cut === 'saw' ? 'Sawn and polished' : 'Cracked open') + (halted ? ' while growing' : '');
  const intro = (cut === 'saw'
    ? 'A saw cut is flat and glossy. You read the geode from the outside in.'
    : 'A crack follows the weakest path, so the faces are rough and matte. You read the geode from the outside in.')
    + (halted ? ' Growth was paused, so this is the geode as far as it got.' : '');
  return { heading, intro, zones };
}
