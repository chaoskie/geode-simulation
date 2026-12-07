// Colour of quartz after heat treatment (display only, it never touches the simulation). Pure functions, no GPU.
// Sources and what each says: docs/research/heat-treatment.md. The numbers below are the thresholds of those sources.

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Temperatures in °C. Amethyst and citrine: Cheng and Guo 2020 (heated in 20 °C steps, 10 min each, oxidising air). */
export const HEAT_THRESHOLDS = {
  /** No visible change below this (Cheng2020: "does not change significantly" below 360 °C). */
  amethystStart: 360,
  /** The 545 nm band has almost gone and the stone is almost colourless (Cheng2020: 420 °C). */
  amethystGone: 420,
  /** Light green (prasiolite) window, 420 to 440 °C (Cheng2020). It starts to appear where the violet is nearly gone. */
  prasioliteLo: 420,
  prasioliteHi: 440,
  /** Yellow starts above 440 °C and deepens (Cheng2020); the best citrine was at about 560 °C. */
  citrineStart: 440,
  citrineBest: 560,
  /** Alpha to beta quartz transition; colour centres are destroyed for good above it (Cheng2020, citing earlier work). */
  alphaBeta: 573,
  /** Smoky quartz bleaches from about 200 °C and is gone by about 300 °C (secondary source, uncertain, see the research note). */
  smokyStart: 200,
  smokyGone: 300,
} as const;

export interface HeatColour {
  /** Share of the amethyst (545 nm) absorption that is left, 1 untreated .. 0 bleached. */
  amethyst: number;
  /** Share of the smoky (Al hole centre) absorption that is left. */
  smoky: number;
  /** Yellow to orange-brown (Fe oxide) absorption, as a share of the amethyst absorption the crystal had before heating. 0 .. 1. */
  citrine: number;
  /** Light green (prasiolite) absorption, same scale. 0 .. 1. */
  prasiolite: number;
}

/** Strength of the green window relative to the full citrine yellow: Cheng2020 calls it "light green". Display choice. */
export const PRASIOLITE_PEAK = 0.4;

/**
 * Colour state of quartz held at `tC` °C. 0 (or less) means untreated. Cheng2020 gives no time dependence (each step was
 * held for 10 minutes), so none is modelled. Which stones go green and which yellow depends on the locality in the
 * literature (Montezuma, Brazil, material goes green), and Cheng2020 found Fe3+ only, in both, so no chemistry in the
 * simulation can choose: every amethyst takes Cheng's three stages (display choice).
 */
export function heatColour(tC: number): HeatColour {
  const T = HEAT_THRESHOLDS;
  if (!(tC > 0)) return { amethyst: 1, smoky: 1, citrine: 0, prasiolite: 0 };
  const amethyst = 1 - smooth(T.amethystStart, T.amethystGone, tC);
  const smoky = 1 - smooth(T.smokyStart, T.smokyGone, tC);
  // green: rises as the violet goes (to 420), falls as the yellow takes over (430 to 460)
  const prasiolite = PRASIOLITE_PEAK * smooth(T.prasioliteLo - 30, T.prasioliteLo, tC) * (1 - smooth(T.prasioliteHi - 10, T.prasioliteHi + 20, tC));
  // yellow: from 430 and deepening to the best temperature, then held (600 °C also gave intense colours in Cheng2020)
  const citrine = smooth(T.citrineStart - 10, T.citrineBest, tC);
  return { amethyst, smoky, citrine, prasiolite };
}

/**
 * Absorption per cm of the heat colours per unit of the crystal's amethyst absorption before heating (linear RGB, estimates):
 * citrine absorbs blue steeply and green a little (yellow to orange-brown, rendering.md section 1.2), prasiolite absorbs
 * red and blue and passes green. Darker amethyst makes darker citrine (Cheng2020: the stronger the initial colour, the larger the change).
 */
export const CITRINE_SIGMA: [number, number, number] = [0.12, 0.7, 2.6];
export const PRASIOLITE_SIGMA: [number, number, number] = [0.9, 0.12, 0.8];

/**
 * Share of the colour of a mineral with annealing colour centres that is left at `tC` degrees C: 1 up to `from`, 0 from `to`, smoothstep
 * between (Optics.heatBleachC in minerals.ts; celestine bleaches at about 200 degrees C, Bernstein1979). 0 or less means untreated.
 */
export function bleachShare(range: readonly [number, number], tC: number): number {
  if (!(tC > 0)) return 1;
  return 1 - smooth(range[0], range[1], tC);
}
