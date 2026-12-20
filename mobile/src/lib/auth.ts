// Sign-in: Apple and Google where they are switched on; the six-digit e-mail code only in
// development builds (decisions.md D26, D115). Every function answers with a code the screens turn into a message; none throws.
import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { config } from './config';
import { supabase } from './supabase';

export type AuthErrorCode =
  | 'invalid_email'
  | 'wrong_code'
  | 'expired_code'
  | 'rate_limited'
  | 'offline'
  | 'cancelled'
  | 'unknown';

/** `givenName`: the first name a provider gave at the first sign-in (Apple), passed on to the profile. */
export type AuthResult = { ok: true; givenName?: string } | { ok: false; code: AuthErrorCode };

const ok: AuthResult = { ok: true };
const fail = (code: AuthErrorCode): AuthResult => ({ ok: false, code });

function codeOf(error: unknown): AuthErrorCode {
  if (isAuthRetryableFetchError(error)) return 'offline';
  if (isAuthApiError(error)) {
    if (error.status === 429) return 'rate_limited';
    if (error.code === 'validation_failed' || error.code === 'email_address_invalid') return 'invalid_email';
  }
  return 'unknown';
}

// ------------------------------------------------------------------------------ e-mail code

/** The last code requested in this run of the app: the resend countdown and the expiry come from it. */
let lastCode: { email: string; sentAt: number } | null = null;

export const normaliseEmail = (text: string) => text.trim().toLowerCase();

/** Seconds until a new code may be requested for this address; 0 when it may be now. */
export function resendWait(email: string, now = Date.now()): number {
  if (lastCode?.email !== email) return 0;
  return Math.max(0, Math.ceil(config.emailCode.resendSeconds - (now - lastCode.sentAt) / 1000));
}

/**
 * Sends a sign-in code, creating the user when the address is new. Within a minute of the last
 * code to the same address nothing is sent: that code is still valid (going back and forth between
 * boards 71 and 72 does not hit the server's limit).
 */
export async function sendEmailCode(email: string): Promise<AuthResult> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('invalid_email');
  if (resendWait(email) > 0) return ok;
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) return fail(codeOf(error));
  lastCode = { email, sentAt: Date.now() };
  return ok;
}

/** Signs in with the code. The server gives one answer for a wrong and an expired code; the
 * code's age tells them apart. */
export async function verifyEmailCode(email: string, code: string): Promise<AuthResult> {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (!error) {
    lastCode = null;
    return ok;
  }
  if (isAuthApiError(error) && error.code === 'otp_expired') {
    const age = lastCode?.email === email ? Date.now() - lastCode.sentAt : Infinity;
    return fail(age > config.emailCode.expirySeconds * 1000 ? 'expired_code' : 'wrong_code');
  }
  return fail(codeOf(error));
}

// ------------------------------------------------------------------------------------ Apple

/** Whether to show the Apple button: switched on in the configuration and offered by the phone. */
export async function appleAvailable(): Promise<boolean> {
  return config.authProviders.apple && Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync());
}

/**
 * The system sheet, then a Supabase session from Apple's identity token (Supabase guide "Login
 * with Apple", Expo). Apple gives the name only at the first sign-in: `givenName` is passed on so
 * Today can greet the user; nothing else of it is kept.
 */
export async function signInWithApple(): Promise<AuthResult> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) return fail('unknown');
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    if (error) return fail(codeOf(error));
    return { ok: true, givenName: credential.fullName?.givenName ?? undefined };
  } catch (e) {
    const cancelled = typeof e === 'object' && e !== null && 'code' in e && e.code === 'ERR_REQUEST_CANCELED';
    return fail(cancelled ? 'cancelled' : 'unknown');
  }
}

// ----------------------------------------------------------------------------------- Google

// ponytail: Google's native module is added when its client IDs exist (D26); until then the flag
// stays off and this answers like any failed sign-in.
export const signInWithGoogle = async (): Promise<AuthResult> => fail('unknown');

// --------------------------------------------------------------------------------- sign-out

export async function signOut(): Promise<AuthResult> {
  const { error } = await supabase.auth.signOut();
  return error ? fail(codeOf(error)) : ok;
}
