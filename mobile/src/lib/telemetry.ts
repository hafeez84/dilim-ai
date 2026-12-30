// Crash reports and analytics through Firebase (D157). The only place the app talks to Firebase.
// A build without its two files (app.config.ts) links no native Firebase: then every function here
// does nothing. Crash reports are on by default; analytics follows "Kullanım istatistikleri" on the
// privacy screen (board 64), off by default and kept on the phone. No user id is ever set: Firebase
// counts by its own random app-instance id, never the e-mail or the Supabase id.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TurboModuleRegistry } from 'react-native';

import { cleanEvent, screenName, type EventName, type EventParams } from './telemetryEvents';

type Firebase = {
  analytics: typeof import('@react-native-firebase/analytics');
  crashlytics: typeof import('@react-native-firebase/crashlytics');
};

/** The packages, loaded only when the build has their native module: importing them without it
 * throws at once ("Native module NativeRNFBTurboApp is not registered", the name in
 * @react-native-firebase/app's internal constants). */
const firebase: Promise<Firebase | null> = TurboModuleRegistry.get('NativeRNFBTurboApp')
  ? Promise.all([import('@react-native-firebase/analytics'), import('@react-native-firebase/crashlytics')])
      .then(([analytics, crashlytics]) => ({ analytics, crashlytics }))
      .catch(() => null)
  : Promise.resolve(null);

const ANALYTICS_KEY = 'telemetry.analytics';
let analyticsOn = false;

/** Where an error was caught. */
export type ErrorContext = 'root' | 'offline' | 'function';

/** The switch as stored on the phone (off when never set). */
export async function analyticsEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(ANALYTICS_KEY).catch(() => null)) === 'on';
}

/** Turns analytics on or off and remembers it. Ad storage and personalisation stay denied. */
export async function setAnalytics(on: boolean): Promise<void> {
  await AsyncStorage.setItem(ANALYTICS_KEY, on ? 'on' : 'off').catch(() => undefined);
  await applyAnalytics(on);
}

async function applyAnalytics(on: boolean) {
  analyticsOn = on;
  const fb = await firebase;
  if (!fb) return;
  const analytics = fb.analytics.getAnalytics();
  await fb.analytics.setConsent(analytics, { analytics_storage: on, ad_storage: false, ad_user_data: false, ad_personalization: false });
  await fb.analytics.setAnalyticsCollectionEnabled(analytics, on);
}

/** At start (app/_layout.tsx): Crashlytics takes the uncaught JS errors from here on, and the
 * stored switch goes to Firebase, which starts with analytics off. */
export async function startTelemetry(): Promise<void> {
  const fb = await firebase;
  if (!fb) return;
  fb.crashlytics.getCrashlytics();
  await applyAnalytics(await analyticsEnabled()).catch(() => undefined);
}

/** A screen, by its route pattern (useSegments()), never by its values. */
export function logScreen(segments: string[]): void {
  const name = screenName(segments);
  void firebase.then((fb) => {
    if (fb && analyticsOn) return fb.analytics.logScreenView(fb.analytics.getAnalytics(), { screen_name: name, screen_class: name });
  }).catch(() => undefined);
}

/** An action from the list in telemetryEvents.ts; keys and values outside it are dropped. */
export function logEvent(name: EventName, params: EventParams = {}): void {
  const event = cleanEvent(name, params);
  void firebase.then((fb) => {
    if (fb && analyticsOn && event) fb.analytics.logEvent(fb.analytics.getAnalytics(), event.name, event.params);
  });
}

/** A caught error, as a non-fatal crash report. Its message must name no health data. */
export function recordError(error: unknown, context: ErrorContext): void {
  void firebase.then((fb) => {
    if (!fb) return;
    const crashlytics = fb.crashlytics.getCrashlytics();
    fb.crashlytics.log(crashlytics, context);
    fb.crashlytics.recordError(crashlytics, error instanceof Error ? error : new Error(String(error)), context);
  });
}

/** Development only: a native crash, to see a report arrive (shown after the next start). */
export function testCrash(): void {
  if (__DEV__) void firebase.then((fb) => fb?.crashlytics.crash(fb.crashlytics.getCrashlytics()));
}
