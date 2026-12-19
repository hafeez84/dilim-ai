// Pure: whether the auth server's answer to getUser means the stored session's user no longer exists
// (account deleted, database reset). No imports so `deno test` runs it.

/** A refusal (401, 403 "user_not_found", 404) ends the session; no connection (status 0, or an
 * error without a status) or a server fault (5xx) does not: the user stays signed in offline. */
export function sessionIsGone(error: { status?: number } | null): boolean {
  return error?.status === 401 || error?.status === 403 || error?.status === 404;
}
