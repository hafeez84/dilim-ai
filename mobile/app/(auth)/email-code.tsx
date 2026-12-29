// Board 72 EpostaKod: the six boxes, a new code after 60 seconds (FR-010), wrong and expired codes.
// A good code makes a session; the guards then open the tabs (plan saved) or board 19 (plan missing).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { CodeField } from '@/components/TextField';
import { resendWait, sendEmailCode, verifyEmailCode } from '@/lib/auth';
import { config } from '@/lib/config';
import { colors, space, typography } from '@/theme/tokens';

const { length } = config.emailCode;

export default function EmailCode() {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation();
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const wait = resendWait(email, now);

  // A release build has no e-mail sign-in (D115): the link to this screen leads to the welcome screen.
  useEffect(() => {
    if (!config.authProviders.email) router.replace('/');
  }, []);
  if (!config.authProviders.email) return null;

  async function verify() {
    if (busy) return;
    if (code.length < length) return setError('incomplete_code');
    setBusy(true);
    setError(null);
    const result = await verifyEmailCode(email, code);
    if (result.ok) return; // stays busy until the guards move on
    setBusy(false);
    setError(result.code);
  }

  async function resend() {
    if (wait > 0 || busy) return; // blocked for a minute after each code
    setError(null);
    setCode('');
    const result = await sendEmailCode(email);
    setNow(Date.now());
    if (!result.ok) setError(result.code);
  }

  const time = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`;
  return (
    <Screen
      back={{ label: tc('actions.back'), onPress: () => router.back() }}
      footer={<Button label={t('code.verify')} onPress={() => void verify()} loading={busy} />}
    >
      <View style={styles.block}>
        <ScreenTitle title={t('code.title')} subtitle={t('code.subtitle', { email, length })} />
        <View style={styles.field}>
          <CodeField
            value={code}
            onChangeText={(next) => {
              setCode(next);
              setError(null);
            }}
            accessibilityLabel={t('code.field', { length })}
            autoFocus
          />
          {error !== null && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t(`errors.${error}`, { length })}
            </Text>
          )}
        </View>
        <Button variant="link" label={wait > 0 ? t('code.resendIn', { time }) : t('code.resend')} onPress={() => void resend()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.x4 },
  field: { gap: space.md },
  // Warnings are amber on the boards (board 79).
  error: { ...typography.noteStrong, color: colors.carbsInk },
});
