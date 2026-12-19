// Plate photos taken without a connection wait on the phone and are sent when it returns (board
// 83, FR-027, FR-150), and the switch that shows board 83 over the app (app/_layout.tsx).
// The app has no network-state module, so "the connection returned" means a request to the
// server got an answer: checked every 15 seconds while a photo waits, when the app comes to the
// foreground, and when the user taps "Tekrar dene".
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/** One photo per key: a photo is several hundred kilobytes, and Android limits one value to 2 MB. */
const PREFIX = 'scanQueue:';
const CHECK_MS = 15_000;
const PROBE_TIMEOUT_MS = 5_000;

/** The menu meal the photo was taken for (board 33): kept so the queued photo logs back to it. */
export type QueuedMenu = { id: string; slot: string | null };

export type QueuedPhoto = {
  key: string;
  /** The resized JPEG as it is sent (base64). */
  image: string;
  /** When it was taken: the request's `local_time`, so it is advised for the meal it was taken for. */
  takenAt: string;
  stubCase?: string;
  /** The menu meal this photo belongs to; absent for photos queued before this field existed. */
  menu?: QueuedMenu;
};

export async function enqueue(photo: Omit<QueuedPhoto, 'key'>): Promise<string> {
  const key = `${PREFIX}${Date.now()}`;
  await AsyncStorage.setItem(key, JSON.stringify(photo));
  return key;
}

export const dequeue = (key: string) => AsyncStorage.removeItem(key);

async function oldest(): Promise<QueuedPhoto | null> {
  const [key] = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX)).sort();
  const raw = key === undefined ? null : await AsyncStorage.getItem(key);
  return key !== undefined && raw !== null ? { ...(JSON.parse(raw) as Omit<QueuedPhoto, 'key'>), key } : null;
}

/**
 * Development only: behave as if there were no connection. The simulator shares the Mac's network
 * and the local stack answers on the loopback address, so switching the network off does not cut
 * the app off from it. Set it with scripts/app-eval.mjs: `mod("src/lib/offlineQueue.ts").devOffline.on = true`.
 */
export const devOffline = { on: false };

/** True when the server answers at all (any status). */
export async function online(): Promise<boolean> {
  if (__DEV__ && devOffline.on) return false;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '' },
      signal: abort.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Board 83 over the whole app: shown when a photo went into the queue.
let gate = false;
const listeners = new Set<() => void>();
export function showOffline(shown: boolean) {
  gate = shown;
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const useOfflineGate = () => useSyncExternalStore(subscribe, () => gate);

/**
 * While `enabled`, hands the oldest waiting photo to `send` once the server answers. Returns a
 * function that checks at once ("Tekrar dene"). `send` should ignore a photo while a scan runs.
 */
export function useQueuedPhotos(enabled: boolean, send: (photo: QueuedPhoto) => void): () => void {
  const check = useCallback(async () => {
    const photo = await oldest();
    if (photo && (await online())) send(photo);
  }, [send]);

  useEffect(() => {
    if (!enabled) return;
    void check();
    const timer = setInterval(() => void check(), CHECK_MS);
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      clearInterval(timer);
      foreground.remove();
    };
  }, [enabled, check]);

  return useCallback(() => void check(), [check]);
}
