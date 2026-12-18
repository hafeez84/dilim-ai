// What the four season layers share (T140): where a drawing goes, its size, and the fall of snow,
// rain and leaves. The drawings are the boards' own SVG, copied with their coordinates.
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useAnimatedValue, useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';

import { colors, size } from '@/theme/tokens';

/** Over the top of Today (boards 21, 28 to 30: 390 × 130), inside the calorie card (348 × 262),
 * or the tile of the theme screen (board 31: 170 × 92). */
export type Part = 'top' | 'card' | 'thumb';

export type LayerProps = {
  part: Part;
  /** Falling snow, rain or leaves; the boards draw the still picture. */
  moving?: boolean;
  /** Distance from the top of the screen ('top') or the card ('card'). */
  top?: number;
};

const VIEW: Record<Part, { width: number; height: number }> = {
  top: { width: 390, height: 130 },
  card: { width: 348, height: 262 },
  thumb: { width: 170, height: 92 },
};

type ArtProps = LayerProps & {
  /** Seconds to fall the height of the top layer; none: the drawing stays still (summer's sun). */
  fall?: number;
  children: ReactNode;
};

/**
 * A drawing in the boards' coordinates, scaled to the phone's width. Moving, two copies stacked one
 * above the other slide down by one height and start again, so the loop has no seam; still, it is
 * exactly the board. It never takes a touch and screen readers skip it.
 */
export function Art({ part, moving = false, top = 0, fall, children }: ArtProps) {
  const screen = useWindowDimensions().width;
  const view = VIEW[part];
  const box = `0 0 ${view.width} ${view.height}`;
  const drop = useAnimatedValue(0);
  const move = moving && fall !== undefined;

  // The card's inside: the screen less its two gutters and the card's 1-point border.
  const width = part === 'top' ? screen : screen - 2 * size.screenSide - 2;
  const height = Math.round((view.height * width) / view.width);
  const duration = ((fall ?? 0) * 1000 * view.height) / VIEW.top.height;

  useEffect(() => {
    if (!move) return;
    drop.setValue(0);
    const loop = Animated.loop(Animated.timing(drop, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [move, duration, drop]);

  if (part === 'thumb') {
    return (
      <Svg width="100%" height={view.height} viewBox={box} preserveAspectRatio="xMidYMid slice" style={styles.thumb}>
        {children}
      </Svg>
    );
  }
  const art = (
    <Svg width={width} height={height} viewBox={box}>
      {children}
    </Svg>
  );
  return (
    <View style={[styles.layer, { top, width, height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {move ? (
        <Animated.View style={{ transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] }) }] }}>
          {art}
          {art}
        </Animated.View>
      ) : (
        art
      )}
    </View>
  );
}

/** Whether the weather may move: the user's switch (`profiles.weather_motion`, board 31) and the
 * phone's reduced-motion setting (FR-102). Still until the phone has answered. */
export function useMotion(setting: boolean): boolean {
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
  return setting && !reduced;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, overflow: 'hidden', pointerEvents: 'none' },
  thumb: { backgroundColor: colors.canvas },
});
