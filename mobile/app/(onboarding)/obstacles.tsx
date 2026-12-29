import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Rise, RISE } from '@/components/Onboarding';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { OBSTACLES, OBSTACLE_ICONS, type Obstacle } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { space } from '@/theme/tokens';

/** Board 11 Engel in the onboarding (FR-161): several can be chosen, none is a valid answer; saved
 * with the plan. Opened from the dietitian's notes it is app/setup/obstacles.tsx, which returns there. */
export default function ObstaclesScreen() {
  const { t } = useTranslation('setup');
  const { answers, back, progress, advance } = useQuestion('obstacles');
  const [draft, setDraft] = useState<Obstacle[]>();
  const chosen = draft ?? answers.obstacles ?? [];
  const toggle = (o: Obstacle) => setDraft(chosen.includes(o) ? chosen.filter((x) => x !== o) : [...chosen, o]);
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ obstacles: chosen })} />}>
      <ScreenTitle title={t('obstacles.title')} subtitle={t('obstacles.subtitle')} />
      <View style={{ gap: space.ml }}>
        {OBSTACLES.map((o, i) => (
          <Rise key={o} delay={i * RISE.stagger}>
            <OptionRow icon={OBSTACLE_ICONS[o]} label={t(`obstacles.options.${o}`)} selected={chosen.includes(o)} onPress={() => toggle(o)} multiple />
          </Rise>
        ))}
      </View>
    </Screen>
  );
}
