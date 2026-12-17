import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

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
};

const SessionContext = createContext<SessionState>({ loading: true, session: null, hasProfile: null, profileSaved: () => {} });

/** Reads the stored session once (INITIAL_SESSION), then follows sign-in, refresh and sign-out. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<{ userId: string; exists: boolean } | null>(null);
  const userId = session?.user.id;

  useEffect(() => {
    // ponytail: offline with an expired access token, INITIAL_SESSION is null although the session
    // is still stored, so the welcome screen shows until the next refresh succeeds. Check the
    // stored session here if that matters before the offline screen (board 83) is built.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setBooted(true); // signed out: nothing else to wait for
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Read outside the auth callback: the client must not wait on itself inside it.
  useEffect(() => {
    if (!userId) return;
    let current = true;
    void supabase
      .from('profiles')
      .select('id')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!current) return;
        // ponytail: a failed read (no connection) counts as a saved plan, so a returning user is not
        // sent back to sign-up; a user without one meets the tabs' own error state until the next launch.
        setProfile({ userId, exists: error !== null || data !== null });
        setBooted(true);
      });
    return () => {
      current = false;
    };
  }, [userId]);

  const value: SessionState = {
    loading: !booted,
    session,
    hasProfile: userId && profile?.userId === userId ? profile.exists : null,
    profileSaved: () => {
      if (userId) setProfile({ userId, exists: true });
    },
  };
  return <SessionContext value={value}>{children}</SessionContext>;
}

export const useSession = () => use(SessionContext);
