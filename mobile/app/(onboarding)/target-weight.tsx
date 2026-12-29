import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { NumberStepper } from '@/components/TextField';
import { formatNumber } from '@/lib/format';
import { formatTrimmed, inCase, targetRange } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { bmi, minimumTargetKg10, PARAMS } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Upper end of the healthy body mass index range, shown on the board; no rule uses it. */
const HEALTHY_BMI_MAX = 24.9;
/** A new target starts 5 kg from the current weight. */
const START_DISTANCE_KG10 = 50;

/** Board 08 HedefKilo: the kilos to go and the body mass index change; a target under a body mass
 * index of 18.5 is refused with the reason (FR-006, story 1 #3). */
export default function TargetWeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('target-weight');
  const [draft, setDraft] = useState<number>();
  const goal = answers.goal === 'gain' ? 'gain' : 'lose';
  const weight = answers.weightKg10 ?? 0;
  const height = answers.heightCm ?? 0;
  const lowest = minimumTargetKg10(height);
  const range = targetRange(goal, weight);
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
        <NumberStepper
          value={target / 10}
          onChange={(value) => setDraft(Math.round(value * 10))}
          step={0.5}
          min={range.min / 10}
          max={range.max / 10}
          decimals={1}
          unit={t('units.kg')}
          lang={lang}
          label={t('target.label')}
          decreaseLabel={t('target.decrease')}
          increaseLabel={t('target.increase')}
        />
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{title}</Text>
          <Text style={styles.cardText}>{text}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 32 },
  card: {
    gap: space.sm,
    padding: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  // Board 08: 18/1.25/700, −0.01 em; 14/1.5/400.
  cardTitle: { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 22.5, letterSpacing: -0.18, color: colors.text },
  cardText: { ...typography.bodySmall, lineHeight: 21, color: colors.textMuted },
  accent: { color: colors.accentInk },
});
