// Board 70 Giris: sign-in for returning users. A session with a saved plan opens the tabs with
// nothing asked again; one without a plan goes on to board 19 (app/(auth)/_layout.tsx). Apple and
// Google, plus the e-mail code in development builds only (D115).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { appleAvailable, signInWithApple, signInWithGoogle, type AuthErrorCode } from '@/lib/auth';
import { config } from '@/lib/config';
import { hrefOf } from '@/lib/onboardingStore';
import { colors, space, typography } from '@/theme/tokens';

type Provider = 'apple' | 'google';

export default function SignIn() {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation();
  const { t: tp } = useTranslation('profile');
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    void appleAvailable().then(setApple);
  }, []);

  async function signIn(provider: Provider) {
    if (busy) return;
    setBusy(provider);
    setError(null);
    const result = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
    if (result.ok) return; // the guards move on
    setBusy(null);
    if (result.code !== 'cancelled') setError(result.code);
  }

  return (
    <Screen
      back={{ label: tc('actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={
        <View>
          <Button variant="text" label={t('signIn.start')} onPress={() => router.push(hrefOf('sex'))} />
          {/* "Giriş yapamıyorum" (FR-180): the support screen needs a session, so someone who cannot
              sign in writes by e-mail; shown once the support address is configured (D26's rule). */}
          {config.supportEmail !== null && (
            <Pressable
              onPress={() => void Linking.openURL(`mailto:${config.supportEmail}`)}
              accessibilityRole="link"
              style={({ pressed }) => [styles.help, pressed && styles.pressed]}
            >
              <Text style={styles.helpText}>{tp('support.cantSignIn')}</Text>
            </Pressable>
          )}
        </View>
      }
    >
      <View>
        <View style={styles.lockup}>
          <BrandMark size={28} />
          <Text style={styles.lockupText}>{config.productName}</Text>
        </View>
        <ScreenTitle title={t('signIn.title')} subtitle={t('signIn.subtitle')} />
      </View>
      <View style={styles.actions}>
        {apple && <Button variant="light" label={t('signIn.apple')} onPress={() => void signIn('apple')} loading={busy === 'apple'} />}
        {config.authProviders.google && (
          <Button variant="provider" label={t('signIn.google')} onPress={() => void signIn('google')} loading={busy === 'google'} />
        )}
        {config.authProviders.email && (
          <Button variant="provider" label={t('signIn.email')} onPress={() => router.push('/(auth)/email')} />
        )}
        {error !== null && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t(`errors.${error}`)}
          </Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // 8 under the lockup from the title block's gap, plus 16 (board 70).
  lockup: { flexDirection: 'row', alignItems: 'center', gap: space.ml, marginBottom: space.x4 },
  lockupText: { ...typography.lockup, color: colors.text },
  actions: { gap: space.ml },
  // Warnings are amber on the boards (board 79).
  error: { ...typography.noteStrong, color: colors.carbs },
  help: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  helpText: { ...typography.bodySmallStrong, color: colors.textMuted },
  pressed: { opacity: 0.8 },
});
