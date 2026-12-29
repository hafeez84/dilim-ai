import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { MoveReminderSheet } from '@/components/MoveReminderSheet';
import { Screen, ScreenTitle } from '@/components/Screen';
import { localToday } from '@/lib/day';
import { getHealthProvider, type HealthProvider, setHealthConnected, syncHealthNow } from '@/lib/health';
import { saveMoveReminder, takeMoveOffer } from '@/lib/notifications';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/**
 * Board 14 Saglik: connect the phone's health data (story 11). The permission sheet is the phone's
 * own (board 74); the dev provider grants at once. On connect we mark it connected and run the first
 * sync, then go back. A refusal keeps the screen with its line (Android; iOS never tells, D89). A
 * phone without a health store only gets that explained. Then the move reminder (D146): opened from
 * board 157 (`move=1`) it is switched on; otherwise it is offered once (board 156).
 */
export default function HealthSyncScreen() {
  const { t } = useTranslation(['setup', 'common']);
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  // undefined while the phone is asked whether it has a health store.
  const [provider, setProvider] = useState<HealthProvider | null>();
  const [connecting, setConnecting] = useState(false);
  const [denied, setDenied] = useState(false);
  const forMove = useLocalSearchParams<{ move?: string }>().move === '1';
  const [offer, setOffer] = useState(false);

  useEffect(() => {
    void getHealthProvider().then(setProvider);
  }, []);

  const connect = async () => {
    if (!provider || !userId || !timeZone) return;
    setDenied(false);
    setConnecting(true);
    const permission = await provider.requestPermission().catch(() => 'denied' as const);
    if (permission !== 'granted') {
      setConnecting(false);
      setDenied(true);
      return;
    }
    await setHealthConnected(userId, true);
    // First sync (silent failure is handled inside; next open retries).
    await syncHealthNow(userId, localToday(timeZone)).catch(() => undefined);
    setConnecting(false);
    if (forMove) await saveMoveReminder(userId, true);
    else if (await takeMoveOffer(userId).catch(() => false)) return setOffer(true);
    goBack();
  };


  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: goBack }}
      footer={
        <View style={styles.actions}>
          {provider !== null ? (
            <Button
              label={t('setup:healthSync.connect')}
              onPress={() => void connect()}
              loading={connecting}
              disabled={!userId || !provider}
            />
          ) : (
            <Text style={styles.message}>{t('setup:healthSync.unavailable')}</Text>
          )}
          {denied && <Text style={styles.message}>{t('setup:healthSync.denied')}</Text>}
          <Button label={t('common:actions.notNow')} variant="text" onPress={goBack} />
        </View>
      }
    >
      <MoveReminderSheet
        visible={offer}
        variant="offer"
        onClose={() => {
          setOffer(false);
          goBack();
        }}
        onAccept={() => {
          setOffer(false);
          if (userId) void saveMoveReminder(userId, true);
          goBack();
        }}
      />
      <ScreenTitle title={t('setup:healthSync.title')} subtitle={t('setup:healthSync.subtitle')} />

      <Card style={styles.sample}>
        <Text style={styles.sampleLabel}>{t('setup:healthSync.sampleLabel')}</Text>
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{t('setup:healthSync.sampleStepsValue')}</Text>
            <Text style={styles.statLabel}>{t('setup:healthSync.sampleSteps')}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{t('setup:healthSync.sampleWalkingValue')}</Text>
            <Text style={styles.statLabel}>{t('setup:healthSync.sampleWalking')}</Text>
          </View>
        </View>
        <Text style={styles.note}>{t('setup:healthSync.sampleNote')}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  sample: { gap: space.xl, padding: space.x3, borderRadius: radius.card },
  sampleLabel: { ...typography.label, color: colors.textMuted },
  stats: { flexDirection: 'row', gap: space.lg },
  stat: { flex: 1, gap: space.xxs },
  statValue: { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 35.2, letterSpacing: -0.64, color: colors.text },
  statLabel: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  note: { ...typography.note, lineHeight: 19.5, color: colors.textMuted },
  message: { ...typography.bodySmall, color: colors.textMuted, textAlign: 'center' },
});
