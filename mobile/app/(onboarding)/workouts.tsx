import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { useQuestion } from '@/lib/onboardingStore';
import type { Workouts } from '@/lib/rules';

/** Board 03 Spor: rows 68 high with a second line. */
export default function WorkoutsScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('workouts');
  const choice = (value: Workouts, icon: 'walk' | 'run' | 'dumbbell') => ({
    value,
    icon,
    label: t(`workouts.${value}.label`),
    description: t(`workouts.${value}.description`),
  });
  return (
    <ChoiceScreen<Workouts>
      question="workouts"
      title={t('workouts.title')}
      subtitle={t('workouts.subtitle')}
      choices={[choice('0-2', 'walk'), choice('3-5', 'run'), choice('6+', 'dumbbell')]}
      value={answers.workouts}
      save={(workouts) => advance({ workouts })}
    />
  );
}
