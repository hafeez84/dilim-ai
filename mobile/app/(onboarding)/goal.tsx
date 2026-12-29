import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { useQuestion } from '@/lib/onboardingStore';
import type { Goal } from '@/lib/rules';

/** Board 07 Hedef. "Kilomu korumak" skips the target weight and the pace (FR-001, story 1 #11). */
export default function GoalScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('goal');
  // A target and pace chosen for another goal do not carry over.
  const save = (g: Goal) => advance(g === answers.goal ? { goal: g } : { goal: g, targetKg10: undefined, pace: undefined });
  return (
    <ChoiceScreen<Goal>
      question="goal"
      title={t('goal.title')}
      subtitle={t('goal.subtitle')}
      choices={[
        { value: 'lose', label: t('goal.lose'), icon: 'arrowDown' },
        { value: 'keep', label: t('goal.keep'), icon: 'minus' },
        { value: 'gain', label: t('goal.gain'), icon: 'arrowUp' },
      ]}
      value={answers.goal}
      save={save}
    />
  );
}
