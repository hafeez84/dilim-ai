// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { answerOf, questionOf, scanSlot } from './scanView.ts';

const next = { slot: 'breakfast', time: '08:00', budget: 460 } as const;

Deno.test('D1: at night the camera names the slot the server will choose, not the next planned meal', () => {
  // 01:47: breakfast is the next planned meal, but a photo is an evening snack (chooseSlot)
  deepEqual(scanSlot(undefined, { next, entrySlot: 'evening_snack' }), { slot: 'evening_snack', budget: undefined });
});

Deno.test('D1: the budget is shown only when the slot is the next meal', () => {
  deepEqual(scanSlot(undefined, { next, entrySlot: 'breakfast' }), { slot: 'breakfast', budget: 460 });
  deepEqual(scanSlot('lunch', { next, entrySlot: 'breakfast' }), { slot: 'lunch', budget: undefined });
});

Deno.test('D1: without Today the slot is a snack', () => {
  deepEqual(scanSlot(undefined, undefined), { slot: 'snack', budget: undefined });
});

Deno.test('board 100: one question, and a tap on an option is the whole answer (D138, D139)', () => {
  const rice = { key: 'rice_fat', text: 'Pilav neyle pişti?', options: ['Tereyağı', 'Sıvı yağ', 'Yağsız', 'Bilmiyorum'] };
  equal(questionOf([rice]), rice);
  equal(questionOf([]), null);
  equal(questionOf(undefined), null);
  deepEqual(answerOf(rice, 'Sıvı yağ'), { rice_fat: 'Sıvı yağ' });
});
