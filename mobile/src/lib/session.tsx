import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type SessionState = { loading: boolean; session: Session | null };

const SessionContext = createContext<SessionState>({ loading: true, session: null });

/** Reads the stored session once (INITIAL_SESSION), then follows sign-in, refresh and sign-out. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ loading: true, session: null });

  useEffect(() => {
    // ponytail: offline with an expired access token, INITIAL_SESSION is null although the session
    // is still stored, so the welcome screen shows until the next refresh succeeds. Check the
    // stored session here if that matters before the offline screen (board 83) is built.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setState({ loading: false, session }));
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export const useSession = () => use(SessionContext);
