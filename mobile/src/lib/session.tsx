import type { Session } from '@supabase/supabase-js';
import { getCalendars, getLocales, useCalendars } from 'expo-localization';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { appLanguage } from './format';
import { changeLanguage } from './i18n';
import { sessionIsGone } from './sessionGone';
import { supabase } from './supabase';
import { clearWidget } from './widget';

type SessionState = {
  /** True until the stored session is read and, for a signed-in user, whether the plan is saved. */
  loading: boolean;
  session: Session | null;
  /**
   * Whether the user's profile row exists (written with the plan by onboarding-complete). Null
   * while signed out and while it is being read after a sign-in.
   */
  hasProfile: boolean | null;
  /** Call after onboarding-complete succeeded: the signed-in app opens. */
  profileSaved: () => void;
  /** profiles.timezone, which follows the phone's time zone; null while unknown. A screen that
   * counts days reloads when it changes. */
  timeZone: string | null;
};

const SessionContext = createContext<SessionState>({ loading: true, session: null, hasProfile: null, profileSaved: () => {}, timeZone: null });

/** Days follow the phone's time zone (spec.md, edge cases: the user travels), so the profile, which
 * the server counts days by, takes the phone's zone when they differ. Returns the zone in force. */
async function followPhone(userId: string, stored: string, phone: string | null | undefined): Promise<string> {
  if (!phone || phone === stored) return stored;
  const { error } = await supabase.from('profiles').update({ timezone: phone }).eq('id', userId);
  return error ? stored : phone;
}

/** Reads the stored session once (INITIAL_SESSION), then follows sign-in, refresh and sign-out. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<{ userId: string; exists: boolean; timeZone: string | null } | null>(null);
  const userId = session?.user.id;
  // Re-renders when the phone's settings change (expo-localization).
  const phoneZone = useCalendars()[0]?.timeZone;

  useEffect(() => {
    // ponytail: offline with an expired access token, INITIAL_SESSION is null although the session
    // is still stored, so the welcome screen shows until the next refresh succeeds. Check the
    // stored session here if that matters before the offline screen (board 83) is built.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) return;
      // Signed out: the phone's language, then the home-screen widget shows no one's numbers, in it.
      void changeLanguage(appLanguage(null, getLocales()[0]?.languageCode)).then(clearWidget, clearWidget);
      setBooted(true); // nothing else to wait for
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Read outside the auth callback: the client must not wait on itself inside it. The time zone is
  // followed, and the profile's language applied, before the app opens, so the first screens
  // already count days by the phone's zone and speak the language chosen on board 60.
  useEffect(() => {
    if (!userId) return;
    let current = true;
    void supabase
      .from('profiles')
      .select('timezone, language')
      .eq('id', userId)
      .maybeSingle()
      .overrideTypes<{ timezone: string; language: string } | null, { merge: false }>()
      .then(async ({ data, error }) => {
        // No profile: the session may belong to a user who no longer exists (deleted on another
        // phone, database reset); the access token is still valid, so only the server knows.
        // Ending it locally returns the app to the welcome screen (SIGNED_OUT above).
        if (!error && !data && sessionIsGone((await supabase.auth.getUser()).error)) {
          await supabase.auth.signOut({ scope: 'local' });
          return;
        }
        const timeZone = data ? await followPhone(userId, data.timezone, getCalendars()[0]?.timeZone) : null;
        if (data) await changeLanguage(appLanguage(data.language, getLocales()[0]?.languageCode));
        if (!current) return;
        // ponytail: a failed read (no connection) counts as a saved plan, so a returning user is not
        // sent back to sign-up; a user without one meets the tabs' own error state until the next launch.
        setProfile({ userId, exists: error !== null || data !== null, timeZone });
        setBooted(true);
      });
    return () => {
      current = false;
    };
  }, [userId]);

  // The phone's zone changed while the app runs (a flight): the profile follows it.
  const known = userId && profile?.userId === userId ? profile.timeZone : null;
  useEffect(() => {
    if (!userId || !known) return;
    let current = true;
    void followPhone(userId, known, phoneZone).then((timeZone) => {
      if (current && timeZone !== known) setProfile((p) => (p?.userId === userId ? { ...p, timeZone } : p));
    });
    return () => {
      current = false;
    };
  }, [userId, known, phoneZone]);

  const value: SessionState = {
    loading: !booted,
    session,
    hasProfile: userId && profile?.userId === userId ? profile.exists : null,
    profileSaved: () => {
      // onboarding-complete wrote the phone's zone (app/(auth)/sign-up.tsx).
      if (userId) setProfile({ userId, exists: true, timeZone: getCalendars()[0]?.timeZone ?? null });
    },
    timeZone: known,
  };
  return <SessionContext value={value}>{children}</SessionContext>;
}

export const useSession = () => use(SessionContext);
