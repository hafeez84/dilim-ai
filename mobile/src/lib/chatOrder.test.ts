// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { byTime } from './chatOrder.ts';

const at = '2026-12-23T07:00:00.000+00:00';
const row = (id: string, role: 'user' | 'assistant', template: string | null, created_at = at) => ({ id, role, template, created_at });

Deno.test('byTime: written together, the trial reminder ranks as the dietitian\'s own message, after the morning one', () => {
  const rows = [
    row('answer', 'assistant', null),
    row('trial', 'assistant', 'trial_ending'),
    row('question', 'user', null),
    row('morning', 'assistant', 'morning'),
  ];
  deepEqual(rows.sort(byTime).map((r) => r.id), ['question', 'morning', 'trial', 'answer']);
});

Deno.test('byTime: time comes first; an unknown template still ranks after the user', () => {
  const rows = [
    row('later', 'user', null, '2026-12-23T08:00:00.000+00:00'),
    row('new', 'assistant', 'something_new'),
    row('mine', 'user', null),
  ];
  deepEqual(rows.sort(byTime).map((r) => r.id), ['mine', 'new', 'later']);
});
