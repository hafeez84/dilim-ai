// Pure helpers for friend invitations (story 13, board 63, D87). No imports so `deno test` runs it.

/** The invite link carried in the system share sheet. */
export const inviteUrl = (code: string) => `dilimai://invite?code=${code}`;

const CODE = /^[0-9A-Z]{8}$/;

/** The invite code from a `code` search parameter, or null when missing/malformed. */
export function codeFrom(value: string | string[] | undefined): string | null {
  const raw = typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

/** The invite field of the onboarding-complete body: sent only when a code was kept. */
export const inviteField = (code: string | undefined) => (code ? { invite_code: code } : {});
