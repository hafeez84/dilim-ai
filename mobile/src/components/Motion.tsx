// The animated pieces of D131, on React Native's own Animated and the native driver. Every one
// is still with the phone's Reduce Motion on. Values: theme/motion.ts.
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Pressable as BasePressable,
  StyleSheet,
  useAnimatedValue,
  type GestureResponderEvent,
  type PressableProps as BasePressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useReduceMotion } from '@/lib/motion';
import { colors, radius } from '@/theme/tokens';
import { easeOut, enterDelay, motion } from '@/theme/motion';

/** The pressed look the components had before (0.8), now faded in with the shrink. */
const PRESSED_OPACITY = 0.8;

const AnimatedPressable = Animated.createAnimatedComponent(BasePressable);

type PressableProps = Omit<BasePressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

/**
 * React Native's Pressable with the press of D131: it shrinks to 0.97 and dims to 0.8 in 120 ms.
 * Same name and props, so the accessibility test still checks every use by its tag name; the style
 * is a plain style (the pressed look is drawn here). With Reduce Motion it only dims, at once.
 */
export function Pressable({ style, onPressIn, onPressOut, ...props }: PressableProps) {
  const still = useReduceMotion();
  const pressed = useAnimatedValue(0);
  const to = (value: number) =>
    Animated.timing(pressed, { toValue: value, duration: still ? 0 : motion.press.duration, easing: easeOut, useNativeDriver: true }).start();
  // A resting opacity in the caller's style (a disabled button) stays; the press dims from it.
  const rest = StyleSheet.flatten(style)?.opacity ?? 1;
  const look = {
    opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [rest, rest * PRESSED_OPACITY] }),
    transform: [{ scale: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, still ? 1 : motion.press.scale] }) }],
  };
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event: GestureResponderEvent) => {
        to(1);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        to(0);
        onPressOut?.(event);
      }}
      style={[style, look]}
    />
  );
}

/** 0 to 1 once, after `delay`, when the piece first appears; 1 from the start with Reduce Motion. */
function useAppear(duration: number, delay: number): Animated.Value {
  const still = useReduceMotion();
  const shown = useAnimatedValue(still ? 1 : 0);
  useEffect(() => {
    const animation = Animated.timing(shown, { toValue: 1, duration: still ? 0 : duration, delay: still ? 0 : delay, easing: easeOut, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [shown, still, duration, delay]);
  return shown;
}

type AppearProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  index?: number;
  /** A start in ms instead of the list's stagger (the welcome and plan-ready sequences, D132). */
  delay?: number;
};

/** Content that fades in and rises 8 points; `index` staggers a list by 40 ms (at most 6 items). */
export function Enter({ children, style, index = 0, delay }: AppearProps) {
  const shown = useAppear(motion.enter.duration, delay ?? enterDelay(index));
  const rise = shown.interpolate({ inputRange: [0, 1], outputRange: [motion.enter.rise, 0] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ translateY: rise }] }]}>{children}</Animated.View>;
}

/** A tick or chip that grows in once (300 ms); `index` waits for the row it sits in. */
export function Grow({ children, style, index = 0, delay }: AppearProps) {
  const shown = useAppear(motion.success.duration, delay ?? enterDelay(index));
  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [motion.success.from, 1] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ scale }] }]}>{children}</Animated.View>;
}

/**
 * Loading placeholders: plain views in `placeholder`'s look, shaped like the content they stand
 * for, pulsing together (the one loop D131 allows besides the season art); still with Reduce
 * Motion. Hidden from screen readers, like the empty canvas they replace.
 */
export function Pulse({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReduceMotion();
  const level = useAnimatedValue(1);
  useEffect(() => {
    if (still) {
      level.setValue(1);
      return;
    }
    const fade = (toValue: number) => Animated.timing(level, { toValue, duration: motion.pulse.duration, easing: easeOut, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([fade(motion.pulse.low), fade(1)]));
    loop.start();
    return () => loop.stop();
  }, [level, still]);
  return (
    <Animated.View style={[style, { opacity: level }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </Animated.View>
  );
}

/** One placeholder block: the card colour with a small radius; give it the content's size. */
export const placeholder = StyleSheet.create({ block: { borderRadius: radius.thumb, backgroundColor: colors.card } }).block;

/**
 * A piece that can leave while the screen is open (Today's next-meal card): when `children`
 * becomes empty, the last ones stay while their height, the parent's `gap` above them and their
 * opacity go to 0 in 220 ms, so what follows slides up instead of jumping; then they unmount.
 * JS driver (height is layout), on both platforms, unlike LayoutAnimation (f80, f85). With Reduce
 * Motion they go at once.
 */
export function Leave({ children, gap = 0 }: { children: ReactNode; gap?: number }) {
  const still = useReduceMotion();
  const present = Boolean(children);
  // The last children shown, kept for the way out (React's "information from previous renders").
  const [kept, setKept] = useState(children);
  if (present && children !== kept) setKept(children);
  const [height, setHeight] = useState(0);
  const [gone, setGone] = useState(!present);
  if (present && gone) setGone(false);
  const out = useAnimatedValue(present ? 0 : 1);
  useEffect(() => {
    if (present) {
      out.setValue(0);
      return;
    }
    const animation = Animated.timing(out, { toValue: 1, duration: still ? 0 : motion.enter.duration, easing: easeOut, useNativeDriver: false });
    animation.start(({ finished }) => finished && setGone(true));
    return () => animation.stop();
  }, [present, still, out]);
  if (!present && (gone || still)) return null;
  const leaving = !present && height > 0;
  return (
    <Animated.View
      onLayout={(event) => present && setHeight(event.nativeEvent.layout.height)}
      style={
        leaving && {
          overflow: 'hidden',
          height: out.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }),
          marginTop: out.interpolate({ inputRange: [0, 1], outputRange: [0, -gap] }),
          opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
        }
      }
    >
      {present ? children : kept}
    </Animated.View>
  );
}
