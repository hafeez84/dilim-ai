// Story 9's data on the phone: the theme settings (profiles.theme, weather_motion, city), the city's
// row of `weather_cache` (build-state/s9-shapes.md), and the city from one location reading (D72).
// weatherView.ts holds the pure, tested parts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useIsFocused } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';

import cities from '../../../supabase/functions/_shared/cities_tr.json';
import { PARAMS, type Theme } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';
import { compareTr, freshWeather, nearestProvince, type Weather, type WeatherRow } from './weatherView';

/** The settings columns of the theme screen (board 31) and the city's weather, if any. */
export type Look = { theme: Theme; weather_motion: boolean; city: string | null; weather: Weather | null };

export type LookPatch = Partial<Pick<Look, 'theme' | 'weather_motion' | 'city'>>;

/** The 81 province names for the city list, in Turkish alphabetical order. */
export const provinceNames: readonly string[] = cities.map((c) => c.name).sort(compareTr);

export async function loadLook(userId: string): Promise<Look> {
  const profile = await supabase
    .from('profiles')
    .select('theme, weather_motion, city')
    .eq('id', userId)
    .single()
    .overrideTypes<Omit<Look, 'weather'>, { merge: false }>();
  if (profile.error) throw profile.error;
  const { city } = profile.data;
  if (!city) return { ...profile.data, weather: null };
  // Every province has a row once `weather-refresh` has run; no row, or an old one, is no weather.
  const weather = await supabase
    .from('weather_cache')
    .select('temp_c, high_c, condition, fetched_at')
    .eq('city', city)
    .maybeSingle()
    .overrideTypes<WeatherRow | null, { merge: false }>();
  if (weather.error) throw weather.error;
  return { ...profile.data, weather: freshWeather(weather.data, new Date(), PARAMS.weatherMaxAgeHours) };
}

/** The last look known on this phone, shared by Today and the theme screen: a change saved on the
 * theme screen shows on Today at once (spec US9 scenario 2). */
let latest: { userId: string; look: Look } | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const remember = (userId: string, look: Look, store = true) => {
  latest = { userId, look };
  listeners.forEach((l) => l());
  // Removed at sign-out with Today's copy (the `today:` keys, profile.ts).
  if (store) void AsyncStorage.setItem(`today:look:${userId}`, JSON.stringify(look)).catch(() => undefined);
};

/** Settings columns the user's own session writes (D17); true when saved. */
export async function saveLook(userId: string, look: Look, patch: LookPatch): Promise<boolean> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (!error) remember(userId, { ...look, ...patch });
  return !error;
}

/** Today's look: the copy on the phone first, then the database on every focus. Null until one
 * answers; then Today draws the base look, as before story 9. */
export function useLook(): Look | null {
  const userId = useSession().session?.user.id;
  const focused = useIsFocused();
  const known = useSyncExternalStore(subscribe, () => latest);

  useEffect(() => {
    if (!userId) return;
    AsyncStorage.getItem(`today:look:${userId}`)
      .then((stored) => {
        if (stored && latest?.userId !== userId) remember(userId, JSON.parse(stored) as Look, false); // a fresh answer that came first wins
      })
      .catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    if (!userId || !focused) return;
    loadLook(userId)
      .then((fresh) => remember(userId, fresh))
      .catch(() => undefined); // no connection: the copy stays
  }, [userId, focused]);

  return known && known.userId === userId ? known.look : null;
}

/**
 * "Konumumu kullan" (board 31): the system asks for the location while the app is in use (board
 * 76), it is read once at the lowest accuracy (about 3 km) and matched to the nearest province on
 * the phone. Only the name leaves this function: the coordinates are not kept, logged or sent.
 * `denied`: refused now, the list stays; `blocked`: refused before and the phone will not ask again.
 */
export async function cityFromLocation(): Promise<{ city: string } | 'denied' | 'blocked'> {
  const before = await Location.getForegroundPermissionsAsync();
  if (before.status === 'denied' && !before.canAskAgain) return 'blocked';
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return 'denied';
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest });
  return { city: nearestProvince(coords.latitude, coords.longitude, cities) };
}
