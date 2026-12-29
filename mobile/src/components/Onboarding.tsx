// The onboarding's own pieces (D141, boards 02 to 15 and 141 to 153): the entrance of its rows, the
// wheel and ruler pickers, the charts that draw themselves, the turning ring, and the screen of a
// single choice. React Native's Animated only; with Reduce Motion every piece shows its end state.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  useAnimatedValue,
  useWindowDimensions,
  View,
  type HostInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Character } from '@/components/Character';
import { Icon, type IconName } from '@/components/Icon';
import { Grow } from '@/components/Motion';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useReduceMotion } from '@/lib/motion';
import type { Question } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { bootedAccent } from '@/theme/boot';
import { accents, cardShadow, colors, fontFamily, radius, size, space, typography, type Accent } from '@/theme/tokens';

/** The boards' entrance: fade in and rise 14 points in 350 ms, ease-out (cubic-bezier(0.2, 0.8, 0.2, 1)). */
export const RISE = { distance: 14, duration: 350, stagger: 60 } as const;
export const boardEase = Easing.bezier(0.2, 0.8, 0.2, 1);
// Made once: an easing made in render is a new function each time and would restart the animation.
const popEase = Easing.bezier(0.2, 0.8, 0.2, 1.4);
const fadeEase = Easing.inOut(Easing.ease);
const drawEase = Easing.bezier(0.4, 0, 0.2, 1);

/** 0 to 1 over `duration` after `delay`; 1 at once with Reduce Motion. */
export function useProgress(duration: number, delay = 0, easing: (t: number) => number = boardEase, native = true) {
  const still = useReduceMotion();
  const value = useAnimatedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      value.setValue(1);
      return;
    }
    const animation = Animated.timing(value, { toValue: 1, duration, delay, easing, useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [still, value, duration, delay, easing, native]);
  return value;
}

/** A block that fades in and rises 14 points (the boards' `.rise`), `delay` ms after arrival. */
export function Rise({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const shown = useProgress(RISE.duration, delay);
  const y = shown.interpolate({ inputRange: [0, 1], outputRange: [RISE.distance, 0] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}

/** Grows from 0.3 with a slight overshoot (the boards' `.pop`), `delay` ms after arrival. */
export function Pop({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const shown = useProgress(300, delay, popEase);
  const scale = shown.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const opacity = shown.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });
  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}

// ---------------------------------------------------------------------------- the wheel picker

/** Boards 04 and 05: rows 44 high, five shown; the middle one on a white band. */
const WHEEL_ROW = 44;
const WHEEL_ROWS = 5;
/** Row by distance from the band: 20/700 dark, 17/500 at 50 %, 13/500 at 25 % (the board's notes). */
const WHEEL_LOOK = [
  { fontFamily: fontFamily[700], fontSize: 20, opacity: 1, color: colors.text },
  { fontFamily: fontFamily[500], fontSize: 17, opacity: 0.5, color: colors.textMuted },
  { fontFamily: fontFamily[500], fontSize: 13, opacity: 0.25, color: colors.textMuted },
] as const;

type WheelProps = {
  items: readonly string[];
  index: number;
  onChange: (index: number) => void;
  /** The column's share of the row (board 04: 1, 1.6, 1.2). */
  flex?: number;
  /** Read by screen readers ("Gün"); the column is adjustable with swipes up and down. */
  label: string;
  /** Entrance delay of the column (80 ms apart on board 04). */
  delay?: number;
};

/** One column of an iOS-style wheel: scrolls with momentum and snaps to a row. */
export function Wheel({ items, index, onChange, flex = 1, label, delay = 0 }: WheelProps) {
  const list = useRef<ScrollViewInstance>(null);
  const [center, setCenter] = useState(index);
  const last = items.length - 1;
  const shown = Math.min(center, last);
  const pick = (i: number) => {
    const next = Math.max(0, Math.min(last, i));
    if (next === shown) return;
    setCenter(next);
    onChange(next);
  };
  // Only the finger's scrolls are answers: the late events of the placing and of step() are not.
  const touched = useRef(false);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (touched.current) pick(Math.round(event.nativeEvent.contentOffset.y / WHEEL_ROW));
  };
  const step = (by: number) => {
    pick(shown + by);
    list.current?.scrollTo({ y: (shown + by) * WHEEL_ROW, animated: true });
  };
  return (
    <Rise delay={delay} style={{ flex }}>
      <ScrollView
        ref={list}
        style={styles.wheel}
        contentContainerStyle={styles.wheelContent}
        // Placed once laid out, as the ruler is (no contentOffset prop: it would follow the index);
        // the scrolls of the placing are not answers.
        onLayout={() => {
          list.current?.scrollTo({ y: (index + 1) * WHEEL_ROW, animated: false });
          requestAnimationFrame(() => {
            list.current?.scrollTo({ y: index * WHEEL_ROW, animated: false });
            setCenter(index);
          });
        }}
        onScrollBeginDrag={() => (touched.current = true)}
        onMomentumScrollEnd={() => (touched.current = false)}
        snapToInterval={WHEEL_ROW}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: items[shown] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        {items.map((item, i) => {
          const look = WHEEL_LOOK[Math.min(Math.abs(i - shown), WHEEL_LOOK.length - 1)] ?? WHEEL_LOOK[2];
          return (
            <View key={item} style={styles.wheelRow}>
              <Text style={look}>{item}</Text>
            </View>
          );
        })}
      </ScrollView>
    </Rise>
  );
}

/** The white band behind the middle row, under the columns (boards 04, 05). */
export function WheelFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.wheelFrame}>
      <View style={styles.band} />
      <View style={styles.wheelColumns}>{children}</View>
    </View>
  );
}

// ---------------------------------------------------------------------------- the ruler picker

/** Boards 06 and 08: 8 points per 0.1 kg; ticks 18 high, 28 at each half kilo, 40 at each kilo. */
const TICK_GAP = 8;
const TICK_WIDTH = 1.5;
const RULER_HEIGHT = 72;
const TICK_BOTTOM = 60;
const SEGMENT = 10; // ticks per kilogram
const ARRIVAL = 64;

type RulerProps = {
  /** Tenths of a kilogram. */
  value: number;
  min: number;
  max: number;
  onChange: (kg10: number) => void;
  /** Board 08: the stretch between the target and the current weight is shaded. */
  shade?: { from: number; to: number };
  label: string;
  valueText: string;
};

/** A full-width ruler under a fixed lime line; it scrolls with momentum and snaps to 0.1 kg. Only
 * the kilograms near the value are drawn (the scroll content keeps the whole range's width). */
export function Ruler({ value, min, max, onChange, shade, label, valueText }: RulerProps) {
  const { width } = useWindowDimensions();
  const list = useRef<ScrollViewInstance>(null);
  const shown = useRef(value);
  const slide = useProgress(600);
  const segmentWidth = SEGMENT * TICK_GAP;
  const reach = Math.ceil(width / 2 / segmentWidth) + 2; // segments drawn on each side of the value
  const first = Math.max(0, Math.floor((value - min) / SEGMENT) - reach);
  const last = Math.min(Math.floor((max - min) / SEGMENT), Math.floor((value - min) / SEGMENT) + reach);
  const offsetOf = (kg10: number) => (kg10 - min) * TICK_GAP;
  const pick = (kg10: number) => {
    const next = Math.max(min, Math.min(max, kg10));
    if (next === shown.current) return;
    shown.current = next;
    onChange(next);
  };
  const step = (by: number) => {
    pick(shown.current + by);
    list.current?.scrollTo({ x: offsetOf(shown.current), animated: true });
  };
  const x = slide.interpolate({ inputRange: [0, 1], outputRange: [ARRIVAL, 0] });
  // Placed once laid out (no contentOffset: as a prop it would follow every value and fight the
  // finger). iOS draws the ticks near that offset only after the content has scrolled (the view
  // culling of the new architecture starts from 0), so it is set a tenth off and then exactly.
  const touched = useRef(false);
  const place = () => {
    const at = offsetOf(shown.current);
    list.current?.scrollTo({ x: at + TICK_GAP, animated: false });
    requestAnimationFrame(() => list.current?.scrollTo({ x: at, animated: false }));
  };
  return (
    <View
      style={[styles.ruler, { width }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <Animated.View style={{ transform: [{ translateX: x }] }}>
        <ScrollView
          ref={list}
          horizontal
          contentContainerStyle={{ width: offsetOf(max) + width, height: RULER_HEIGHT, flexDirection: 'row' }}
          onLayout={place}
          snapToInterval={TICK_GAP}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => (touched.current = true)}
          onMomentumScrollEnd={() => (touched.current = false)}
          onScroll={(event) => touched.current && pick(min + Math.round(event.nativeEvent.contentOffset.x / TICK_GAP))}
          scrollEventThrottle={16}
        >
          {/* The kilograms before the drawn ones are an empty stretch of the same width. */}
          <View style={{ width: width / 2 + offsetOf(min + first * SEGMENT) }} />
          {Array.from({ length: last - first + 1 }, (_, i) => min + (first + i) * SEGMENT).map((start) => (
            <RulerSegment key={start} start={start} max={max} shade={shade} />
          ))}
        </ScrollView>
      </Animated.View>
      <View style={[styles.rulerLine, { left: width / 2 - 1.5 }]} />
    </View>
  );
}

function RulerSegment({ start, max, shade }: { start: number; max: number; shade?: { from: number; to: number } }) {
  const x = (kg10: number) => (kg10 - start) * TICK_GAP;
  const left = shade && Math.max(x(shade.from), -TICK_GAP / 2);
  const right = shade && Math.min(x(shade.to), SEGMENT * TICK_GAP - TICK_GAP / 2);
  return (
    <View style={styles.segment}>
      {shade && left !== undefined && right !== undefined && right > left && (
        <View style={[styles.shade, { left: left + TICK_GAP / 2, width: right - left }]} />
      )}
      {Array.from({ length: SEGMENT }, (_, i) => start + i)
        .filter((kg10) => kg10 <= max)
        .map((kg10) => {
          const height = kg10 % 10 === 0 ? 40 : kg10 % 5 === 0 ? 28 : 18;
          return <View key={kg10} style={[styles.tick, { left: x(kg10) - TICK_WIDTH / 2, top: TICK_BOTTOM - height, height }]} />;
        })}
    </View>
  );
}

/** The weights a plan accepts (onboarding-complete: 30 to 300 kg), in tenths of a kilogram. */
export const WEIGHT_RANGE = { min: 300, max: 3000 } as const;

/** "92,0 kg": 44/700 and the unit 22/600 grey (boards 06, 08). */
export function WeightValue({ value, unit }: { value: string; unit: string }) {
  return (
    <Text style={styles.weight}>
      {value} <Text style={styles.weightUnit}>{unit}</Text>
    </Text>
  );
}

// ---------------------------------------------------------------------------- charts

/**
 * A line chart that draws itself (boards 143, 148, 18): `area` fades in over `duration` while the
 * `line` layer is uncovered from left to right in the same time, ease-in-out, from `delay`. The
 * layers are absolutely placed drawings of the chart's full width and `height`.
 */
export function DrawIn({ height, area, line, marks, duration = 1200, delay = 200 }: { height: number; area: ReactNode; line: ReactNode; marks?: ReactNode; duration?: number; delay?: number }) {
  const [width, setWidth] = useState(0);
  const fade = useProgress(duration, delay, fadeEase);
  const draw = useProgress(duration, delay, drawEase, false);
  return (
    <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>{area}</Animated.View>
      <Animated.View style={[styles.drawClip, { height, width: draw.interpolate({ inputRange: [0, 1], outputRange: [0, width] }) }]}>
        <View style={{ width, height }}>{line}</View>
      </Animated.View>
      {marks}
    </View>
  );
}

/** A point of a chart that pops in at `delay`: a circle of radius `r` at (`cx`, `cy`) of a drawing
 * `viewWidth` wide that is stretched over the chart's width. */
export function ChartDot({ cx, cy, viewWidth, r = 6, fill = colors.card, stroke, delay = 1400, children }: { cx: number; cy: number; viewWidth: number; r?: number; fill?: string; stroke?: string; delay?: number; children?: ReactNode }) {
  const box = 2 * r + 3;
  return (
    <Pop delay={delay} style={{ position: 'absolute', left: `${(cx / viewWidth) * 100}%`, top: cy - box / 2, marginLeft: -box / 2, width: box, height: box }}>
      <Svg width={box} height={box}>
        <Circle cx={box / 2} cy={box / 2} r={r} fill={fill} stroke={stroke} strokeWidth={stroke ? 2.5 : 0} />
      </Svg>
      {children}
    </Pop>
  );
}

/** A card holding a full-width chart, edge to edge (boards 143, 148: padding 20 above and below only). */
export function ChartCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.chartCard, style]}>{children}</View>;
}

// ---------------------------------------------------------------------------- the turning ring

/** Boards 149 and 152: a lime-to-blue ring that turns once in 12 s, the happy mark inside. */
export function SpinRing({ size: ring, mark, delay = 200 }: { size: number; mark: number; delay?: number }) {
  const still = useReduceMotion();
  const turn = useAnimatedValue(0);
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 12000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const stroke = 16;
  return (
    <View style={{ width: ring, height: ring }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, styles.ringFaint, { transform: [{ rotate }] }]}>
        <Svg width={ring} height={ring}>
          <Defs>
            <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.accent} />
              <Stop offset="0.5" stopColor={colors.protein} />
              <Stop offset="1" stopColor={colors.accent} />
            </LinearGradient>
          </Defs>
          <Circle cx={ring / 2} cy={ring / 2} r={(ring - stroke) / 2} stroke="url(#ring)" strokeWidth={stroke} fill="none" />
        </Svg>
      </Animated.View>
      <View style={styles.ringInside}>
        <Pop delay={delay}>
          <Character size={mark} face="happy" />
        </Pop>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------- one choice

export type Choice<T extends string> = { value: T; label: string; icon: IconName; description?: string };

type ChoiceScreenProps<T extends string> = {
  question: Question;
  title: string;
  subtitle?: string;
  choices: readonly Choice<T>[];
  /** The stored answer. */
  value: T | undefined;
  /** Saves the answer and opens the next screen. */
  save: (value: T) => void;
  /** Row height and gap of the board (60/10 by default; 54/8 on board 141). */
  height?: number;
  gap?: number;
  /** Board 02 (D148): the look a choice brings; picking one that changes it sweeps the new colours
   * across the screen. Rows with a second line are not drawn by the sweep. */
  accentOf?: (value: T) => Accent;
};

/** A question answered with one of a few icon rows (boards 02, 03, 07, 141, 142, 144, 147). */
export function ChoiceScreen<T extends string>({ question, title, subtitle, choices, value, save, height, gap = space.ml, accentOf }: ChoiceScreenProps<T>) {
  const { t } = useTranslation('onboarding');
  const { back, progress } = useQuestion(question);
  const [picked, setPicked] = useState<T>();
  const chosen = picked ?? value;
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const root = useRef<HostInstance>(null);
  const rows = useRef<(HostInstance | null)[]>([]);
  const footer = useRef<HostInstance>(null);
  const sweep = useAnimatedValue(1);
  const [wipe, setWipe] = useState<Wipe>();

  const pick = (choice: Choice<T>, i: number) => {
    setPicked(choice.value);
    const box = root.current?.getBoundingClientRect();
    const row = rows.current[i]?.getBoundingClientRect();
    const button = footer.current?.getBoundingClientRect();
    if (!accentOf || !box || !row || !button) return;
    const to = accentOf(choice.value);
    const from = wipe?.to ?? bootedAccent;
    if (from === bootedAccent && to === bootedAccent) return setWipe(undefined);
    // The track of StepProgress beside the back button (Screen's header); the fill stops under the
    // mark riding its end, which stays lime and on top.
    const left = size.screenSide + (back ? size.touch + space.xl : 0);
    const fill = (box.width - left - size.screenSide) * Math.round(progress * 100) / 100 - FILL_UNDER_MARK;
    const rel = (r: typeof box): Rect => ({ left: r.x - box.x, top: r.y - box.y, width: r.width, height: r.height });
    setWipe({ from, to, width: box.width, choice: i, row: rel(row), button: rel(button), fill: { left, top: insets.top + size.screenTop + (size.touch - size.progress) / 2, width: Math.max(0, fill), height: size.progress } });
    if (from === to) return;
    sweep.setValue(still ? 1 : 0);
    Animated.timing(sweep, { toValue: 1, duration: WIPE_DURATION, easing: boardEase, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setWipe((w) => (w?.to === bootedAccent ? undefined : w && { ...w, from: w.to }));
    });
  };

  const shown = wipe && choices[wipe.choice];
  const layer = (accent: Accent) =>
    shown && wipe && <AccentLayer palette={accents[accent]} wipe={wipe} label={shown.label} icon={shown.icon} button={t('common:actions.continue')} />;
  return (
    <View ref={root} style={styles.choiceRoot}>
      <Screen
        back={back}
        progress={progress}
        footer={
          <View ref={footer}>
            <Button label={t('common:actions.continue')} disabled={!chosen} onPress={() => chosen && save(chosen)} />
          </View>
        }
      >
        <ScreenTitle title={title} subtitle={subtitle} />
        <View style={{ gap }}>
          {choices.map((choice, i) => (
            <Rise key={choice.value} delay={i * RISE.stagger}>
              <View
                ref={(v) => {
                  rows.current[i] = v;
                }}
              >
                <OptionRow
                  icon={choice.icon}
                  label={choice.label}
                  description={choice.description}
                  height={height}
                  selected={chosen === choice.value}
                  onPress={() => pick(choice, i)}
                />
              </View>
            </Rise>
          ))}
        </View>
      </Screen>
      {wipe && (
        <View style={styles.wipe} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {wipe.from !== bootedAccent && layer(wipe.from)}
          {/* Revealed from the right edge: the clip slides in from the right, its content slides back. */}
          <Animated.View style={[styles.wipeClip, { transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [wipe.width, 0] }) }] }]}>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-wipe.width, 0] }) }] }]}>
              {layer(wipe.to)}
            </Animated.View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}

/** The colour sweep of board 02: 500 ms, ease-out, right to left (D148, f104). */
const WIPE_DURATION = 500;
/** Half the width of the 28-point mark at the height of the bar: the fill's end it hides. */
const FILL_UNDER_MARK = 8;

type Rect = { left: number; top: number; width: number; height: number };
type Wipe = { from: Accent; to: Accent; width: number; choice: number; row: Rect; button: Rect; fill: Rect };

/** The accent-coloured parts of board 02 in one look, drawn over the screen where they stand: the
 * progress fill, the selected row with its check, and "Devam et" (copies of OptionRow and Button). */
function AccentLayer({ palette, wipe, label, icon, button }: { palette: (typeof accents)[Accent]; wipe: Wipe; label: string; icon: IconName; button: string }) {
  return (
    <>
      <View style={[styles.wipeFill, wipe.fill, { backgroundColor: palette.accent }]} />
      <View style={[styles.wipeRowBack, wipe.row]}>
        <View style={[styles.wipeRow, { borderColor: palette.selectedLine, backgroundColor: palette.selected }]}>
          <View style={styles.wipeIcon}>
            <Icon name={icon} color={palette.accentInk} size={size.icon} />
          </View>
          <Text style={[typography.optionSelected, styles.wipeLabel]}>{label}</Text>
          <Grow style={[styles.wipeTick, { backgroundColor: palette.accent }]}>
            <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
          </Grow>
        </View>
      </View>
      <View style={[styles.wipeButton, wipe.button, { backgroundColor: palette.accent }]}>
        <Text style={[typography.button, styles.wipeButtonText]}>{button}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  wheel: { height: WHEEL_ROW * WHEEL_ROWS },
  wheelContent: { paddingVertical: WHEEL_ROW * 2 },
  wheelRow: { height: WHEEL_ROW, alignItems: 'center', justifyContent: 'center' },
  wheelFrame: { height: WHEEL_ROW * WHEEL_ROWS },
  // Board 04: a white band 44 high at 88, radius 12, with the card shadow.
  band: { position: 'absolute', left: 0, right: 0, top: WHEEL_ROW * 2, height: WHEEL_ROW, borderRadius: radius.thumb, backgroundColor: colors.card, ...cardShadow },
  wheelColumns: { flexDirection: 'row', gap: space.md },
  ruler: { height: RULER_HEIGHT, marginHorizontal: -size.screenSide, overflow: 'hidden' },
  segment: { width: SEGMENT * TICK_GAP, height: RULER_HEIGHT },
  tick: { position: 'absolute', width: TICK_WIDTH, borderRadius: TICK_WIDTH / 2, backgroundColor: colors.lineStrong },
  shade: { position: 'absolute', top: 0, height: TICK_BOTTOM, backgroundColor: colors.selected },
  rulerLine: { position: 'absolute', top: 0, width: 3, height: 64, borderRadius: 1.5, backgroundColor: colors.accent },
  weight: { fontFamily: fontFamily[700], fontSize: 44, lineHeight: 44, letterSpacing: -1.32, color: colors.text },
  weightUnit: { fontFamily: fontFamily[600], fontSize: 22, letterSpacing: 0, color: colors.textMuted },
  drawClip: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  chartCard: { gap: space.xl, paddingVertical: space.x3, borderRadius: radius.card, backgroundColor: colors.card, overflow: 'hidden', ...cardShadow },
  ringFaint: { opacity: 0.55 },
  ringInside: { position: 'absolute', top: 16, left: 16, right: 16, bottom: 16, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  choiceRoot: { flex: 1 },
  wipe: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  wipeClip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  wipeFill: { position: 'absolute', borderRadius: radius.pill },
  // OptionRow's selected icon row (board 02), opaque: the canvas under the tint.
  wipeRowBack: { position: 'absolute', borderRadius: radius.control, backgroundColor: colors.canvas },
  wipeRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingVertical: space.md, paddingLeft: space.ml, paddingRight: space.xxl, borderWidth: size.borderSelected, borderRadius: radius.control },
  wipeIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  wipeLabel: { flex: 1, color: colors.text },
  wipeTick: { width: size.radio, height: size.radio, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  // Button's primary look.
  wipeButton: { position: 'absolute', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxl, borderRadius: radius.control },
  wipeButtonText: { textAlign: 'center', color: colors.onAccent },
});
