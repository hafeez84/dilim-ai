import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import type { Goal } from '@/lib/rules';
import { space } from '@/theme/tokens';

const choices: readonly Goal[] = ['lose', 'keep', 'gain'];

/** Board 07 Hedef. "Kilomu korumak" skips the target weight and the pace (FR-001, story 1 #11). */
export default function GoalScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance } = useQuestion('goal');
  const [picked, setPicked] = useState<Goal>();
  const goal = picked ?? answers.goal;
  // A target and pace chosen for another goal do not carry over.
  const save = (g: Goal) => advance(g === answers.goal ? { goal: g } : { goal: g, targetKg10: undefined, pace: undefined });
  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} disabled={!goal} onPress={() => goal && save(goal)} />}
    >
      <ScreenTitle title={t('goal.title')} subtitle={t('goal.subtitle')} />
      <View style={styles.options}>
        {choices.map((choice) => (
          <OptionRow key={choice} label={t(`goal.${choice}`)} selected={goal === choice} onPress={() => setPicked(choice)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.ml },
});
