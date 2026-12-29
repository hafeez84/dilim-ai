import { useTranslation } from 'react-i18next';

import type { IconName } from '@/components/Icon';
import { ChoiceScreen } from '@/components/Onboarding';
import { ACCOMPLISH, type Accomplish } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';

const icons: Record<Accomplish, IconName> = { balanced: 'leaf', energy: 'sun', routine: 'clock', feel_better: 'smile' };

/** Board 147 Amac. Kept for statistics only (D142). */
export default function AccomplishScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('accomplish');
  return (
    <ChoiceScreen<Accomplish>
      question="accomplish"
      title={t('accomplish.title')}
      choices={ACCOMPLISH.map((value) => ({ value, icon: icons[value], label: t(`accomplish.options.${value}`) }))}
      value={answers.accomplish}
      save={(accomplish) => advance({ accomplish })}
    />
  );
}
