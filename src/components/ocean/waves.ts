/** Width of the wave SVG's viewBox. The SVG is drawn 200% wide and slides left by half. */
export const WAVE_VIEWBOX_WIDTH = 2880;
export const WAVE_VIEWBOX_HEIGHT = 200;

/** One full sine period. Must divide WAVE_VIEWBOX_WIDTH / 2 so the loop is seamless. */
export const WAVE_PERIOD = 720;

export type WaveLayer = {
  /** Fill colour of the layer. */
  color: string;
  /** Height of the wave's resting line, in viewBox units from the top (0–200). */
  baseline: number;
  /** How far crests rise above the baseline, in viewBox units. */
  amplitude: number;
  /** Seconds for one full loop. */
  durationS: number;
  /** Height of the layer as a share of the wave area (0–1). */
  heightShare: number;
};

/**
 * Back to front. The back wave is the light periwinkle second colour (#B9C8FF); the
 * others come from the main colour #FFAAD3. Nothing is darker than #FFAAD3.
 */
export const WAVE_LAYERS: readonly WaveLayer[] = [
  {
    color: "rgba(185, 200, 255, 0.6)",
    baseline: 70,
    amplitude: 26,
    durationS: 18,
    heightShare: 1,
  },
  {
    color: "rgba(255, 170, 211, 0.75)",
    baseline: 80,
    amplitude: 20,
    durationS: 13,
    heightShare: 0.8,
  },
  {
    color: "#ffaad3",
    baseline: 90,
    amplitude: 16,
    durationS: 9,
    heightShare: 0.58,
  },
];

/**
 * A filled sine-like wave across the whole viewBox, closed along the bottom edge.
 * Built from one quadratic curve and smooth continuations, so the shape repeats every
 * WAVE_PERIOD units and the left half matches the right half exactly.
 */
export function wavePath(baseline: number, amplitude: number): string {
  const half = WAVE_PERIOD / 2;
  const quarter = WAVE_PERIOD / 4;
  let d = `M0 ${baseline} Q${quarter} ${baseline - amplitude} ${half} ${baseline}`;
  for (let x = half * 2; x <= WAVE_VIEWBOX_WIDTH; x += half) {
    d += ` T${x} ${baseline}`;
  }
  return `${d} V${WAVE_VIEWBOX_HEIGHT} H0 Z`;
}
