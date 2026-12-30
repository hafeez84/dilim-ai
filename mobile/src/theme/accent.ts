// The pink look (D148) at run time. The screens read `colors` once, when their modules load (113
// files build their styles with StyleSheet.create at module scope, some keep colours in module
// constants), so re-rendering or remounting cannot reach them. The accent is therefore applied
// before any screen module loads (boot.ts reads the copy on this phone synchronously), and a
// change reloads the JavaScript (expo's reloadAppAsync, release and debug builds alike), after
// which the app reopens the screens the user was on.
import { reloadAppAsync } from 'expo';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import { ACCENT_KEY, bootedAccent, readSync as read } from './boot';
import { accentFor, type Accent } from './tokens';

const RESUME = 'dilim.accent.resume';

let current: Accent = bootedAccent;

/** This start is the reload of a switch: the root layout covers the welcome screen and the reopened
 * screens' pushes until they are in place. */
export const resumePending = read(RESUME) !== null;

export const currentAccent = () => current;

/**
 * Keeps `accent` on this phone and, when it differs from the one in force, reloads the app and then
 * opens `resume` (one push each, so back works as before). Resolves false when nothing changed.
 */
export async function switchAccent(accent: Accent, resume: Href[] = []): Promise<boolean> {
  if (accent === current) return false;
  await SecureStore.setItemAsync(ACCENT_KEY, accent);
  await SecureStore.setItemAsync(RESUME, JSON.stringify(resume));
  current = accent;
  await reloadAppAsync('accent');
  return true;
}

/**
 * Root layout, once the stack is mounted: opens the screens of the reload that changed the accent,
 * and keeps the phone's accent in line with the signed-in user's profile (a sign-in on a new phone,
 * a change on another phone).
 */
export function useAccent(ready: boolean, userId: string | null) {
  useEffect(() => {
    if (!ready) return;
    const resume = read(RESUME);
    if (resume === null) return;
    void SecureStore.deleteItemAsync(RESUME).catch(() => undefined);
    try {
      for (const href of JSON.parse(resume) as Href[]) router.push(href);
    } catch {
      // a broken entry: stay where the app opened
    }
  }, [ready]);

  useEffect(() => {
    if (!ready || !userId) return;
    void supabase
      .from('profiles')
      .select('sex, accent')
      .eq('id', userId)
      .maybeSingle()
      .overrideTypes<{ sex: string; accent: Accent | null } | null, { merge: false }>()
      .then(({ data }) => data && switchAccent(accentFor(data.sex, data.accent)));
  }, [ready, userId]);
}

/** The theme screen's choice: saved with the profile, then applied. False when not saved. */
export async function chooseAccent(userId: string, accent: Accent, resume: Href[]): Promise<boolean> {
  const { error } = await supabase.from('profiles').update({ accent }).eq('id', userId);
  if (error) return false;
  await switchAccent(accent, resume);
  return true;
}
