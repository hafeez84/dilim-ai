// Board 70 Giris: sign-in for returning users. A session with a saved plan opens the tabs with
// nothing asked again; one without a plan goes on to board 19 (app/(auth)/_layout.tsx).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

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

  // ponytail: "Giriş yapamıyorum" (board 107, support) is left out until that screen exists (US8).
  return (
    <Screen
      back={{ label: tc('actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
      footer={<Button variant="text" label={t('signIn.start')} onPress={() => router.push(hrefOf('sex'))} />}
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
        <Button variant="provider" label={t('signIn.email')} onPress={() => router.push('/(auth)/email')} />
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
});
