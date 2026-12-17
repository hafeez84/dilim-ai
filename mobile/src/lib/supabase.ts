import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store';
import { AppState } from 'react-native';

// The session lives in the Keychain (iOS) and the Keystore (Android) through expo-secure-store.
// Some iOS versions refuse values over about 2,048 bytes and a session is larger, so each value
// is split into pieces of at most 600 characters (UTF-16), which is at most 1,800 bytes.
const PIECE = 600;

const secureStorage: SupportedStorage = {
  async getItem(key) {
    const count = Number(await getItemAsync(`${key}.n`));
    if (!count) return null;
    const pieces = await Promise.all(Array.from({ length: count }, (_, i) => getItemAsync(`${key}.${i}`)));
    return pieces.every((p) => p !== null) ? pieces.join('') : null;
  },
  async setItem(key, value) {
    const old = Number(await getItemAsync(`${key}.n`));
    const count = Math.ceil(value.length / PIECE);
    for (let i = 0; i < count; i++) await setItemAsync(`${key}.${i}`, value.slice(i * PIECE, (i + 1) * PIECE));
    await setItemAsync(`${key}.n`, String(count));
    for (let i = count; i < old; i++) await deleteItemAsync(`${key}.${i}`);
  },
  async removeItem(key) {
    const count = Number(await getItemAsync(`${key}.n`));
    await deleteItemAsync(`${key}.n`);
    for (let i = 0; i < count; i++) await deleteItemAsync(`${key}.${i}`);
  },
};

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !key) throw new Error('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY must be set (mobile/.env)');

// Creating the client only reads the stored session; nothing is sent until a session exists
// (a stored one is refreshed) or the user signs in.
export const supabase = createClient(url, key, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh the session only while the app is in the foreground (Supabase guide for React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
