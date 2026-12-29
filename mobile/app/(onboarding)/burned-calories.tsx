import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useTween } from '@/lib/motion';
import { chosenOption, today } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { exerciseKcal, type ExerciseKind } from '@/lib/rules';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** The board's example day: a moderate walk of 30 minutes and moderate weights of 45; the calories
 * are the rules' for the user's weight (D89: steps add nothing). */
const EXAMPLE: readonly { kind: ExerciseKind; icon: IconName; minutes: number }[] = [
  { kind: 'walk', icon: 'walk', minutes: 30 },
  { kind: 'weights', icon: 'dumbbell', minutes: 45 },
];
/** The new daily target counts up 600 ms after arrival (board 150). */
const COUNT_DELAY = 600;

/** Board 150 YakilanKalori: "Evet" sets profiles.add_burned (D89) with the plan; both answers go on
 * to board 14. */
export default function BurnedCaloriesScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('burned-calories');
  const weight = answers.weightKg10 ?? 0;
  const rows = EXAMPLE.map((e) => ({ ...e, kcal: exerciseKcal(e.kind, 'moderate', e.minutes, weight) }));
  const added = rows.reduce((sum, r) => sum + r.kcal, 0);
  const daily = chosenOption(answers, today())?.kcal ?? 0;
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    const start = setTimeout(() => setCounting(true), COUNT_DELAY);
    return () => clearTimeout(start);
  }, []);
  // A display moving from the plan's target to the target with the example added.
  const shown = Math.round(useTween(counting ? daily + added : daily, daily));
  const number = (n: number) => formatNumber(n, lang);
  const plus = (kcal: number) => t('burned.plus', { kcal: number(kcal) });
  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <View style={styles.actions}>
          <Button label={t('answers.yes')} onPress={() => advance({ addBurned: true })} />
          <Button label={t('answers.no')} variant="text" onPress={() => advance({ addBurned: false })} />
        </View>
      }
    >
      <ScreenTitle title={t('burned.title')} subtitle={t('burned.subtitle')} />
      <View style={styles.block}>
        <View style={styles.card}>
          {rows.map((r, i) => (
            <Rise key={r.kind} delay={i * 80} style={styles.row}>
              <View style={styles.icon}>
                <Icon name={r.icon} color={colors.text} size={18} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{t(`burned.${r.kind}`)}</Text>
                <Text style={styles.rowDetail}>{t('burned.detail', { minutes: r.minutes })}</Text>
              </View>
              <Text style={styles.kcal}>{plus(r.kcal)}</Text>
            </Rise>
          ))}
          <Rise delay={rows.length * 80} style={styles.total}>
            <Text style={styles.totalLabel}>{t('burned.total')}</Text>
            <Text style={[styles.kcal, styles.kcalOnSelected]}>{plus(added)}</Text>
          </Rise>
        </View>
        <View style={styles.daily}>
          <Text style={styles.dailyLabel}>{t('burned.daily')}</Text>
          <Text style={styles.before}>{number(daily)}</Text>
          <Icon name="arrowRight" color={colors.accentInk} size={16} />
          <Text style={styles.after}>
            {number(shown)} <Text style={styles.unit}>{t('units.kcal')}</Text>
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  block: { gap: 18 },
  // Board 150: a card 4 16 16, rows 12 apart with a line, the total on the lime tint.
  card: { paddingTop: space.xs, paddingHorizontal: space.xxl, paddingBottom: space.xxl, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { ...typography.itemTitle, fontSize: 15, color: colors.text },
  rowDetail: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  kcal: { fontFamily: fontFamily[700], fontSize: 15, lineHeight: 20, color: colors.accentInk },
  kcalOnSelected: { color: colors.accentInkOnSelected },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg, paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: radius.controlSmall, backgroundColor: colors.selected },
  totalLabel: { ...typography.itemTitle, color: colors.text },
  daily: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space.ml },
  dailyLabel: { ...typography.bodySmall, color: colors.textMuted },
  before: { ...typography.body, fontSize: 16, color: colors.textMuted, textDecorationLine: 'line-through' },
  after: { fontFamily: fontFamily[700], fontSize: 26, lineHeight: 30, letterSpacing: -0.52, color: colors.text },
  unit: { fontFamily: fontFamily[600], fontSize: 14, letterSpacing: 0, color: colors.textMuted },
});
