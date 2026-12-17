import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import type { Sex } from '@/lib/rules';
import { space } from '@/theme/tokens';

const choices: readonly Sex[] = ['male', 'female', 'unspecified'];

/** Board 02 Cinsiyet. */
export default function SexScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance } = useQuestion('sex');
  const [picked, setPicked] = useState<Sex>();
  const sex = picked ?? answers.sex;
  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} disabled={!sex} onPress={() => sex && advance({ sex })} />}
    >
      <ScreenTitle title={t('sex.title')} subtitle={t('sex.subtitle')} />
      <View style={styles.options}>
        {choices.map((choice) => (
          <OptionRow key={choice} label={t(`sex.${choice}`)} selected={sex === choice} onPress={() => setPicked(choice)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.ml },
});
