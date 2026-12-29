// Board 93 HedefTamam: a weigh-in at or past the target switched the plan to keeping the weight
// (FR-066, done by the weigh-in function). The figures are the stored plan's and the weigh-ins'.
import { router } from 'expo-router';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatNumber, formatWeight } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { loadJourney, onDay, useFocusLoad, type Journey } from '@/lib/progress';
import { daysBetween } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 93's sizes that the tokens do not have.
/** The board starts 32 points down; Screen gives 16. */
const EXTRA_TOP = 16;
const PILL_PADDING_Y = 3;
const headline = { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 34.5, letterSpacing: -0.6 };
const kcalFigure = { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 35.2, letterSpacing: -0.64 };
const macroValue = { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 21.6 };
const CARD_PADDING = 18;
const TILE_PADDING = { paddingVertical: space.ml, paddingHorizontal: space.lg };

export default function TargetReachedScreen() {
  const journey = useFocusLoad(loadJourney);
  if (!journey) return <Screen>{null}</Screen>;
  return <TargetReached journey={journey} />;
}

function TargetReached({ journey }: { journey: Journey }) {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const start = journey.weighIns[0];
  const latest = journey.weighIns[journey.weighIns.length - 1];
  if (!start || !latest) return <Screen>{null}</Screen>;
  const plan = journey.active;
  const units = journey.units;
  const macros = [
    { key: 'protein', grams: plan.protein, color: colors.proteinInk },
    { key: 'carbs', grams: plan.carbs, color: colors.carbsInk },
    { key: 'fat', grams: plan.fat, color: colors.fatInk },
  ] as const;

  return (
    <Screen
      footer={
        <View style={styles.actions}>
          <Button label={t('target.keep')} onPress={() => router.dismissTo('/')} />
          {/* Board 08's question from the profile, saved through plan-update; Today opens after it. */}
          <Button label={t('target.newGoal')} variant="secondary" onPress={() => router.push('/profile/personal?edit=target&from=target-reached')} />
        </View>
      }
    >
      <View style={styles.blocks}>
        <View style={styles.head}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{t('target.badge')}</Text>
          </View>
          <Text style={styles.headline} accessibilityRole="header">
            <Trans
              t={t}
              i18nKey={latest.weightKg10 <= start.weightKg10 ? 'target.lost' : 'target.gained'}
              values={{ kg: formatWeight(latest.weightKg10, units, lang), change: formatWeight(Math.abs(start.weightKg10 - latest.weightKg10), units, lang, true) }}
              components={{ hl: <Text style={styles.accent} /> }}
            />
          </Text>
          <Text style={styles.started}>
            {t('target.started', { date: onDay(start.date, lang), kg: formatWeight(start.weightKg10, units, lang), days: daysBetween(start.date, latest.date) })}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.kcalRow}>
            <Text style={styles.kcalLabel}>{t('target.newTarget')}</Text>
            <Text style={styles.kcal}>
              {formatNumber(plan.targetKcal, lang)} <Text style={styles.kcalUnit}>{t('target.kcal')}</Text>
            </Text>
          </View>
          <View style={styles.macros}>
            {macros.map((m) => (
              <View key={m.key} style={styles.tile}>
                <Text style={[styles.macroValue, { color: m.color }]}>{t('target.grams', { value: formatNumber(m.grams, lang) })}</Text>
                <Text style={styles.macroLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {t(`target.${m.key}`)}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.note}>{t('target.keepNote')}</Text>
        </View>

        <View style={styles.next}>
          <Text style={styles.nextTitle} accessibilityRole="header">
            {t('target.next.title')}
          </Text>
          {(['advice', 'menu', 'weigh'] as const).map((key) => (
            <View key={key} style={styles.nextRow}>
              <Icon name="checkCircle" color={colors.accentInk} size={22} />
              <Text style={styles.nextText}>{t(`target.next.${key}`)}</Text>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.x3, paddingTop: EXTRA_TOP },
  head: { gap: space.ml },
  pill: { alignSelf: 'flex-start', paddingVertical: PILL_PADDING_Y, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  pillText: { ...typography.label, color: colors.onAccent },
  headline: { ...headline, color: colors.text },
  accent: { color: colors.accentInk },
  started: { ...typography.bodySmall, lineHeight: 21, color: colors.textMuted },
  card: { gap: space.xl, padding: CARD_PADDING, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  kcalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  kcalLabel: { ...typography.bodySmallStrong, lineHeight: 19.6, color: colors.textMuted },
  kcal: { ...kcalFigure, color: colors.text },
  kcalUnit: { fontFamily: fontFamily[600], fontSize: 16, letterSpacing: 0, color: colors.textMuted },
  macros: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, gap: space.xxs, ...TILE_PADDING, borderRadius: radius.controlSmall, backgroundColor: colors.canvas },
  macroValue,
  macroLabel: { ...typography.caption, color: colors.textMuted },
  note: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  next: { gap: space.xl },
  nextTitle: { ...typography.bodyStrong, fontFamily: fontFamily[600], lineHeight: 21, color: colors.text },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  nextText: { ...typography.body, lineHeight: 21, flexShrink: 1, color: colors.text },
  actions: { gap: space.md },
});

