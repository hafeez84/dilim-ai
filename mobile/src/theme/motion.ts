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
} as const;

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
