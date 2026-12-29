import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, useAnimatedValue, View } from 'react-native';

import { Button } from '@/components/Button';
import { Character, type CharacterHandle } from '@/components/Character';
import { DailyTarget } from '@/components/DailyTarget';
import { Icon, type IconName } from '@/components/Icon';
import { Enter, Grow } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { formatLongDate, formatNumber } from '@/lib/format';
import { useReduceMotion, useTween } from '@/lib/motion';
import { chosenOption, formatTrimmed, inCase, today } from '@/lib/onboardingFlow';
import { useLang, useOnboarding } from '@/lib/onboardingStore';
import { macros } from '@/lib/rules';
import { burstDots, easeOut, enterDelay, motion } from '@/theme/motion';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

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
  return <PlanReady option={option} />;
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
  const list = keep ? steps.map((s) => ({ icon: 'checkCircle' as const, text: s.text === 'plan.weigh' ? 'plan.weighKeep' : s.text })) : steps;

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
            {keep ? (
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
            {keep
              ? t('plan.keepSummary')
              : t('plan.summary', {
                  plan: t(`plan.names.${option.pace}`),
                  days: number(option.days ?? 0),
                  kg: formatTrimmed(option.weeklyKg ?? 0, lang),
                })}
          </Text>
        </View>
        <DailyTarget label={t('plan.target')} value={number(kcal)} unit={t('units.kcal')} gap={space.xl}>
          <View style={styles.macros}>
            <Macro value={`${number(protein)} ${t('units.g')}`} label={t('plan.protein')} color={colors.proteinInk} />
            <Macro value={`${number(carbs)} ${t('units.g')}`} label={t('plan.carbs')} color={colors.carbsInk} />
            <Macro value={`${number(fat)} ${t('units.g')}`} label={t('plan.fat')} color={colors.fatInk} />
          </View>
        </DailyTarget>
        <View style={styles.list}>
          <Text style={styles.listTitle} accessibilityRole="header">
            {t(keep ? 'plan.howKeep' : 'plan.how')}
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
