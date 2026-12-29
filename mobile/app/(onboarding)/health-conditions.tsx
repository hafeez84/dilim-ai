import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import type { IconName } from '@/components/Icon';
import { Rise, RISE } from '@/components/Onboarding';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { config } from '@/lib/config';
import { useQuestion } from '@/lib/onboardingStore';
import type { HealthCondition } from '@/lib/rules';
import { cardShadow, colors, radius, space, typography } from '@/theme/tokens';

const conditions: readonly { value: HealthCondition; icon: IconName }[] = [
  { value: 'diabetes', icon: 'drop' },
  { value: 'hypertension', icon: 'pulse' },
  { value: 'heart_kidney', icon: 'heart' },
  { value: 'thyroid', icon: 'pill' },
  { value: 'pregnancy_breastfeeding', icon: 'pregnant' },
  { value: 'eating_disorder_history', icon: 'bowl' },
];
/** Board 09: rows 52 high, 8 apart, square checks. */
const ROW = 52;

/** Board 09 SaglikDurumu. Several can be chosen; "Hiçbiri" clears them. Nothing is preselected:
 * the answer switches restricted mode on or off (FR-007). */
export default function HealthConditionsScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance } = useQuestion('health-conditions');
  const [draft, setDraft] = useState<HealthCondition[]>();
  const chosen = draft ?? answers.healthConditions;
  const toggle = (c: HealthCondition) => {
    const list = chosen ?? [];
    setDraft(list.includes(c) ? list.filter((x) => x !== c) : [...list, c]);
  };
  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <Button
          label={t('common:actions.continue')}
          disabled={chosen === undefined}
          onPress={() => chosen && advance({ healthConditions: chosen })}
        />
      }
    >
      <ScreenTitle title={t('health.title')} subtitle={t('health.subtitle')} />
      <View style={styles.options}>
        {conditions.map(({ value, icon }, i) => (
          <Rise key={value} delay={i * RISE.stagger}>
            <OptionRow
              icon={icon}
              label={t(`health.conditions.${value}`)}
              selected={chosen?.includes(value) ?? false}
              onPress={() => toggle(value)}
              height={ROW}
              multiple
              square
            />
          </Rise>
        ))}
        <Rise delay={conditions.length * RISE.stagger}>
          <OptionRow icon="checkCircle" label={t('health.none')} selected={chosen?.length === 0} onPress={() => setDraft([])} height={ROW} multiple square />
        </Rise>
        <Rise delay={(conditions.length + 1) * RISE.stagger} style={styles.noteBox}>
          <Text style={styles.note}>{t('health.note', { product: config.productName })}</Text>
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.md },
  // Board 09: 12/1.5/400 on white, radius 14, padding 12 14.
  noteBox: { paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: radius.controlSmall, backgroundColor: colors.card, ...cardShadow },
  note: { ...typography.fine, color: colors.textSoft },
});
