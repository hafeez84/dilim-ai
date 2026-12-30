import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { recordError } from '@/lib/telemetry';

/** Board 83 Baglanti: shown over the app by app/_layout.tsx while there is no connection. */
export function OfflineScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('offline');
  // How often people are stopped by no connection (D157): one non-fatal report each time it shows.
  useEffect(() => recordError(new Error('offline screen shown'), 'offline'), []);
  return (
    <Notice icon="wifiOff" title={t('title')} text={t('text')}>
      <Button label={t('retry')} onPress={onRetry} />
    </Notice>
  );
}
