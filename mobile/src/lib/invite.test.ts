// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { codeFrom, inviteField, inviteUrl } from './invite.ts';

Deno.test('inviteUrl builds the invite link', () => {
  equal(inviteUrl('AB12CD34'), 'dilimai://invite?code=AB12CD34');
});

Deno.test('the invite field is sent only when a code was kept', () => {
  deepEqual(inviteField('AB12CD34'), { invite_code: 'AB12CD34' });
  deepEqual(inviteField(undefined), {});
  equal('invite_code' in inviteField(undefined), false);
});

Deno.test('codeFrom accepts a well-formed code', () => {
  equal(codeFrom('AB12CD34'), 'AB12CD34');
});

Deno.test('codeFrom upper-cases and trims', () => {
  equal(codeFrom('  ab12cd34  '), 'AB12CD34');
});

Deno.test('codeFrom rejects malformed, missing, or wrong-shaped values', () => {
  for (const value of [undefined, '', '   ', 'ABC123', 'ABC123456', 'ABCD12*!', 'ab12cd3!']) {
    equal(codeFrom(value), null);
  }
  equal(codeFrom([]), null);
  equal(codeFrom(['ab12cd34', 'ZZZZZZZZ']), 'AB12CD34');
});
