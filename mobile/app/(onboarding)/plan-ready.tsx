import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Character, type CharacterHandle } from '@/components/Character';
import { DailyTarget } from '@/components/DailyTarget';
import { Icon, type IconName } from '@/components/Icon';
import { Enter, Grow } from '@/components/Motion';
import { ChartCard, ChartDot, DrawIn, Pop, Rise } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import { formatLongDate, formatNumber } from '@/lib/format';
import { useReduceMotion, useTween } from '@/lib/motion';
import { chosenOption, formatTrimmed, inCase, today } from '@/lib/onboardingFlow';
import { useLang, useOnboarding } from '@/lib/onboardingStore';
import { macros } from '@/lib/rules';
import { burstDots, easeOut, enterDelay, motion } from '@/theme/motion';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Board 18 starts 16 points lower than the question boards (32 instead of 16), having no header. */
const EXTRA_TOP = 16;
/** Board 18: the happy character beside the chip. */
const CHARACTER = 56;
const BURST_TONES = [colors.accent, colors.protein, colors.carbs, colors.fat];
const DOTS = burstDots(motion.burst.count);
const steps: readonly { icon: IconName; text: string }[] = [
  { icon: 'camera', text: 'plan.photo' },
  { icon: 'check', text: 'plan.portion' },
  { icon: 'calendar', text: 'plan.menu' },
  { icon: 'chart', text: 'plan.weigh' },
];
/** A list user's steps (D155 (1)): the list is their day, the app reads it, offers swaps, logs what was eaten. */
const listSteps: readonly { icon: IconName; text: string }[] = [
  { icon: 'list', text: 'plan.listCheck' },
  { icon: 'swap', text: 'plan.listSwap' },
  { icon: 'checkCircle', text: 'plan.listEat' },
  { icon: 'chart', text: 'plan.weighKeep' },
];

/** Board 18 PlanHazir, and board 89 PlanHazirKoru for a plan that keeps the weight. Computed on
 * the phone from the answers (Principle I); the account screen saves it. */
export default function PlanReadyScreen() {
  const { answers, set } = useOnboarding();
  const on = today();
  const option = chosenOption(answers, on);
  const shown = option !== undefined;

  // The plan starts on the day it is shown.
  useEffect(() => {
    if (shown && answers.startDate !== on) set({ startDate: on });
  }, [shown, answers.startDate, on, set]);

  // The flow reaches this screen only with every answer (onboardingFlow.ts); a development preset
  // may arrive a moment after the first render.
  if (!option) return null;
  return option.pace === 'keep' ? <PlanReady option={option} /> : <GoalReady option={option} />;
}

/** Board 18's drawing, 348 by 130: from the start weight to the target (a gain runs upwards). */
const W = 348;
const H = 130;
const LOSE = 'M20 22C60 40 110 62 180 80S290 104 322 108';
const GAIN = 'M20 108C60 90 110 68 180 50S290 26 322 22';
const TARGET_BOX = { width: 88, height: 40, radius: 10 };

/** Board 18 PlanHazir for losing or gaining (D141): the check, the goal, the expected progress drawn
 * in, the daily target with its macros counting up to the rules' numbers, and how to get there. */
function GoalReady({ option }: { option: NonNullable<ReturnType<typeof chosenOption>> }) {
  const { t } = useTranslation('onboarding');
  const lang = useLang();
  const { answers } = useOnboarding();
  const on = today();
  const weight = answers.weightKg10 ?? 0;
  const target = answers.targetKg10 ?? weight;
  const gain = target > weight;
  const plan = macros(option.kcal, target / 10, answers.healthConditions);
  const still = useReduceMotion();
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    const start = setTimeout(() => setCounting(true), motion.planReady.start);
    return () => clearTimeout(start);
  }, []);
  const to = (value: number) => (counting || still ? value : 0);
  const kcal = Math.round(useTween(to(option.kcal)));
  const protein = Math.round(useTween(to(plan.protein)));
  const carbs = Math.round(useTween(to(plan.carbs)));
  const fat = Math.round(useTween(to(plan.fat)));
  const number = (n: number) => formatNumber(n, lang);
  const kg = (kg10: number) => `${formatNumber(kg10 / 10, lang, 1)}\u00a0${t('units.kg')}`;
  const date = formatLongDate(option.targetDate ?? on, lang);
  const line = gain ? GAIN : LOSE;
  const drawing = (children: ReactNode) => (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {children}
    </Svg>
  );
  return (
    <Screen
      footer={
        <Enter delay={motion.planReady.start + motion.planReady.button}>
          <Button label={t('plan.start')} onPress={() => router.push('/(auth)/sign-up')} />
        </Enter>
      }
    >
      <View style={styles.goal}>
        <View style={styles.goalHead}>
          <Pop>
            <View style={styles.check}>
              <Icon name="check" color={colors.onAccent} size={20} strokeWidth={2.5} />
            </View>
          </Pop>
          <Text style={styles.goalTitle} accessibilityRole="header">
            <Trans
              t={t}
              i18nKey={gain ? 'plan.goalGain' : 'plan.goalLose'}
              values={{ date: inCase(date, 'dative', lang), kg: formatTrimmed(Math.abs(weight - target) / 10, lang) }}
              components={{ hl: <Text style={styles.accent} /> }}
            />
          </Text>
          <Text style={styles.goalSummary}>
            {t('plan.summary', { plan: t(`plan.names.${option.pace}`), days: number(option.days ?? 0), kg: formatTrimmed(option.weeklyKg ?? 0, lang) })}
          </Text>
        </View>
        <Rise>
          <ChartCard style={styles.chart}>
            <Text style={styles.cardTitle}>{t('plan.progress')}</Text>
            <DrawIn
              height={H}
              area={drawing(
                <>
                  <Defs>
                    <LinearGradient id="readyArea" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={colors.accent} stopOpacity={0.2} />
                      <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Path d={`M0 30H${W}M0 70H${W}`} stroke={colors.line} strokeDasharray="3 5" />
                  <Path d={`M0 110H${W}`} stroke={colors.lineStrong} />
                  <Path d={`${line}V110H20Z`} fill="url(#readyArea)" />
                </>,
              )}
              line={drawing(<Path d={line} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />)}
              marks={
                <>
                  <ChartDot cx={20} cy={gain ? 108 : 22} viewWidth={W} stroke={colors.text} />
                  <ChartDot cx={322} cy={gain ? 22 : 108} viewWidth={W} stroke={colors.accentInk} />
                  <Pop delay={1400} style={[styles.startLabel, { top: gain ? 112 : 6 }]}>
                    <Text style={styles.startText}>{kg(weight)}</Text>
                  </Pop>
                  <Pop delay={1400} style={[styles.targetBox, { top: gain ? 38 : 52 }]}>
                    <Text style={styles.targetLabel}>{t('plan.goalMark')}</Text>
                    <Text style={styles.targetValue}>{kg(target)}</Text>
                  </Pop>
                </>
              }
            />
            <View style={styles.axis}>
              <Text style={styles.axisText}>{t('plan.today')}</Text>
              <Text style={styles.axisText}>{date}</Text>
            </View>
          </ChartCard>
        </Rise>
        <Rise delay={100} style={styles.panel}>
          <View style={styles.dailyRow}>
            <View style={styles.dailyText}>
              <Text style={styles.cardHeading}>{t('plan.daily')}</Text>
              <Text style={styles.dailyNote}>{t('plan.dailyNote')}</Text>
            </View>
            <Text style={styles.dailyValue}>
              {number(kcal)} <Text style={styles.dailyUnit}>{t('units.kcal')}</Text>
            </Text>
          </View>
          <View style={styles.macros}>
            <Macro value={`${number(protein)} ${t('units.g')}`} label={t('plan.protein')} color={colors.proteinInk} />
            <Macro value={`${number(carbs)} ${t('units.g')}`} label={t('plan.carbs')} color={colors.carbsInk} />
            <Macro value={`${number(fat)} ${t('units.g')}`} label={t('plan.fat')} color={colors.fatInk} />
          </View>
        </Rise>
        <Rise delay={200} style={styles.panel}>
          <Text style={styles.cardHeading} accessibilityRole="header">
            {t('plan.how')}
          </Text>
          {steps.map((item) => (
            <View key={item.text} style={styles.item}>
              <Icon name={item.icon} color={colors.accentInk} size={22} />
              <Text style={styles.itemText}>{t(item.text)}</Text>
            </View>
          ))}
        </Rise>
      </View>
    </Screen>
  );
}

/** The screen once the plan is known; its numbers count up to the rules' values (D132). */
function PlanReady({ option }: { option: NonNullable<ReturnType<typeof chosenOption>> }) {
  const { t } = useTranslation('onboarding');
  const lang = useLang();
  const { answers } = useOnboarding();
  const on = today();
  const keep = option.pace === 'keep';
  const weight = answers.weightKg10 ?? 0;
  const target = answers.targetKg10 ?? weight;
  const plan = macros(option.kcal, (keep ? weight : target) / 10, answers.healthConditions);
  // Only a display moving to the rules' numbers: the last frame shows exactly them. The counting
  // starts once the push that opened the screen is over; with Reduce Motion they are there at once.
  const still = useReduceMotion();
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    const start = setTimeout(() => setCounting(true), motion.planReady.start);
    return () => clearTimeout(start);
  }, []);
  const to = (value: number) => (counting || still ? value : 0);
  const kcal = Math.round(useTween(to(option.kcal)));
  const protein = Math.round(useTween(to(plan.protein)));
  const carbs = Math.round(useTween(to(plan.carbs)));
  const fat = Math.round(useTween(to(plan.fat)));
  const number = (n: number) => formatNumber(n, lang);
  const highlight = { hl: <Text style={styles.accent} /> };
  // A list user keeps the weight in the profile, but the day is the dietitian's list: no maintenance target (D155 (1)).
  const listUser = answers.dietitianList === true;
  const list = listUser ? listSteps : keep ? steps.map((s) => ({ icon: 'checkCircle' as const, text: s.text === 'plan.weigh' ? 'plan.weighKeep' : s.text })) : steps;

  return (
    <Screen
      footer={
        <Enter delay={motion.planReady.start + motion.planReady.button}>
          <Button label={t('plan.start')} onPress={() => router.push('/(auth)/sign-up')} />
        </Enter>
      }
    >
      <View style={styles.block}>
        <View style={styles.head}>
          <View style={styles.chipRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t('plan.ready')}</Text>
            </View>
            <Cheering />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {listUser ? (
              <Trans t={t} i18nKey="plan.listTitle" components={highlight} />
            ) : keep ? (
              <Trans t={t} i18nKey="plan.keep" components={highlight} />
            ) : (
              <Trans
                t={t}
                i18nKey={option.deficitKcal > 0 ? 'plan.lose' : 'plan.gain'}
                values={{
                  date: inCase(formatLongDate(option.targetDate ?? on, lang), 'dative', lang),
                  kg: formatTrimmed(Math.abs(weight - target) / 10, lang),
                }}
                components={highlight}
              />
            )}
          </Text>
          <Text style={[styles.summary, keep && styles.summaryKeep]}>
            {listUser
              ? t('plan.listSummary')
              : keep
              ? t('plan.keepSummary')
              : t('plan.summary', {
                  plan: t(`plan.names.${option.pace}`),
                  days: number(option.days ?? 0),
                  kg: formatTrimmed(option.weeklyKg ?? 0, lang),
                })}
          </Text>
        </View>
        {!listUser && (
          <DailyTarget label={t('plan.target')} value={number(kcal)} unit={t('units.kcal')} gap={space.xl}>
            <View style={styles.macros}>
              <Macro value={`${number(protein)} ${t('units.g')}`} label={t('plan.protein')} color={colors.proteinInk} />
              <Macro value={`${number(carbs)} ${t('units.g')}`} label={t('plan.carbs')} color={colors.carbsInk} />
              <Macro value={`${number(fat)} ${t('units.g')}`} label={t('plan.fat')} color={colors.fatInk} />
            </View>
          </DailyTarget>
        )}
        <View style={styles.list}>
          <Text style={styles.listTitle} accessibilityRole="header">
            {t(listUser ? 'plan.listHow' : keep ? 'plan.howKeep' : 'plan.how')}
          </Text>
          {list.map((item, i) => (
            <Enter key={item.text} delay={motion.planReady.start + motion.planReady.rows + enterDelay(i)} style={styles.item}>
              <Icon name={item.icon} color={colors.accentInk} size={22} />
              <Text style={styles.itemText}>{t(item.text)}</Text>
            </Enter>
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** The happy character grows in, hops twice and lets about ten dots burst from it once (D132). */
function Cheering() {
  const still = useReduceMotion();
  const character = useRef<CharacterHandle>(null);
  const burst = useAnimatedValue(0);
  const [bursting, setBursting] = useState(true);
  useEffect(() => {
    if (still) return;
    const hop = setTimeout(() => character.current?.hop(motion.planReady.hops), motion.planReady.start + motion.planReady.hop);
    const animation = Animated.timing(burst, { toValue: 1, duration: motion.burst.duration, delay: motion.planReady.start + motion.planReady.burst, easing: easeOut, useNativeDriver: true });
    // The dots are removed once they have faded (not when the burst is only stopped).
    animation.start(({ finished }) => finished && setBursting(false));
    return () => {
      clearTimeout(hop);
      animation.stop();
    };
  }, [still, burst]);
  const opacity = burst.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Grow delay={motion.planReady.start}>
      {!still && bursting && (
        <View style={styles.burst} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {DOTS.map((dot, i) => (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: BURST_TONES[dot.tone],
                  opacity,
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, dot.x] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, dot.y] }) },
                  ],
                },
              ]}
            />
          ))}
        </View>
      )}
      <Character ref={character} size={CHARACTER} face="happy" />
    </Grow>
  );
}

function Macro({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={styles.macro}>
      <Text style={[styles.macroValue, { color }]}>{value}</Text>
      {/* "Karbonhidrat" just fits the board's cell; iOS measures it a point wider. */}
      <Text style={styles.macroLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Board 18 (D141): 24 from the top, 18 between the blocks.
  goal: { gap: 18, paddingTop: space.md },
  goalHead: { alignItems: 'center', gap: space.ml },
  check: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  goalTitle: { fontFamily: fontFamily[700], fontSize: 26, lineHeight: 31.2, letterSpacing: -0.52, textAlign: 'center', color: colors.text },
  goalSummary: { ...typography.bodySmall, textAlign: 'center', color: colors.textMuted },
  chart: { gap: space.ml, paddingTop: 18, paddingBottom: space.xl },
  cardTitle: { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 21, paddingHorizontal: 18, color: colors.text },
  startLabel: { position: 'absolute', left: `${(34 / W) * 100}%` },
  startText: { ...typography.label, color: colors.text },
  targetBox: { position: 'absolute', left: `${(246 / W) * 100}%`, width: TARGET_BOX.width, height: TARGET_BOX.height, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.accentInk, borderRadius: TARGET_BOX.radius, backgroundColor: colors.card },
  targetLabel: { ...typography.caption, fontSize: 11, lineHeight: 14, color: colors.textMuted },
  targetValue: { fontFamily: fontFamily[700], fontSize: 13, lineHeight: 16, color: colors.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  axisText: { ...typography.caption, color: colors.textMuted },
  panel: { gap: space.lg, padding: 18, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  dailyRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  dailyText: { flexShrink: 1, gap: space.xxs },
  cardHeading: { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 22.4, color: colors.text },
  dailyNote: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  dailyValue: { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 33, letterSpacing: -0.6, color: colors.text },
  dailyUnit: { fontFamily: fontFamily[600], fontSize: 15, letterSpacing: 0, color: colors.textMuted },
  block: { gap: space.x3, paddingTop: EXTRA_TOP },
  head: { gap: space.ml },
  chipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // The dots start at the character's centre, behind it.
  burst: { position: 'absolute', left: CHARACTER / 2, top: CHARACTER / 2, pointerEvents: 'none' },
  dot: { position: 'absolute', width: motion.burst.dot, height: motion.burst.dot, marginLeft: -motion.burst.dot / 2, marginTop: -motion.burst.dot / 2, borderRadius: motion.burst.dot / 2 },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  badgeText: { ...typography.label, color: colors.onAccent },
  // Board 18: 30/1.15/700, −0.02 em.
  title: { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 34.5, letterSpacing: -0.6, color: colors.text },
  accent: { color: colors.accentInk },
  summary: { ...typography.bodySmall, color: colors.textMuted },
  summaryKeep: { lineHeight: 21 },
  macros: { flexDirection: 'row', gap: space.md },
  macro: { flex: 1, gap: space.xxs, paddingVertical: space.ml, paddingHorizontal: space.lg, borderRadius: radius.controlSmall, backgroundColor: colors.canvas },
  macroValue: { ...typography.heading },
  macroLabel: { ...typography.caption, color: colors.textMuted },
  list: { gap: space.xl },
  // Board 18: heading 15/1.4/600, items 15/1.4/400.
  listTitle: { fontFamily: fontFamily[600], fontSize: 15, lineHeight: 21, color: colors.text },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  itemText: { ...typography.body, lineHeight: 21, flexShrink: 1, color: colors.text },
});
