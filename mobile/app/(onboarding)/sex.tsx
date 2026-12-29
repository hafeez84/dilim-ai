import { useTranslation } from 'react-i18next';

import { ChoiceScreen } from '@/components/Onboarding';
import { nextStep, today } from '@/lib/onboardingFlow';
import { hrefOf, useQuestion } from '@/lib/onboardingStore';
import type { Sex } from '@/lib/rules';
import { switchAccent } from '@/theme/accent';
import { accentFor } from '@/theme/tokens';

/** Board 02 Cinsiyet. The answer sets the accent (D148): pink for "Kadın", lime otherwise. Picking
 * sweeps the new colours across this board (f104); "Devam et" then reloads the app, which reopens
 * this board and the next one in the new colour (board 159). */
export default function SexScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, set, advance } = useQuestion('sex');
  const save = (sex: Sex) => {
    const accent = accentFor(sex, null);
    set({ sex });
    // The answer is written before the reload: the secure store runs its writes one after another.
    void switchAccent(accent, [hrefOf('sex'), hrefOf(nextStep('sex', { ...answers, sex }, today()))]).then(
      (reloading) => reloading || advance({ sex }),
    );
  };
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
      save={save}
      accentOf={(sex) => accentFor(sex, null)}
    />
  );
}
