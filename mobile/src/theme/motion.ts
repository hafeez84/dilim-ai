// Motion of D131: the boards are the still frames, motion only carries the eye from one drawn
// state to the next. Plain values and arithmetic, no React Native imports (the tests read them);
// the hooks are in lib/motion.ts and the animated pieces in components/Motion.tsx.

export const motion = {
  /** A pressed button or card shrinks to `scale`. */
  press: { duration: 120, scale: 0.97 },
  /** Content fades in and rises `rise` points; a list is staggered by `stagger`, for at most `staggered` items. */
  enter: { duration: 220, rise: 8, stagger: 40, staggered: 6 },
  /** Rings, bars and their numbers move from the old value to the new one. */
  progress: { duration: 600 },
  /** A tick or chip grows in once, from `from` of its size. */
  success: { duration: 300, from: 0.6 },
  /** A loading placeholder fades to `low` and back, each way in `duration` (D131 names no value). */
  pulse: { duration: 800, low: 0.45 },
  /** D132: the sign-up character (board 00). */
  character: {
    /** It blinks every `min` to `max` ms, eyes shut for `shut` ms. */
    blink: { min: 3000, max: 5000, shut: 120 },
    /** A hop: up `rise` points (at 28 points; in proportion when larger) and down in `duration`, happy for `happy` ms. */
    hop: { duration: 300, rise: 6, happy: 700 },
    /** Welcome: it drops `from` points in `duration`, then one soft bounce of `bounce` points, each way in `bounceDuration`. */
    drop: { duration: 320, from: 24, bounce: 5, bounceDuration: 110 },
  },
  /** D132, welcome (board 01): when each part starts, in ms; the card's rows `rowStep` apart, each chip `chip` after its row. */
  welcome: { rows: 180, rowStep: 90, chip: 80, headline: 620, text: 700, actions: 780 },
  /**
   * D132, plan ready (boards 18, 89): `count` dots fly `near` to `far` points from the character
   * and fade in `duration`, spread over `span` degrees from `from` (0 is right, 90 down).
   */
  burst: { count: 10, duration: 900, near: 34, far: 44, dot: 6, from: 75, span: 180 },
  /**
   * D132, plan ready, in ms from `start` (the push that opens the screen is over by then, so the
   * burst and the counting are seen): the character grows in and the numbers count from `start`,
   * the dots burst at `burst`, `hops` hops at `hop`, the rows enter from `rows`, the button at `button`.
   */
  planReady: { start: 350, burst: 150, hop: 250, hops: 2, rows: 200, button: 350 },
} as const;

/** Ease-in (quadratic): a fall that speeds up until it lands. */
export const easeIn = (t: number): number => t * t;

/** When the character next blinks, from a random number 0 to 1 (drawn outside render): 3 to 5 s. */
export function blinkAfter(random: number): number {
  const { min, max } = motion.character.blink;
  return min + Math.min(Math.max(random, 0), 1) * (max - min);
}

/**
 * Where each dot of plan ready's burst ends, in points from the character's centre, and which of
 * the four colours it takes (0 lime, 1 protein, 2 carbs, 3 fat). A half circle from below round
 * the left to above, near and far in turn: the character sits in the top right corner of the
 * scrolling area, which would cut off dots flying right or high. The same dots every time,
 * nothing random in render.
 */
export function burstDots(count: number): { x: number; y: number; tone: number }[] {
  const { near, far, from, span } = motion.burst;
  return Array.from({ length: count }, (_, i) => {
    const angle = ((from + (span * i) / Math.max(count - 1, 1)) * Math.PI) / 180;
    const distance = i % 2 === 0 ? far : near;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, tone: i % 4 };
  });
}

/** Ease-out (cubic): quick to start, gentle to stop. */
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** When the item at `index` of an entering list starts: 40 ms apart, the seventh on with the sixth. */
export const enterDelay = (index: number): number => Math.min(Math.max(index, 0), motion.enter.staggered - 1) * motion.enter.stagger;

/**
 * The value shown `elapsed` ms into a move from `from` to `to`. Only a display between two values
 * that came from the rules module: once the time is up (at once without a duration, which is how
 * Reduce Motion asks for it) it is exactly `to`, never a sum that lands near it.
 */
export function tweenAt(from: number, to: number, elapsed: number, duration: number): number {
  if (elapsed >= duration) return to;
  return from + (to - from) * easeOut(elapsed / duration);
}
