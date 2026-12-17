import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionGrid, OptionRow, OptionTile } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { config } from '@/lib/config';
import { useQuestion } from '@/lib/onboardingStore';
import type { HealthCondition } from '@/lib/rules';
import { colors, radius, space, typography } from '@/theme/tokens';

const conditions: readonly HealthCondition[] = [
  'diabetes',
  'hypertension',
  'heart_kidney',
  'thyroid',
  'pregnancy_breastfeeding',
  'eating_disorder_history',
];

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
        <OptionGrid>
          {conditions.map((c) => (
            <OptionTile key={c} label={t(`health.conditions.${c}`)} selected={chosen?.includes(c) ?? false} onPress={() => toggle(c)} />
          ))}
        </OptionGrid>
        <OptionRow label={t('health.none')} selected={chosen?.length === 0} onPress={() => setDraft([])} multiple />
        <View style={styles.noteBox}>
          <Text style={styles.note}>{t('health.note', { product: config.productName })}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.ml },
  // Board 09: 13/1.5/400 in a bordered box, 4 points further from the options than they are apart.
  noteBox: {
    marginTop: space.xs,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  note: { ...typography.note, lineHeight: 19.5, color: colors.dialogText },
});
