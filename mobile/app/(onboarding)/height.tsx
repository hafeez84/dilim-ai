import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { NumberStepper } from '@/components/TextField';
import { useQuestion } from '@/lib/onboardingStore';

/** Where the stepper starts before anything is entered. */
const START_CM = 170;

/** Board 05 Boy. */
export default function HeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('height');
  const [draft, setDraft] = useState<number>();
  const heightCm = draft ?? answers.heightCm ?? START_CM;
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ heightCm })} />}>
      <ScreenTitle title={t('height.title')} subtitle={t('height.subtitle')} />
      <NumberStepper
        value={heightCm}
        onChange={setDraft}
        step={1}
        min={100}
        max={250}
        decimals={0}
        unit={t('units.cm')}
        lang={lang}
        label={t('height.label')}
        decreaseLabel={t('height.decrease')}
        increaseLabel={t('height.increase')}
      />
    </Screen>
  );
}
