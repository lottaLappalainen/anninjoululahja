export type Bubble = {
  /** Horizontal position, percent of the screen width. */
  leftPct: number;
  /** Diameter in pixels. */
  sizePx: number;
  /** Seconds to rise from the bottom to above the top. */
  durationS: number;
  /** Negative start offset, so bubbles are already spread over the screen on first paint. */
  delayS: number;
};

export const BUBBLE_COUNT = 14;

/**
 * Deterministic pseudo-random generator (Park–Miller). The server and the browser
 * must draw the same bubbles, and Cache Components forbids Math.random() while
 * prerendering, so the layout comes from a fixed seed.
 */
export function seededRandom(seed: number): () => number {
  let state = Math.abs(Math.floor(seed)) % 2147483647 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function createBubbles(count = BUBBLE_COUNT, seed = 20261224): Bubble[] {
  const random = seededRandom(seed);
  const between = (min: number, max: number) => min + random() * (max - min);
  return Array.from({ length: count }, () => {
    const durationS = round1(between(11, 22));
    return {
      leftPct: round1(between(2, 96)),
      sizePx: Math.round(between(6, 22)),
      durationS,
      delayS: -round1(between(0, durationS)),
    };
  });
}
