/** The message key for a menu error that has no screen of its own (when errorShown returns false). */
export function menuErrorKey(error: { code: string }): 'limit' | 'error' {
  return error.code === 'daily_limit' ? 'limit' : 'error';
}
