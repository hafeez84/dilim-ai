import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Rise, Ruler, WEIGHT_RANGE, WeightValue } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { formatTrimmed, inCase, targetRange } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { bmi, minimumTargetKg10, PARAMS } from '@/lib/rules';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Upper end of the healthy body mass index range, shown on the board; no rule uses it. */
const HEALTHY_BMI_MAX = 24.9;
/** A new target starts 5 kg from the current weight. */
const START_DISTANCE_KG10 = 50;

/** Board 08 HedefKilo: a ruler shaded between the target and the current weight, the kilos to go and the body mass index change; a target under a body mass
 * index of 18.5 is refused with the reason (FR-006, story 1 #3). */
export default function TargetWeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('target-weight');
  const [draft, setDraft] = useState<number>();
  const goal = answers.goal === 'gain' ? 'gain' : 'lose';
  const weight = answers.weightKg10 ?? 0;
  const height = answers.heightCm ?? 0;
  const lowest = minimumTargetKg10(height);
  const allowed = targetRange(goal, weight);
  const range = { min: Math.max(allowed.min, WEIGHT_RANGE.min), max: Math.min(allowed.max, WEIGHT_RANGE.max) };
  const start = goal === 'gain' ? weight + START_DISTANCE_KG10 : Math.max(weight - START_DISTANCE_KG10, Math.ceil(lowest / 5) * 5);
  const target = Math.min(range.max, Math.max(range.min, draft ?? answers.targetKg10 ?? start));

  const kg = (kg10: number) => formatTrimmed(kg10 / 10, lang);
  const oneDecimal = (n: number) => formatNumber(n, lang, 1);
  const tooLow = target < lowest;
  const near = Math.abs(weight - target) < PARAMS.minPlanDistanceKg10;

  let title: ReactNode;
  let text: string;
  if (tooLow) {
    title = t('target.tooLowTitle');
    text = t('target.tooLow', { bmi: oneDecimal(bmi(target, height)), low: oneDecimal(PARAMS.minTargetBmi), min: oneDecimal(lowest / 10) });
  } else if (near) {
    title = t('target.nearTitle');
    text = t('target.near', { kg: kg(PARAMS.minPlanDistanceKg10) });
  } else {
    title = (
      <Trans t={t} i18nKey={`target.${goal}`} values={{ kg: kg(Math.abs(weight - target)) }} components={{ hl: <Text style={styles.accent} /> }} />
    );
    text = t(goal === 'gain' ? 'target.bmiUp' : 'target.bmiDown', {
      from: inCase(oneDecimal(bmi(weight, height)), 'ablative', lang),
      to: inCase(oneDecimal(bmi(target, height)), 'dative', lang),
      low: oneDecimal(PARAMS.minTargetBmi),
      high: oneDecimal(HEALTHY_BMI_MAX),
    });
  }

  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} disabled={tooLow} onPress={() => advance({ targetKg10: target })} />}
    >
      <ScreenTitle title={t('target.title')} subtitle={t('target.subtitle', { weight: oneDecimal(weight / 10) })} />
      <View style={styles.block}>
        <View style={styles.picker}>
          <Text style={styles.label}>{t(`goal.${goal}`)}</Text>
          <Rise>
            <WeightValue value={oneDecimal(target / 10)} unit={t('units.kg')} />
          </Rise>
          <View style={styles.ruler}>
            <Ruler
              value={target}
              min={range.min}
              max={range.max}
              onChange={setDraft}
              shade={{ from: Math.min(target, weight), to: Math.max(target, weight) }}
              label={t('target.label')}
              valueText={`${oneDecimal(target / 10)} ${t('units.kg')}`}
            />
          </View>
        </View>
        <Rise delay={200} style={styles.card}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardText}>{text}</Text>
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.x5 },
  picker: { alignItems: 'center', gap: space.xl },
  label: { ...typography.bodyStrong, lineHeight: 21, color: colors.textMuted },
  ruler: { marginTop: space.ml, alignSelf: 'stretch' },
  card: { gap: space.sm, padding: space.xxl, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  // Board 08: 17/1.3/700; 13/1.5/400.
  cardTitle: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 22.1, color: colors.text },
  cardText: { ...typography.note, lineHeight: 19.5, color: colors.textSoft },
  accent: { color: colors.accentInk },
});
