// Run from the project root: deno test -A mobile/src/
import { equal } from 'node:assert/strict';

import { sessionIsGone } from './sessionGone.ts';

Deno.test('a refused session is gone, an offline or failing server is not', () => {
  equal(sessionIsGone({ status: 403 }), true); // user_not_found, as the local stack answers
  equal(sessionIsGone({ status: 401 }), true);
  equal(sessionIsGone({ status: 0 }), false); // AuthRetryableFetchError: no connection
  equal(sessionIsGone({ status: 503 }), false);
  equal(sessionIsGone({}), false);
  equal(sessionIsGone(null), false);
});
