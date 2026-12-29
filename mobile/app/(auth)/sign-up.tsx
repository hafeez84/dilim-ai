// Board 19 Hesap: save the plan in an account. The two required consents come first (FR-011), above
// the buttons they unlock (D139);
// then a session (Apple or Google; in development builds also the e-mail code of boards 71 and 72, D115), then onboarding-complete with the
// answers kept on the phone, which leave it only in this call (constitution III).
import { getCalendars } from 'expo-localization';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen, ScreenTitle } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { completeOnboarding, onboardingRequest } from '@/lib/api';
import { appleAvailable, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { config } from '@/lib/config';
import { languages } from '@/lib/format';
import { hrefOf, OnboardingProvider, resumeHref, useOnboarding } from '@/lib/onboardingStore';
import { useSession } from '@/lib/session';
import { colors, space, typography } from '@/theme/tokens';

type Provider = 'apple' | 'google' | 'email';

export default function SignUp() {
  return (
    <OnboardingProvider>
      <SignUpScreen />
    </OnboardingProvider>
  );
}

function SignUpScreen() {
  const { t, i18n } = useTranslation('auth');
  const { t: tc } = useTranslation();
  const { session, hasProfile, profileSaved } = useSession();
  const { ready, answers, complete, reset } = useOnboarding();
  const [terms, setTerms] = useState(false);
  const [healthData, setHealthData] = useState(false);
  const [marketing, setMarketing] = useState(false); // optional and never pre-ticked
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** A sign-in started on this screen: once its session turns out to have no plan, save it. */
  const started = useRef<{ provider: Provider; givenName?: string } | null>(null);
  const consented = terms && healthData;

  useEffect(() => {
    void appleAvailable().then(setApple);
  }, []);

  async function save(provider: Provider, displayName?: string) {
    const request = onboardingRequest(answers, {
      marketing,
      language: languages.find((l) => l === i18n.language) ?? 'tr',
      timezone: getCalendars()[0].timeZone ?? 'Europe/Istanbul',
      displayName,
    });
    if (!request) return; // answers missing: the redirect below sends the user to the questions
    setBusy(provider);
    setError(null);
    const result = await completeOnboarding(request);
    if (result.ok) {
      profileSaved(); // the tabs open (app/_layout.tsx)
      await reset();
      return;
    }
    setBusy(null);
    const code = result.error.code;
    setError(code === 'invalid' ? 'plan_invalid' : code === 'offline' ? 'offline' : 'unknown');
  }

  useEffect(() => {
    if (!started.current || !session || hasProfile !== false || !consented) return;
    const { provider, givenName } = started.current;
    started.current = null;
    void save(provider, givenName);
  });

  async function start(provider: Provider) {
    if (!consented || busy) return;
    setError(null);
    // Already signed in (saving failed before, or the plan was never saved): only the plan is missing.
    if (session) return save(provider);
    started.current = { provider };
    if (provider === 'email') return router.push('/(auth)/email');
    setBusy(provider);
    const result = provider === 'apple' ? await signInWithApple() : await signInWithGoogle();
    if (result.ok) {
      if (started.current) started.current.givenName = result.givenName;
      return; // the effect above saves the plan; an account that has one opens the tabs instead
    }
    started.current = null;
    setBusy(null);
    if (result.code !== 'cancelled') setError(result.code);
  }

  // Signed in without a saved plan and without the answers for one: back to the questions.
  if (session && hasProfile === false && ready && !complete && !busy) return <Redirect href={resumeHref(answers)} />;

  const providerButton = (provider: Provider, variant: 'light' | 'provider') => (
    <Button
      variant={variant}
      label={t(`signUp.${provider}`)}
      onPress={() => void start(provider)}
      disabled={!consented}
      loading={busy === provider}
    />
  );

  return (
    <Screen
      back={{ label: tc('actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace(hrefOf('plan-ready'))) }}
      progress={0.94}
      character={false}
      footer={<Text style={styles.disclaimer}>{t('signUp.disclaimer')}</Text>}
    >
      <ScreenTitle title={t('signUp.title')} subtitle={t('signUp.subtitle')} />
      <View style={styles.actions}>
        <View>
          <Toggle variant="consent" checked={terms} onChange={setTerms} label={t('signUp.terms')} />
          <Toggle variant="consent" checked={healthData} onChange={setHealthData} label={t('signUp.healthData')} />
          <Toggle variant="consent" checked={marketing} onChange={setMarketing} label={t('signUp.marketing')} />
        </View>
        <View style={styles.buttons}>
          {apple && providerButton('apple', 'light')}
          {config.authProviders.google && providerButton('google', 'provider')}
          {config.authProviders.email && providerButton('email', 'provider')}
        </View>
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
  actions: { gap: space.ml },
  buttons: { gap: space.ml, marginTop: space.ml },
  // Warnings are amber on the boards (board 79).
  error: { ...typography.noteStrong, color: colors.carbsInk },
  disclaimer: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
});
