import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { NumberStepper } from '@/components/TextField';
import { useQuestion } from '@/lib/onboardingStore';

/** Where the stepper starts before anything is entered, in tenths of a kilogram. */
const START_KG10 = 700;

/** Board 06 Kilo. */
export default function WeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('weight');
  const [draft, setDraft] = useState<number>();
  const weightKg10 = draft ?? answers.weightKg10 ?? START_KG10;
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ weightKg10 })} />}>
      <ScreenTitle title={t('weight.title')} subtitle={t('weight.subtitle')} />
      <NumberStepper
        value={weightKg10 / 10}
        onChange={(kg) => setDraft(Math.round(kg * 10))}
        step={0.1}
        min={30}
        max={300}
        decimals={1}
        unit={t('units.kg')}
        lang={lang}
        label={t('weight.label')}
        decreaseLabel={t('weight.decrease')}
        increaseLabel={t('weight.increase')}
      />
    </Screen>
  );
}
