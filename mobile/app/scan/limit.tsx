// Board 90 GunlukSinir: the day's plate scans are used up (`daily_limit`, FR-153). The number is
// the cap the server sent with the error (`limit`, guard.ts); the board's preset supplies 30.
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { backToToday } from '@/lib/scanFlow';

/** Board 90's number, for `?preset=board` (development only). */
const BOARD_LIMIT = 30;

export default function LimitScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const params = useLocalSearchParams<{ limit?: string; preset?: string }>();
  const limit = params.limit ?? (__DEV__ && params.preset === 'board' ? String(BOARD_LIMIT) : undefined);
  return (
    <Notice
      close={{ label: t('close'), onPress: backToToday }}
      icon="clock"
      title={t('limit.title')}
      // The server always sends the cap; without it the sentence would carry no number.
      text={limit === undefined ? '' : t('limit.text', { scans: formatNumber(Number(limit), lang) })}
    >
      {/* Wired with the food search (T109, D33). */}
      <Button label={t('typeMeal')} onPress={() => {}} />
      <Button variant="secondary" label={t('limit.today')} onPress={backToToday} />
    </Notice>
  );
}
