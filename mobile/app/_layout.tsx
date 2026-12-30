import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useFonts } from 'expo-font';
import { ErrorBoundary as RouterErrorBoundary, router, Stack, useGlobalSearchParams, usePathname, useSegments, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, AppState, StatusBar, StyleSheet, useAnimatedValue, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { OfflineScreen } from '@/components/OfflineScreen';
import { Sheet } from '@/components/Sheet';
import { takeToken } from '@/lib/groups';
import { useHealthSync } from '@/lib/health';
import '@/lib/i18n';
import { useReduceMotion } from '@/lib/motion';
import { useReminders } from '@/lib/notifications';
import { showOffline, useOfflineGate, useQueuedPhotos, type QueuedPhoto } from '@/lib/offlineQueue';
import { firstGraceNotice, identify, refreshSubscription, restore, useSubscription } from '@/lib/purchases';
import { backToToday, overrideScanNow, resumeQueued } from '@/lib/scanFlow';
import { SessionProvider, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { logScreen, recordError, startTelemetry } from '@/lib/telemetry';
import { resumePending, useAccent } from '@/theme/accent';
import { colors, fontFamily, space } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync();
void startTelemetry(); // the analytics switch to Firebase (D157); crash reports need nothing

/** A screen that threw while rendering: reported (D157), then Expo Router's own error screen. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => recordError(props.error, 'root'), [props.error]);
  return <RouterErrorBoundary {...props} />;
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <Routes />
    </SessionProvider>
  );
}

function Routes() {
  const [fontsLoaded, fontError] = useFonts({
    [fontFamily[400]]: Inter_400Regular,
    [fontFamily[500]]: Inter_500Medium,
    [fontFamily[600]]: Inter_600SemiBold,
    [fontFamily[700]]: Inter_700Bold,
  });
  const { loading, session, hasProfile } = useSession();
  const ready = (fontsLoaded || fontError !== null) && !loading;
  const signedIn = session !== null;
  const planSaved = signedIn && hasProfile === true;
  // The navigation library reads no reduced-motion setting of its own (checked in
  // node_modules: react-native-screens and expo-router's react-navigation never ask the
  // phone), so the stack cross-fades instead of sliding when the phone asks for less motion.
  const reduceMotion = useReduceMotion();

  // Development only: ?now=2026-12-28T19:34 on any route (Today reads it too) moves the camera's
  // clock to the story day of the boards, until the app restarts.
  const { now } = useGlobalSearchParams<{ now?: string }>();
  if (__DEV__ && now) overrideScanNow(now);

  // Board 83 over everything: a photo went into the queue, or a stored session could not be renewed
  // for want of a connection (then the client starts signed out; the session returns once the
  // client renews it, so the welcome screen must not show meanwhile).
  const queued = useOfflineGate();
  useReminders(ready && planSaved); // after the stack below is mounted: a tap may navigate
  useHealthSync(ready && planSaved); // the same open: health data since the last sync, silently
  const storedSession = useStoredSessionOffline(ready && !signedIn);
  const pathname = usePathname();
  // Each screen by its route pattern (D157): sent only while the analytics switch is on.
  const segments = useSegments();
  const route = segments.join('/');
  useEffect(() => logScreen(route ? route.split('/') : []), [route]);
  const sendQueued = useCallback(
    (photo: QueuedPhoto) => {
      if (pathname.startsWith('/scan')) return; // a scan is running: the photo waits for the next check
      showOffline(false);
      resumeQueued(photo);
      router.push('/scan/analysing');
    },
    [pathname],
  );
  const checkQueue = useQueuedPhotos(planSaved, sendQueued);
  const retry = () => {
    if (storedSession.offline) return storedSession.retry();
    showOffline(false);
    backToToday(); // Today shows the last known numbers (FR-150)
    checkQueue();
  };

  // An invite link opened before the plan was saved: now that it is, open it again.
  useEffect(() => {
    if (!ready || !planSaved) return;
    void takeToken().then((token) => token && router.push(`/groups/join?token=${token}`)).catch(() => undefined);
  }, [ready, planSaved]);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // The store knows the user by our id (D66); the subscription is read again whenever the app
  // comes back to the foreground, so a lapsed or unconfirmed subscription shows at once.
  const userId = planSaved ? (session?.user.id ?? null) : null;
  // The pink look (D148): reopens the screens of a reload that changed it, and follows the profile.
  useAccent(ready, userId);
  const cover = useResumeCover(ready, reduceMotion);
  useEffect(() => {
    if (!ready) return;
    void identify(userId);
    if (!userId) return;
    void refreshSubscription();
    const listener = AppState.addEventListener('change', (next) => next === 'active' && void refreshSubscription());
    return () => listener.remove();
  }, [ready, userId]);

  // The splash stays until the fonts, the stored session and, when signed in, whether the plan is
  // saved are all known.
  if (!ready) return cover.node;

  // Three states. Signed out: the welcome screen, the questions and sign-in/sign-up. Signed in with
  // a saved plan: the tabs. Signed in without one (the plan was never saved, or saving failed):
  // only the questions and the account screen, which saves it (app/(auth)/_layout.tsx narrows
  // this further). While a new sign-in's profile is read (hasProfile null) the user stays where
  // they are. Routes outside every guard (app/dev/, development builds only) are always reachable.
  return (
    <View style={styles.root}>
      {/* Light canvas (D144): dark status-bar icons. */}
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: cover.covered ? 'none' : reduceMotion ? 'fade' : 'default' }}>
        {/* An invite link (story 12) opens before sign-in too: the screen keeps the token. */}
        <Stack.Screen name="groups/join" />
        <Stack.Protected guard={!signedIn} redirectTo={planSaved ? '(tabs)' : '(auth)'}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={!planSaved}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={planSaved}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
          {/* Board 39 slides up over Today. */}
          <Stack.Screen name="add" options={sheet} />
          <Stack.Screen name="meal/[id]" />
          {/* Reminders (board 58) and the questions asked later (FR-161: boards 15, 13, 11). */}
          <Stack.Screen name="profile/reminders" />
          <Stack.Screen name="profile/notification-examples" />
          <Stack.Screen name="setup/notifications" />
          <Stack.Screen name="setup/meal-times" />
          <Stack.Screen name="setup/obstacles" />
          {/* Health data (board 14, story 11). */}
          <Stack.Screen name="setup/health-sync" />
          {/* What the dietitian knows (board 26). */}
          <Stack.Screen name="dietitian-notes" />
          {/* Weigh-in, weekly review, target reached, badges, weight history (boards 35, 36, 93, 37, 38). */}
          <Stack.Screen name="weigh-in" />
          <Stack.Screen name="weekly-review" />
          <Stack.Screen name="target-reached" options={{ gestureEnabled: false }} />
          <Stack.Screen name="badges" />
          <Stack.Screen name="weight-history" />
          {/* Story 12: the groups (board 67), a new private group (board 69), the invite link and
              the people blocked (board 98); the comments on a post (board 82, a sheet) and a
              report (board 96). */}
          <Stack.Screen name="groups/index" />
          <Stack.Screen name="groups/[id]" />
          <Stack.Screen name="groups/new" />
          <Stack.Screen name="groups/blocked" />
          <Stack.Screen name="groups/comments" options={sheet} />
          <Stack.Screen name="groups/report" />
          {/* The menu builder's: exclusions (board 12) and a menu meal (board 33). */}
          <Stack.Screen name="setup/exclusions" />
          <Stack.Screen name="menu/[mealId]" />
          {/* Story 6. Food search and a food (boards 47 to 49, 101); barcode and product (45, 46)
              are screens of the scan stack above. Manual entry (50), voice (51, a sheet), exercise
              (52), water (53, a sheet) and the day's details (54). */}
          <Stack.Screen name="food/search" />
          <Stack.Screen name="food/[id]" />
          <Stack.Screen name="food/manual" />
          <Stack.Screen name="food/voice" options={sheet} />
          <Stack.Screen name="exercise" />
          <Stack.Screen name="water" options={sheet} />
          <Stack.Screen name="day/[date]" />
          {/* Story 7: the trial screen (board 20) with its two explanations (103, 109), the
              subscription (62, 104) and the guarantee's standing (110 to 115). */}
          <Stack.Screen name="paywall" />
          <Stack.Screen name="why" />
          <Stack.Screen name="guarantee" />
          <Stack.Screen name="profile/subscription" />
          <Stack.Screen name="profile/guarantee" />
          {/* Story 8: profile, personal details, nutrition goals, preferences, language, privacy,
              the privacy notice and support (boards 55 to 57, 59, 60, 64, 65, 107). */}
          <Stack.Screen name="profile/index" />
          <Stack.Screen name="profile/personal" />
          <Stack.Screen name="profile/nutrition-goals" />
          <Stack.Screen name="profile/preferences" />
          <Stack.Screen name="profile/language" />
          <Stack.Screen name="profile/privacy" />
          <Stack.Screen name="profile/privacy-notice" />
          <Stack.Screen name="profile/support" />
          {/* Story 9: the theme, the city and the weather's motion (board 31). */}
          <Stack.Screen name="profile/theme" />
          {/* Story 10: Ramadan mode (board 61). */}
          <Stack.Screen name="profile/ramadan" />
          {/* Story 13: invite a friend (board 63) and the home-screen widgets (board 66). */}
          <Stack.Screen name="profile/invite" />
          <Stack.Screen name="profile/widgets" />
          {/* The dietitian's list (D152, D155 (4)): camera, reading and checking (boards 170 to 173). */}
          <Stack.Screen name="list/camera" />
          <Stack.Screen name="list/reading" />
          <Stack.Screen name="list/check" />
        </Stack.Protected>
        {/* Story 13: invite link lands here (works signed out or signed in). */}
        <Stack.Screen name="invite" />
        {/* The legal texts open without an account (D160 (3), board 182). */}
        <Stack.Screen name="legal/[doc]" />
      </Stack>
      {planSaved && <GraceNotice />}
      {(queued || storedSession.offline) && (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <OfflineScreen onRetry={retry} />
        </View>
      )}
      {cover.node}
    </View>
  );
}

/** Board 106, once for each period the store has not confirmed yet (`grace`, FR-166): access
 * continues for 72 hours, and nobody is asked to pay. */
function GraceNotice() {
  const { t } = useTranslation('subscription');
  const { loaded, access, row } = useSubscription();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  useEffect(() => {
    if (loaded && access === 'grace') void firstGraceNotice(row).then((first) => first && setOpen(true));
  }, [loaded, access, row]);
  return (
    <Sheet visible={open} onClose={close} title={t('unverified.title')} message={t('unverified.text')}>
      <View style={styles.graceButtons}>
        <Button label={t('unverified.ok')} onPress={close} />
        <Button variant="quiet" label={t('unverified.restore')} onPress={() => void restore().then(close)} />
        <Button
          variant="text"
          label={t('unverified.support')}
          onPress={() => {
            close();
            router.push('/profile/support');
          }}
        />
      </View>
    </Sheet>
  );
}

/** Signed out at start although a session is stored, because renewing it failed for want of a
 * connection (supabase-js keeps the session then and renews it later by itself). */
function useStoredSessionOffline(signedOut: boolean) {
  const [offline, setOffline] = useState(false);
  const retry = useCallback(() => {
    void supabase.auth.getSession().then(({ error }) => setOffline(error !== null && isAuthRetryableFetchError(error)));
  }, []);
  useEffect(() => {
    if (signedOut) retry();
  }, [signedOut, retry]);
  return { offline: signedOut && offline, retry };
}

/** The reload of an accent switch (board 02's "Devam et", the theme screen): the canvas with the mark,
 * as the splash, over the welcome screen and the reopened screens, pushed without animation; it fades
 * out once they are in place. */
function useResumeCover(ready: boolean, reduceMotion: boolean) {
  const [covered, setCovered] = useState(resumePending);
  const opacity = useAnimatedValue(1);
  useEffect(() => {
    if (!ready || !covered) return;
    // ponytail: a fixed wait for the pushes (useAccent, same commit) to mount; a screen-ready signal if it shows.
    const timer = setTimeout(
      () => Animated.timing(opacity, { toValue: 0, duration: reduceMotion ? 0 : COVER_FADE, useNativeDriver: true }).start(() => setCovered(false)),
      COVER_WAIT,
    );
    return () => clearTimeout(timer);
  }, [ready, covered, reduceMotion, opacity]);
  const node = covered ? (
    <Animated.View style={[StyleSheet.absoluteFill, styles.cover, { opacity }]} pointerEvents="none">
      <BrandMark size={COVER_MARK} />
    </Animated.View>
  ) : null;
  return { covered, node };
}
const COVER_WAIT = 150;
const COVER_FADE = 200;
const COVER_MARK = 96;

/** A sheet slides up over the screen it was opened from, which stays visible behind it (boards 39, 51, 53). */
const sheet = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  graceButtons: { gap: space.xs },
  cover: { backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' },
});
