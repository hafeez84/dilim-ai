// The invite link (story 13, D87): dilimai://invite?code=<8 chars>. A well-formed code is kept
// with the sign-up answers through the answers' own provider, so memory and storage agree, and
// the welcome screen opens; a malformed one is ignored. Nothing is shown. A user who already
// finished sign-up just lands on the app. The last link opened wins: a new code replaces an
// earlier one.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { codeFrom } from '@/lib/invite';
import { OnboardingProvider, useOnboarding } from '@/lib/onboardingStore';

export default function InviteScreen() {
  return (
    <OnboardingProvider>
      <KeepCode />
    </OnboardingProvider>
  );
}

function KeepCode() {
  const { code: raw } = useLocalSearchParams<{ code?: string | string[] }>();
  const { ready, set } = useOnboarding();
  const code = codeFrom(raw);
  /** The code kept by the last run, so the effect does not repeat on the answers' update. */
  const kept = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    // The provider reads the stored answers first: writing before would race that read.
    if (!ready || kept.current === code) return;
    kept.current = code;
    if (code) set({ inviteCode: code });
    router.replace('/');
  }, [ready, code, set]);

  return null;
}
