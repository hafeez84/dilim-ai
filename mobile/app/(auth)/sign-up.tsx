// Board 19 Hesap: save the plan in an account. The two required consents come first (FR-011), above
// the buttons they unlock (D139);
// then a session (Apple or Google; in development builds also the e-mail code of boards 71 and 72, D115), then onboarding-complete with the
// answers kept on the phone, which leave it only in this call (constitution III).
import { getCalendars } from 'expo-localization';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { LegalLink } from '@/components/LegalLink';
import { MoveReminderSheet } from '@/components/MoveReminderSheet';
import { Screen, ScreenTitle } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { completeOnboarding, onboardingRequest } from '@/lib/api';
import { appleAvailable, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { config } from '@/lib/config';
import { languages } from '@/lib/format';
import { setHealthConnected } from '@/lib/health';
import { saveMoveReminder, takeMoveOffer } from '@/lib/notifications';
import { SIGN_UP_PROGRESS } from '@/lib/onboardingFlow';
import { hrefOf, OnboardingProvider, resumeHref, useOnboarding } from '@/lib/onboardingStore';
import { saveRamadanMode } from '@/lib/ramadan';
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
  /** The user to whom board 156 is offered, once the plan is saved. */
  const [offer, setOffer] = useState<string | null>(null);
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
      // Answers that need the account: the phone's health data (board 14) and Ramadan mode (board 13).
      // Neither stops the plan from opening; both can be changed in the profile.
      const userId = session?.user.id;
      if (answers.healthConnected && userId) await setHealthConnected(userId, true).catch(() => undefined);
      if (answers.ramadanMode) await saveRamadanMode(true).catch(() => undefined);
      // Board 156 (D146): health data was allowed on board 14, so the move reminder is offered once,
      // now that the account exists; the tabs open when the sheet closes.
      if (answers.healthConnected && userId && (await takeMoveOffer(userId).catch(() => false))) return setOffer(userId);
      await finish();
      return;
    }
    setBusy(null);
    const code = result.error.code;
    setError(code === 'invalid' ? 'plan_invalid' : code === 'offline' ? 'offline' : 'unknown');
  }

  /** The plan is saved: the tabs open (app/_layout.tsx) and the answers leave the phone (FR-009). */
  async function finish() {
    profileSaved();
    await reset();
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
      progress={SIGN_UP_PROGRESS}
      character={false}
      footer={<Text style={styles.disclaimer}>{t('signUp.disclaimer')}</Text>}
    >
      <MoveReminderSheet
        visible={offer !== null}
        variant="offer"
        onClose={() => {
          setOffer(null);
          void finish();
        }}
        onAccept={() => {
          if (offer) void saveMoveReminder(offer, true);
          setOffer(null);
          void finish();
        }}
      />
      <ScreenTitle title={t('signUp.title')} subtitle={t('signUp.subtitle')} />
      <View style={styles.actions}>
        <View>
          {/* The texts' names open them (board 182), without an account (D160 (3)). */}
          <Toggle
            variant="consent"
            checked={terms}
            onChange={setTerms}
            label={<Trans t={t} i18nKey="signUp.terms" components={{ terms: <LegalLink doc="terms" />, notice: <LegalLink doc="privacy-notice" /> }} />}
          />
          <Toggle
            variant="consent"
            checked={healthData}
            onChange={setHealthData}
            label={<Trans t={t} i18nKey="signUp.healthData" components={{ consent: <LegalLink doc="health-consent" /> }} />}
          />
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
