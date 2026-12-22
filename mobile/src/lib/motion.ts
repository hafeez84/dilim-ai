// The phone's "Reduce Motion" setting (FR-152) for every animation in the app, and the moving
// number of D131 (rings, bars and their figures).
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

import { motion, tweenAt } from '@/theme/motion';

// Asked once, when the app loads, and followed while it runs, so a screen already knows the
// answer and can animate its first load (a fresh read per screen would start every one as reduced;
// asking at the first screen's render left the welcome screen still on a cold start, D132).
let reduced = true;
const listeners = new Set<() => void>();

function set(on: boolean) {
  reduced = on;
  listeners.forEach((listener) => listener());
}

void AccessibilityInfo.isReduceMotionEnabled().then(set);
AccessibilityInfo.addEventListener('reduceMotionChanged', set);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Whether motion should be reduced: the phone's setting, followed while the app runs. True until
 * the phone has answered, so nothing moves before we know (the season art has done this since
 * T140). A screen that animates reads it and drops the movement.
 */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribe, () => reduced);
}

/**
 * `target`, moved to from the value shown before over D131's 600 ms (from `from` on the first
 * render: 0 unless the caller remembers an earlier value). Only a display: the last frame is
 * exactly `target`, and with Reduce Motion it is `target` at once.
 */
export function useTween(target: number, from = 0): number {
  const still = useReduceMotion();
  const [shown, setShown] = useState(from);
  const current = useRef(from);

  // With Reduce Motion the same path runs with no duration, so the state already holds `target`
  // if the setting is switched off later.
  useEffect(() => {
    const start = current.current;
    const duration = still ? 0 : motion.progress.duration;
    const began = Date.now();
    let frame = 0;
    const step = () => {
      const value = tweenAt(start, target, Date.now() - began, duration);
      current.current = value;
      setShown(value);
      if (value !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, still]);

  return still ? target : shown;
}
