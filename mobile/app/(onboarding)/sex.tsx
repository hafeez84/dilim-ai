import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { useQuestion } from '@/lib/onboardingStore';
import type { Sex } from '@/lib/rules';

/** Board 02 Cinsiyet. */
export default function SexScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('sex');
  return (
    <ChoiceScreen<Sex>
      question="sex"
      title={t('sex.title')}
      subtitle={t('sex.subtitle')}
      choices={[
        { value: 'male', label: t('sex.male'), icon: 'male' },
        { value: 'female', label: t('sex.female'), icon: 'female' },
        { value: 'unspecified', label: t('sex.unspecified'), icon: 'person' },
      ]}
      value={answers.sex}
      save={(sex) => advance({ sex })}
    />
  );
}
