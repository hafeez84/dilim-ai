// The phone's "Reduce Motion" setting (FR-152), for every animation in the app.
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Whether motion should be reduced: the phone's setting, followed while the app runs. True until
 * the phone has answered, so nothing moves before we know (the season art has done this since
 * T140). A screen that animates reads it and drops the movement, keeping only a short fade.
 */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => current && setReduced(on));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}
