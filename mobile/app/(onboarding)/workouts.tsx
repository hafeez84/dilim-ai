import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import type { Workouts } from '@/lib/rules';
import { space } from '@/theme/tokens';

const choices: readonly Workouts[] = ['0-2', '3-5', '6+'];

/** Board 03 Spor. */
export default function WorkoutsScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance } = useQuestion('workouts');
  const [picked, setPicked] = useState<Workouts>();
  const workouts = picked ?? answers.workouts;
  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} disabled={!workouts} onPress={() => workouts && advance({ workouts })} />}
    >
      <ScreenTitle title={t('workouts.title')} subtitle={t('workouts.subtitle')} />
      <View style={styles.options}>
        {choices.map((choice) => (
          <OptionRow
            key={choice}
            label={t(`workouts.${choice}.label`)}
            description={t(`workouts.${choice}.description`)}
            selected={workouts === choice}
            onPress={() => setPicked(choice)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.ml },
});
