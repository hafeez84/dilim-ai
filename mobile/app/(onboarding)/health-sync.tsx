import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { getHealthProvider, type HealthProvider } from '@/lib/health';
import { useQuestion } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/**
 * Board 14 Saglik in the onboarding (story 11): the phone's own permission sheet (board 74); granted,
 * the phone is marked connected once the account exists (sign-up.tsx) and the first sync runs then.
 * Both buttons go on to board 15. From the profile it is app/setup/health-sync.tsx.
 */
export default function HealthSyncScreen() {
  const { t } = useTranslation(['setup', 'onboarding', 'common']);
  const { back, progress, advance } = useQuestion('health-sync');
  // undefined while the phone is asked whether it has a health store.
  const [provider, setProvider] = useState<HealthProvider | null>();
  const [connecting, setConnecting] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void getHealthProvider().then(setProvider);
  }, []);

  const connect = async () => {
    if (!provider) return;
    setDenied(false);
    setConnecting(true);
    const permission = await provider.requestPermission().catch(() => 'denied' as const);
    setConnecting(false);
    // Android says when it was refused (iOS never tells, D89): the line shows and the user goes on with "Şimdi değil".
    if (permission !== 'granted') return setDenied(true);
    advance({ healthConnected: true });
  };

  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <View style={styles.actions}>
          {provider !== null ? (
            <Button label={t('setup:healthSync.connect')} onPress={() => void connect()} loading={connecting} disabled={!provider} />
          ) : (
            <Text style={styles.message}>{t('setup:healthSync.unavailable')}</Text>
          )}
          {denied && <Text style={styles.message}>{t('setup:healthSync.denied')}</Text>}
          <Button label={t('common:actions.notNow')} variant="text" onPress={() => advance({ healthConnected: false })} />
        </View>
      }
    >
      <ScreenTitle title={t('setup:healthSync.title')} subtitle={t('setup:healthSync.subtitle')} />
      <Rise style={styles.sample}>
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
        <Text style={styles.note}>{t('onboarding:healthSync.note')}</Text>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  sample: { gap: space.xl, padding: space.x3, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  sampleLabel: { ...typography.label, color: colors.textMuted },
  stats: { flexDirection: 'row', gap: space.lg },
  stat: { flex: 1, gap: space.xxs },
  statValue: { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 35.2, letterSpacing: -0.64, color: colors.text },
  statLabel: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  note: { ...typography.note, lineHeight: 19.5, color: colors.textMuted },
  message: { ...typography.bodySmall, color: colors.textMuted, textAlign: 'center' },
});
