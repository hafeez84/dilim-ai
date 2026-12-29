import { useTranslation } from 'react-i18next';

import type { IconName } from '@/components/Icon';
import { ChoiceScreen } from '@/components/Onboarding';
import { config } from '@/lib/config';
import { SOURCES, type Source } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { space } from '@/theme/tokens';

const icons: Record<Source, IconName> = {
  instagram: 'image',
  tiktok: 'music',
  youtube: 'video',
  google: 'search',
  app_store: 'bag',
  friends: 'people',
  tv: 'tv',
  other: 'more',
};

/** Board 141 Kaynak: rows 54 high, 8 apart. Kept for statistics only (D142). */
export default function SourceScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, advance } = useQuestion('source');
  return (
    <ChoiceScreen<Source>
      question="source"
      title={t('source.title', { product: config.productName })}
      choices={SOURCES.map((value) => ({ value, icon: icons[value], label: t(`source.options.${value}`) }))}
      value={answers.source}
      save={(source) => advance({ source })}
      height={54}
      gap={space.md}
    />
  );
}
