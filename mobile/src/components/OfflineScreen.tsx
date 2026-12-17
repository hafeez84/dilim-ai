import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';

/** Board 83 Baglanti: shown over the app by app/_layout.tsx while there is no connection. */
export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('offline');
  return (
    <Notice icon="wifiOff" title={t('title')} text={t('text')}>
      <Button label={t('retry')} onPress={onRetry} />
    </Notice>
  );
}
