// Board 41 TaramaHata: the photo could not be read (`unreadable`), shows no food (`not_food`), or
// the analysis is unavailable or too slow (`ai_unavailable`). The board has one text for all three.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { backToToday } from '@/lib/scanFlow';

export default function FailedScreen() {
  const { t } = useTranslation('scan');
  return (
    <Notice close={{ label: t('close'), onPress: backToToday }} icon="cameraAlert" title={t('failed.title')} text={t('failed.text')}>
      {/* Back to the camera, which stays under the flow; opened from the queue, it starts fresh. */}
      <Button label={t('failed.retake')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/scan'))} />
      {/* Wired with the food search (T109, D33). */}
      <Button variant="secondary" label={t('typeMeal')} onPress={() => {}} />
    </Notice>
  );
}
