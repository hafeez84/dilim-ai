import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Wheel, WheelFrame } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useQuestion } from '@/lib/onboardingStore';

/** The heights a profile accepts (0001_core.sql: 120 to 230 cm), and where the wheel starts. */
const MIN_CM = 120;
const MAX_CM = 230;
const START_CM = 170;

/** Board 05 Boy: one wheel of centimetres. */
export default function HeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('height');
  const [draft, setDraft] = useState<number>();
  const heightCm = draft ?? answers.heightCm ?? START_CM;
  const items = Array.from({ length: MAX_CM - MIN_CM + 1 }, (_, i) => `${formatNumber(MIN_CM + i, lang)} ${t('units.cm')}`);
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ heightCm })} />}>
      <ScreenTitle title={t('height.title')} subtitle={t('height.wheelSubtitle')} />
      <WheelFrame>
        <Wheel items={items} index={heightCm - MIN_CM} onChange={(i) => setDraft(MIN_CM + i)} label={t('height.label')} />
      </WheelFrame>
    </Screen>
  );
}
