// Run from the project root: deno test -A mobile/src/
import { equal } from 'node:assert/strict';

import { menuErrorKey } from './menuErrorKey.ts';

Deno.test('daily_limit gets its own line; other menu errors keep the general one', () => {
  equal(menuErrorKey({ code: 'daily_limit' }), 'limit');
  equal(menuErrorKey({ code: 'invalid' }), 'error');
  equal(menuErrorKey({ code: 'ai_unavailable' }), 'error');
  equal(menuErrorKey({ code: 'no_changes_left' }), 'error');
  equal(menuErrorKey({ code: 'offline' }), 'error');
});
