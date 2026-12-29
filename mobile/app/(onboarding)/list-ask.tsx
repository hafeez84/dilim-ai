import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { RISE, Rise } from '@/components/Onboarding';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { space } from '@/theme/tokens';

/** Board 168 ListeSoru (D143), after "Evet" on board 144. "Evet" keeps the goal (D153 (5): no goal,
 * target or pace screen; the dietitian sets those) and asks for the list's photo (board 169);
 * "Hayır" continues as before with the goal (board 07). */
export default function ListAskScreen() {
  const { t } = useTranslation('list');
  const { answers, back, progress, advance } = useQuestion('list-ask');
  const [picked, setPicked] = useState<boolean>();
  const chosen = picked ?? answers.dietitianList;
  const save = (yes: boolean) =>
    advance(
      yes
        ? { dietitianList: true, goal: 'keep', targetKg10: undefined, pace: undefined }
        : { dietitianList: false, ...(answers.dietitianList ? { goal: undefined } : {}) },
    );
  return (
    <Screen
      back={back}
      progress={progress}
      footer={<Button label={t('common:actions.continue')} disabled={chosen === undefined} onPress={() => chosen !== undefined && save(chosen)} />}
    >
      <ScreenTitle title={t('ask.title')} subtitle={t('ask.subtitle')} />
      <View style={{ gap: space.ml }}>
        <Rise>
          <OptionRow icon="list" label={t('ask.yes')} description={t('ask.yesNote')} selected={chosen === true} onPress={() => setPicked(true)} />
        </Rise>
        <Rise delay={RISE.stagger}>
          <OptionRow icon="star" label={t('ask.no')} description={t('ask.noNote')} selected={chosen === false} onPress={() => setPicked(false)} />
        </Rise>
      </View>
    </Screen>
  );
}
