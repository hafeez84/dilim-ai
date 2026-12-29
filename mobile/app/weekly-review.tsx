// Board 36 HaftalikDegerlendirme: the dietitian's stored review of last week (Monday to Sunday,
// written by the `review` function after the week's first weigh-in), with its adherence figure.
// While the row is not there yet the screen says the review is being prepared and looks again
// every few seconds. Board 108 (FR-177, T100): when the user leaves a review that shows progress
// (either button, the close button or the back gesture), the store's own rating request is asked
// for, at most once in 90 days; nothing else ever asks (FR-176).
// Development only: `?preset=board` shows the board's review, `?preset=preparing` the wait.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatNumber, formatWeight } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { lastWeekStart, loadJourney, loadReview, markRatingPrompted, useFocusLoad, weekRange, type WeeklyReview } from '@/lib/progress';
import { ratingDue } from '@/lib/progressView';
import { addDays, adherence, PARAMS } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 36's sizes that the tokens do not have.
const GAP = 14;
const POLL_MS = 3000;
/** About two minutes; a later visit looks again. */
const POLLS = 40;
const title = { fontFamily: fontFamily[700], fontSize: 26, lineHeight: 29.9, letterSpacing: -0.52 };
const goalText = { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 23.4, letterSpacing: -0.18 };
const rowText = { ...typography.bodySmallStrong, lineHeight: 19.6 };
const DOT = 8;

const board: WeeklyReview = {
  week_start: '2026-12-21',
  weight_change_kg: -0.6,
  avg_kcal: 2010,
  meals_on_plan: 23,
  meals_planned: 28,
  went_well: ['Kahvaltıyı hiç atlamadın.', "28 öğünün 23'ünde önerilen kadar yedin."],
  struggled: ['Akşam yemeklerinde 3 kez bütçeyi aştın.'],
  goal: 'Akşam tabağını çekmeden yemeğe başlama.',
};

// dismissTo pops back to the tabs (navigate would push a second copy of them on top).
const toProgress = () => router.dismissTo('/(tabs)/progress');

export default function WeeklyReviewScreen() {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const userId = useSession().session?.user.id;
  const params = useLocalSearchParams<{ preset?: string }>();
  const preset = __DEV__ && (params.preset === 'board' || params.preset === 'preparing') ? params.preset : undefined;
  const journey = useFocusLoad(loadJourney);
  const focused = useIsFocused();
  const [review, setReview] = useState<WeeklyReview | null>(preset === 'board' ? board : null);

  const weekStart = preset ? board.week_start : journey ? lastWeekStart(journey.today) : null;

  // The stored review, or wait for it: the weigh-in has just asked the server to write it.
  useEffect(() => {
    if (preset || !weekStart || !focused) return;
    let current = true;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      loadReview(weekStart)
        .then((found) => {
          if (!current) return;
          setReview(found);
          if (!found && ++polls < POLLS) timer = setTimeout(look, POLL_MS);
        })
        .catch(() => undefined); // no connection: the wait stays on screen
    };
    look();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [preset, weekStart, focused]);

  // FR-177: on leaving a read review with progress, at most every 90 days; the moment is recorded.
  // A stack screen unmounts only when it is removed (a button, the close button, the back
  // gesture), so the request opens once, over the screen the user goes to.
  const due =
    !preset &&
    review !== null &&
    journey !== null &&
    ratingDue({
      promptedAt: journey.ratingPromptedAt,
      now: new Date(),
      weightChangeKg: review.weight_change_kg,
      deficitKcal: journey.active.deficitKcal,
      intervalDays: PARAMS.ratingIntervalDays,
    });
  const leaving = useRef({ due: false, userId: '' });
  useEffect(() => {
    leaving.current = { due, userId: userId ?? '' };
  }, [due, userId]);
  useEffect(() => {
    const state = leaving;
    return () => {
      const { due: ask, userId: id } = state.current;
      if (!ask || !id) return;
      void (async () => {
        if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return;
        await StoreReview.requestReview();
        await markRatingPrompted(id);
      })().catch(() => undefined);
    };
  }, []);

  const close = { label: t('close'), onPress: toProgress, icon: 'close' as const };
  const footer = (
    <View style={styles.actions}>
      <Button label={t('review.menu')} onPress={() => router.dismissTo('/(tabs)/menu')} />
      <Button label={t('review.progress')} variant="text" onPress={toProgress} />
    </View>
  );
  if (!weekStart) return <Screen back={close} headerGap={GAP} footer={footer}>{null}</Screen>;

  const change = review?.weight_change_kg ?? null;
  const units = journey?.units ?? 'metric';
  const losing = (journey?.active.deficitKcal ?? 1) >= 0;
  const towardGoal = change !== null && (losing ? change < 0 : change > 0);
  // The percentage is rules.ts's adherence over the stored counts (23 of 28 → 82).
  const percent = review
    ? adherence(Array.from({ length: review.meals_planned }, (_, i) => ({ eatenKcal: i < review.meals_on_plan ? 0 : null, advisedKcal: null, budgetKcal: 0 }))).percent
    : 0;

  return (
    <Screen back={close} headerGap={GAP} footer={footer}>
      <View style={styles.blocks}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {t('review.title')}
          </Text>
          <Text style={styles.week}>{t('review.week', { range: weekRange(weekStart, addDays(weekStart, 6), lang) })}</Text>
        </View>

        {!review ? (
          <View style={styles.preparing} accessible accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.accentInk} />
            <Text style={styles.preparingText}>{t('review.preparing')}</Text>
          </View>
        ) : (
          <>
            <View style={styles.stats}>
              <Stat
                value={change === null ? '–' : `${change > 0 ? '+' : change < 0 ? '-' : ''}${formatWeight(Math.round(Math.abs(change) * 10), units, lang)}`}
                label={t('review.weight')}
                accent={towardGoal}
              />
              <Stat value={review.avg_kcal === null ? '–' : formatNumber(review.avg_kcal, lang)} label={t('review.avg')} />
              <Stat value={t('review.percent', { value: formatNumber(percent, lang) })} label={t('review.adherence')} />
            </View>

            {review.went_well.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle} accessibilityRole="header">
                  {t('review.wentWell')}
                </Text>
                {review.went_well.map((line) => (
                  <View key={line} style={styles.row}>
                    <View style={styles.check}>
                      <Icon name="check" color={colors.accentInk} size={18} strokeWidth={2.5} />
                    </View>
                    <Text style={styles.rowText}>{line}</Text>
                  </View>
                ))}
              </View>
            )}

            {review.struggled.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle} accessibilityRole="header">
                  {t('review.struggled')}
                </Text>
                {review.struggled.map((line) => (
                  <View key={line} style={styles.row}>
                    <View style={styles.dot} />
                    <Text style={styles.rowText}>{line}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.goal}>
              <Text style={styles.goalLabel}>{t('review.goal')}</Text>
              <Text style={styles.goalText}>{review.goal}</Text>
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function Stat({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <View style={styles.stat} accessible>
      <Text style={[styles.statValue, accent && styles.accent]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  head: { gap: space.sm },
  title: { ...title, color: colors.text },
  week: { ...typography.bodySmall, color: colors.textMuted },
  preparing: { alignItems: 'center', gap: space.lg, paddingVertical: space.x5 },
  preparingText: { ...typography.bodySmall, textAlign: 'center', color: colors.textMuted },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, gap: 3, padding: space.lg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, backgroundColor: colors.card },
  statValue: { ...typography.stat, color: colors.text },
  statLabel: { ...typography.caption, color: colors.textMuted },
  accent: { color: colors.accentInk },
  card: { gap: space.ml, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  cardTitle: { ...typography.noteStrong, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.ml },
  check: { marginTop: 1 },
  dot: { width: DOT, height: DOT, marginTop: space.sm, marginHorizontal: 5, borderRadius: radius.pill, backgroundColor: colors.carbs },
  rowText: { ...rowText, flexShrink: 1, color: colors.text },
  goal: { gap: space.sm, padding: space.xxl, borderRadius: radius.panel, backgroundColor: colors.accent },
  goalLabel: { ...typography.noteStrong, color: colors.onAccent },
  goalText: { ...goalText, color: colors.onAccent },
  actions: { gap: space.md },
});
