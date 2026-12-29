// D132: sign-up's character, the mark of board 00 with a face (its seeds are the eyes). Decoration
// only: hidden from screen readers, never in the way of a touch, and still with Reduce Motion.
// The rest of the app keeps BrandMark.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Animated, StyleSheet, useAnimatedValue, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReduceMotion } from '@/lib/motion';
import { blinkAfter, easeIn, easeOut, motion } from '@/theme/motion';
import { colors } from '@/theme/tokens';

export type Face = 'idle' | 'happy';
export type CharacterHandle = {
  /** Up and down `times` times with the happy face (D132: an answer chosen, the plan ready). */
  hop(times?: number): void;
  /** One blink now (welcome, after it lands). */
  blink(): void;
};

/** The size the hop's rise is given for: the bar's 28 points; a larger character hops higher. */
const BASE_SIZE = 28;

// Board 00, section "Character": the three faces, path data as drawn there.
const SKIN = 'M24 13C20 8.5 8.5 9 7 20.5C5.6 31.5 13 44 19.2 44C21.6 44 22.4 43 24 43C25.6 43 26.4 44 28.8 44C35 44 42.4 31.5 41 20.5C39.5 9 28 8.5 24 13Z';
const FLESH = 'M24 17.5C21 14 12.5 14.2 11.3 22C10.2 29.8 15.6 39.5 19.8 39.5C21.6 39.5 22.6 38.7 24 38.7C25.4 38.7 26.4 39.5 28.2 39.5C32.4 39.5 37.8 29.8 36.7 22C35.5 14.2 27 14 24 17.5Z';
const STEM = 'M24 12.5C24 9 25 6.5 27.5 4.5';
const SEEDS = ['M21.2 24C19.4 26.4 19.6 29.4 21.4 30.4C22.6 28.6 22.6 26 21.2 24Z', 'M26.8 24C28.6 26.4 28.4 29.4 26.6 30.4C25.4 28.6 25.4 26 26.8 24Z'];
const SHUT = 'M19.4 27.4H22.6M25.4 27.4H28.6';
const SMILE = 'M21.4 33.4C22.8 34.9 25.2 34.9 26.6 33.4';
const HAPPY_EYES = 'M18.8 28.2C19.6 25.8 21.8 25.8 22.6 28.2M25.4 28.2C26.2 25.8 28.4 25.8 29.2 28.2';
const HAPPY_SMILE = 'M20.8 32.8C22.4 35.8 25.6 35.8 27.2 32.8';

type Shown = Face | 'blink';

type CharacterProps = { size: number; face?: Face; style?: StyleProp<ViewStyle>; ref?: Ref<CharacterHandle> };

/** The character at `size` points with the given face; it blinks every 3 to 5 s by itself. */
export function Character({ size, face = 'idle', style, ref }: CharacterProps) {
  const still = useReduceMotion();
  // A moment over the given face: a blink, or the happy face of a hop.
  const [moment, setMoment] = useState<Shown | null>(null);
  const current = useRef<Shown | null>(null);
  const ends = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lift = useAnimatedValue(0);

  const show = useCallback((next: Shown, ms: number) => {
    clearTimeout(ends.current);
    current.current = next;
    setMoment(next);
    ends.current = setTimeout(() => {
      current.current = null;
      setMoment(null);
    }, ms);
  }, []);
  const blinks = !still && face === 'idle';
  const blink = useCallback(() => {
    if (blinks && current.current === null) show('blink', motion.character.blink.shut);
  }, [blinks, show]);
  useImperativeHandle(
    ref,
    () => ({
      blink,
      hop(times = 1) {
        if (still) return;
        const { duration, happy } = motion.character.hop;
        show('happy', happy + (times - 1) * duration);
        const half = (toValue: number, easing: (t: number) => number) =>
          Animated.timing(lift, { toValue, duration: duration / 2, easing, useNativeDriver: true });
        Animated.sequence(Array.from({ length: times }, () => [half(1, easeOut), half(0, easeIn)]).flat()).start();
      },
    }),
    [blink, still, show, lift],
  );

  // Blinks by itself, 3 to 5 s apart (the random draw is here, never in render).
  useEffect(() => {
    if (!blinks) return;
    let next: ReturnType<typeof setTimeout>;
    const wait = () => {
      next = setTimeout(() => {
        blink();
        wait();
      }, blinkAfter(Math.random()));
    };
    wait();
    return () => clearTimeout(next);
  }, [blinks, blink]);
  useEffect(() => () => clearTimeout(ends.current), []);

  // With Reduce Motion the given face, nothing else.
  const shown: Shown = still || moment === null ? face : moment;
  const rise = (motion.character.hop.rise * size) / BASE_SIZE;
  return (
    <Animated.View
      style={[style, styles.still, { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) }] }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 48 48" fill="none" accessible={false}>
        <Path d={SKIN} fill={colors.markSkin} />
        <Path d={FLESH} fill={colors.markFlesh} />
        {shown === 'idle' && SEEDS.map((d) => <Path key={d} d={d} fill={colors.markSeed} />)}
        {shown === 'blink' && <Path d={SHUT} stroke={colors.markSeed} strokeWidth={1.6} strokeLinecap="round" />}
        {shown === 'happy' && <Path d={HAPPY_EYES} stroke={colors.markSeed} strokeWidth={1.6} strokeLinecap="round" />}
        <Path d={shown === 'happy' ? HAPPY_SMILE : SMILE} stroke={colors.markSeed} strokeWidth={1.6} strokeLinecap="round" />
        <Path d={STEM} stroke={colors.markSkin} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ still: { pointerEvents: 'none' } });

// D132: the bar's character hops when an answer is chosen or a value confirmed. The option rows
// call `cheer()`; a picker question's "Devam et" calls `cheer(true)` as it opens the next question,
// whose character hops as it arrives (the leaving screen is covered by the push).
const cheers = new Set<() => void>();
let owed = false;

export function cheer(onArrival = false) {
  if (onArrival) owed = true;
  else cheers.forEach((listener) => listener());
}

/** StepProgress listens for its character; a hop owed by the screen before is played at once. */
export function onCheer(listener: () => void): () => void {
  cheers.add(listener);
  if (owed) {
    owed = false;
    listener();
  }
  return () => {
    cheers.delete(listener);
  };
}
