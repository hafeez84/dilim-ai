import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { useQuestion } from '@/lib/onboardingStore';

/** Board 144 Uzman. Kept for statistics (D142); "Evet" leads to board 168, the dietitian's list (D143). */
export default function ExpertScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('expert');
  return (
    <ChoiceScreen<'yes' | 'no'>
      question="expert"
      title={t('expert.title')}
      choices={[
        { value: 'yes', label: t('answers.yes'), icon: 'thumbUp' },
        { value: 'no', label: t('answers.no'), icon: 'thumbDown' },
      ]}
      value={answers.expert === undefined ? undefined : answers.expert ? 'yes' : 'no'}
      save={(answer) => advance({ expert: answer === 'yes' })}
    />
  );
}
