import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { useQuestion } from '@/lib/onboardingStore';

/** Board 142 DigerUygulama. Kept for statistics only (D142). */
export default function OtherAppsScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('other-apps');
  return (
    <ChoiceScreen<'yes' | 'no'>
      question="other-apps"
      title={t('otherApps.title')}
      choices={[
        { value: 'yes', label: t('answers.yes'), icon: 'thumbUp' },
        { value: 'no', label: t('answers.no'), icon: 'thumbDown' },
      ]}
      value={answers.otherApps === undefined ? undefined : answers.otherApps ? 'yes' : 'no'}
      save={(answer) => advance({ otherApps: answer === 'yes' })}
    />
  );
}
