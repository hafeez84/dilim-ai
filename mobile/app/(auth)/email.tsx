// Board 71 Eposta: the address the code goes to, for sign-up (from board 19) and sign-in (from 70).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { normaliseEmail, sendEmailCode, type AuthErrorCode } from '@/lib/auth';
import { config } from '@/lib/config';
import { colors, space, typography } from '@/theme/tokens';

export default function Email() {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  // A release build has no e-mail sign-in (D115): the link to this screen leads to the welcome screen.
  useEffect(() => {
    if (!config.authProviders.email) router.replace('/');
  }, []);
  if (!config.authProviders.email) return null;

  async function send() {
    if (busy) return;
    const address = normaliseEmail(email);
    setBusy(true);
    setError(null);
    const result = await sendEmailCode(address);
    setBusy(false);
    if (!result.ok) return setError(result.code);
    router.push({ pathname: '/(auth)/email-code', params: { email: address } });
  }

  return (
    <Screen
      back={{ label: tc('actions.back'), onPress: () => router.back() }}
      footer={<Button label={t('email.send')} onPress={() => void send()} loading={busy} />}
    >
      <View style={styles.block}>
        <ScreenTitle title={t('email.title')} subtitle={t('email.subtitle', { length: config.emailCode.length })} />
        <View style={styles.field}>
          <TextField
            label={t('email.label')}
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => void send()}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            autoFocus
          />
          {error !== null && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t(`errors.${error}`)}
            </Text>
          )}
        </View>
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
