import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import type { IconName } from '@/components/Icon';
import { Rise, RISE } from '@/components/Onboarding';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { EXCLUSIONS, type Exclusion } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { space } from '@/theme/tokens';

const icons: Record<Exclusion, IconName> = { meat_poultry: 'meat', seafood: 'fish', gluten: 'wheat', lactose: 'milk', nuts: 'nut' };
/** Board 12: rows 56 high, 8 apart, square checks. */
const ROW = 56;

/** Board 12 Beslenme in the onboarding (FR-161): what the menu leaves out; "Her şeyi yerim" clears
 * the list. Saved with the plan. From the profile it is app/setup/exclusions.tsx. */
export default function ExclusionsScreen() {
  const { t } = useTranslation('menu');
  const { answers, back, progress, advance } = useQuestion('exclusions');
  const [draft, setDraft] = useState<Exclusion[]>();
  const chosen = draft ?? answers.exclusions;
  const toggle = (e: Exclusion) => {
    const list = chosen ?? [];
    setDraft(list.includes(e) ? list.filter((x) => x !== e) : [...list, e]);
  };
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ exclusions: chosen ?? [] })} />}>
      <ScreenTitle title={t('exclusions.title')} subtitle={t('exclusions.subtitle')} />
      <View style={{ gap: space.md }}>
        {EXCLUSIONS.map((e, i) => (
          <Rise key={e} delay={i * RISE.stagger}>
            <OptionRow icon={icons[e]} label={t(`exclusions.options.${e}`)} selected={chosen?.includes(e) ?? false} onPress={() => toggle(e)} height={ROW} multiple square />
          </Rise>
        ))}
        <Rise delay={EXCLUSIONS.length * RISE.stagger}>
          <OptionRow icon="bowl" label={t('exclusions.everything')} selected={chosen?.length === 0} onPress={() => setDraft([])} height={ROW} multiple square />
        </Rise>
      </View>
    </Screen>
  );
}
