// Health data provider (story 11, D89): the phone's health store sits behind this interface.
// HealthKit (iOS) and Health Connect (Android) live in healthNative.ts. The development provider
// stands in, in a development build with config.devHealthProvider on, only where the phone has no
// health store (an Android phone without Health Connect, the web). Shape follows purchases.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { config } from './config';
import type { HealthRead } from './healthSync';
import { useEffect } from 'react';

import { localToday } from './day';
import { nativeHealthProvider } from './healthNative';
import { healthRowsToWrite, isoDate, syncRange } from './healthSync';
import type { IsoDate } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';

export type { HealthDay, HealthRead, HealthWeight } from './healthSync';
export type HealthPermission = 'granted' | 'denied';

export interface HealthProvider {
  /** Whether health data can be read on this phone. */
  available(): Promise<boolean>;
  /** Asks for permission (board 74 is the phone's own sheet). */
  requestPermission(): Promise<HealthPermission>;
  /** Reads steps, exercise minutes and weight readings for the day range [from, to] (inclusive). */
  read(from: IsoDate, to: IsoDate): Promise<HealthRead>;
  /** Steps between two moments, phone and watch merged (the move reminder of D146). */
  steps(start: Date, end: Date): Promise<number>;
}

// Board 14's sample: 6,240 steps, 35 minutes of walking, no weight. Dev only (__DEV__), like the
// development purchase mode (D66) - never in a release build.
const devProvider: HealthProvider = {
  available: async () => true,
  async requestPermission() {
    return 'granted';
  },
  async read(_from: IsoDate, to: IsoDate): Promise<HealthRead> {
    return { days: [{ date: to, steps: 6240, exerciseMinutes: 35 }], weights: [] };
  },
  // Sitting still, so that the move reminder can be seen in development.
  steps: async () => 0,
};

/** The health provider for this phone, or null when it has none: the phone's own store first, the
 * development stand-in only where there is no store. */
export async function getHealthProvider(): Promise<HealthProvider | null> {
  if (nativeHealthProvider && (await nativeHealthProvider.available().catch(() => false))) return nativeHealthProvider;
  return __DEV__ && config.devHealthProvider ? devProvider : null;
}

const key = (userId: string) => `health:connected:${userId}`;

/** Whether the user has connected health data on this phone (per-phone, like other local switches). */
export async function isHealthConnected(userId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(key(userId))) === '1';
}

export async function setHealthConnected(userId: string, connected: boolean): Promise<void> {
  if (connected) await AsyncStorage.setItem(key(userId), '1');
  else await AsyncStorage.removeItem(key(userId));
}

const lastSyncKey = (userId: string) => `health:lastSync:${userId}`;

/** The last day health data was synced for this user (local date), or null: a stored value that is
 * not a calendar date counts as never synced. */
export async function getLastSyncDate(userId: string): Promise<IsoDate | null> {
  return isoDate(await AsyncStorage.getItem(lastSyncKey(userId)));
}

export async function setLastSyncDate(userId: string, date: IsoDate): Promise<void> {
  await AsyncStorage.setItem(lastSyncKey(userId), date);
}

/** Reads the provider and writes activity_days / weigh_ins for the sync range. Silent on failure. */
export async function syncHealthNow(userId: string, today: IsoDate): Promise<void> {
  const connected = await isHealthConnected(userId);
  if (!connected) return;
  const provider = await getHealthProvider();
  if (!provider) return;

  const last = await getLastSyncDate(userId);
  const { from, to } = syncRange(today, last);
  const read = await provider.read(from, to);

  const existing = await supabase
    .from('weigh_ins')
    .select('local_date')
    .gte('local_date', from)
    .lte('local_date', to)
    .overrideTypes<{ local_date: IsoDate }[], { merge: false }>();
  if (existing.error) return;
  const existingDates = new Set(existing.data.map((r) => r.local_date));

  const rows = healthRowsToWrite(read, existingDates);

  if (rows.activityDays.length > 0) {
    const { error } = await supabase.from('activity_days').upsert(
      rows.activityDays.map((r) => ({ user_id: userId, ...r })),
      { onConflict: 'user_id,local_date' },
    );
    if (error) return;
  }

  if (rows.weighIns.length > 0) {
    const { error } = await supabase.from('weigh_ins').insert(rows.weighIns.map((r) => ({ user_id: userId, ...r })));
    if (error) return;
  }

  await setLastSyncDate(userId, to);
}

/**
 * Syncs health data when the app opens for a signed-in user with a saved plan. Wire this in the
 * root layout like `useReminders(planSaved)` (same "open for a signed-in user" place).
 */
export function useHealthSync(planSaved: boolean) {
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  useEffect(() => {
    if (!planSaved || !userId || !timeZone) return;
    const today = localToday(timeZone);
    void syncHealthNow(userId, today).catch(() => undefined);
  }, [planSaved, userId, timeZone]);
}
