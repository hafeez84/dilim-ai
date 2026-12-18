// Run from the project root: deno test -A mobile/src/
import { equal } from 'node:assert/strict';

import { noteRefusal, refusal } from './refusal.ts';

Deno.test('noteRefusal: a refused AI call waits for Today with its screen (boards 20 and 64)', () => {
  let heard = 0;
  const stop = refusal.subscribe(() => heard++);
  equal(noteRefusal('daily_limit'), false); // shown by the screen that sent it
  equal(refusal.due(), null);
  equal(noteRefusal('subscription_required'), true);
  equal(refusal.due(), '/paywall');
  equal(noteRefusal('consent_required'), true);
  equal(refusal.due(), '/profile/privacy'); // the latest refusal wins
  refusal.take();
  equal(refusal.due(), null);
  equal(heard, 3);
  stop();
  noteRefusal('consent_required');
  equal(heard, 3);
  refusal.take();
});
