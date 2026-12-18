import { router } from 'expo-router';
import { useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { DailyTarget } from '@/components/DailyTarget';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatLongDate, formatNumber } from '@/lib/format';
import { chosenOption, formatTrimmed, inCase, today } from '@/lib/onboardingFlow';
import { useLang, useOnboarding } from '@/lib/onboardingStore';
import { macros } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Board 18 starts 16 points lower than the question boards (32 instead of 16), having no header. */
const EXTRA_TOP = 16;
const steps: readonly { icon: IconName; text: string }[] = [
  { icon: 'camera', text: 'plan.photo' },
  { icon: 'check', text: 'plan.portion' },
  { icon: 'calendar', text: 'plan.menu' },
  { icon: 'chart', text: 'plan.weigh' },
];

/** Board 18 PlanHazir, and board 89 PlanHazirKoru for a plan that keeps the weight. Computed on
 * the phone from the answers (Principle I); the account screen saves it. */
export default function PlanReadyScreen() {
  const { t } = useTranslation('onboarding');
  const lang = useLang();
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

  const keep = option.pace === 'keep';
  const weight = answers.weightKg10 ?? 0;
  const target = answers.targetKg10 ?? weight;
  const { protein, carbs, fat } = macros(option.kcal, (keep ? weight : target) / 10, answers.healthConditions);
  const number = (n: number) => formatNumber(n, lang);
  const highlight = { hl: <Text style={styles.accent} /> };
  const list = keep ? steps.map((s) => ({ icon: 'checkCircle' as const, text: s.text === 'plan.weigh' ? 'plan.weighKeep' : s.text })) : steps;

  return (
    <Screen footer={<Button label={t('plan.start')} onPress={() => router.push('/(auth)/sign-up')} />}>
      <View style={styles.block}>
        <View style={styles.head}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('plan.ready')}</Text>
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
        <DailyTarget label={t('plan.target')} value={number(option.kcal)} unit={t('units.kcal')} gap={space.xl}>
          <View style={styles.macros}>
            <Macro value={`${number(protein)} ${t('units.g')}`} label={t('plan.protein')} color={colors.protein} />
            <Macro value={`${number(carbs)} ${t('units.g')}`} label={t('plan.carbs')} color={colors.carbs} />
            <Macro value={`${number(fat)} ${t('units.g')}`} label={t('plan.fat')} color={colors.fat} />
          </View>
        </DailyTarget>
        <View style={styles.list}>
          <Text style={styles.listTitle} accessibilityRole="header">
            {t(keep ? 'plan.howKeep' : 'plan.how')}
          </Text>
          {list.map((item) => (
            <View key={item.text} style={styles.item}>
              <Icon name={item.icon} color={colors.accent} size={22} />
              <Text style={styles.itemText}>{t(item.text)}</Text>
            </View>
          ))}
        </View>
      </View>
    </Screen>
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
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  badgeText: { ...typography.label, color: colors.onAccent },
  // Board 18: 30/1.15/700, −0.02 em.
  title: { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 34.5, letterSpacing: -0.6, color: colors.text },
  accent: { color: colors.accent },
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
