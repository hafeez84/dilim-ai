// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import {
  addHours,
  currentSlot,
  foldOptions,
  isDrink,
  listWeek,
  optionOfMeal,
  sleepNote,
  slotOfMeal,
  trOf,
  trTime,
  waterNoteMl,
  weekCounts,
  type Slot,
} from './listView.ts';

const item = (name: string, food_id: string | null, unit: string | null = null, fixed = false) => ({ name, food_id, unit, fixed });
const option = (items: Slot['options'][number]['items'], days: number | null = null) => ({ days_min: days, days_max: days, kcal: 100, items });
// Selin's list (listRoute.ts SELIN_READING), the parts this file reads.
const slots: Slot[] = [
  { title: 'Sabah uyanınca', kind: null, start: null, end: null, options: [option([item('ılık su', null, 'bardak', true)])] },
  { title: 'Kahvaltı', kind: 'breakfast', start: '08:30', end: '09:30', options: [option([item('ekmek', 'bread'), item('beyaz peynir', 'cheese')]), option([item('ekmek', 'bread'), item('lor', 'lor')])] },
  { title: 'Ara öğün 1', kind: 'snack', start: '10:30', end: '11:00', options: [option([item('elma', 'apple')]), option([item('armut', 'pear')])] },
  { title: 'Öğle', kind: 'lunch', start: '13:00', end: '13:30', options: [option([item('mercimek çorbası', 'soup')])] },
  { title: 'Ara öğün 2', kind: 'snack', start: '16:00', end: '16:30', options: [option([item('portakal', 'orange')])] },
  {
    title: 'Akşam',
    kind: 'dinner',
    start: '19:00',
    end: '19:30',
    options: [
      option([item('taze fasulye', 'beans'), item('bulgur pilavı', 'bulgur')], 4),
      option([item('sebze çorbası', 'veg'), item('ızgara tavuk göğsü', 'chicken'), item('ekmek', 'bread')], 3),
      option([item('sebze çorbası', 'veg'), item('ızgara hindi göğsü', 'turkey'), item('ekmek', 'bread')]),
    ],
  },
  { title: 'Gece', kind: 'evening_snack', start: '21:00', end: null, options: [option([item('kefir', 'kefir', 'su bardağı', true)])] },
];

Deno.test('a logged meal belongs to the list slot of its kind that has started (two snacks)', () => {
  equal(slotOfMeal(slots, 'snack', '10:40'), 2);
  equal(slotOfMeal(slots, 'snack', '16:15'), 4);
  equal(slotOfMeal(slots, 'snack', '07:00'), 2); // before any snack: the first
  equal(slotOfMeal(slots, 'breakfast', '08:45'), 1);
  equal(slotOfMeal(slots, 'iftar', '18:00'), null);
});

Deno.test('the option eaten is the one sharing most foods; a swap keeps the others', () => {
  equal(optionOfMeal(slots[1]!, ['bread', 'lor']), 1);
  equal(optionOfMeal(slots[5]!, ['veg', 'palamut', 'bread']), 1); // chicken swapped for bonito: a tie with 3 goes to the first
  equal(optionOfMeal(slots[5]!, ['veg', 'turkey', 'bread']), 2);
  equal(optionOfMeal(slots[2]!, ['palamut']), null);
});

Deno.test('Today shows the first meal slot not logged whose time has not passed (boards 174, 179)', () => {
  equal(currentSlot(slots, new Set([1, 2, 3, 4]), '19:05'), 5);
  equal(currentSlot(slots, new Set([1, 2, 3, 4, 5]), '21:10'), 6);
  equal(currentSlot(slots, new Set(), '12:00'), 3); // breakfast and snack passed unlogged: lunch is next
  equal(currentSlot(slots, new Set(), '23:00'), 6); // all passed: the last open one
  equal(currentSlot(slots, new Set([1, 2, 3, 4, 5, 6]), '22:00'), null);
});

Deno.test('the list week runs seven days from the day it was confirmed (board 177: 24–30 Aralık)', () => {
  deepEqual(listWeek('2026-12-24', '2026-12-28'), { start: '2026-12-24', end: '2026-12-30' });
  deepEqual(listWeek('2026-12-24', '2026-12-31'), { start: '2026-12-31', end: '2027-01-06' });
  deepEqual(listWeek('2026-12-28', '2026-12-28'), { start: '2026-12-28', end: '2027-01-03' });
});

Deno.test("the week's counts: days per option, one per slot and day", () => {
  const meal = (date: string, slot: string, time: string, foodIds: string[]) => ({ date, slot, time, foodIds });
  const counts = weekCounts(
    slots,
    [
      meal('2026-12-24', 'dinner', '19:10', ['beans', 'bulgur']),
      meal('2026-12-25', 'dinner', '19:10', ['beans']),
      meal('2026-12-25', 'dinner', '20:30', ['beans']), // the same day again
      meal('2026-12-26', 'dinner', '19:10', ['veg', 'chicken', 'bread']),
      meal('2026-12-23', 'dinner', '19:10', ['beans']), // before the week
    ],
    '2026-12-24',
    '2026-12-30',
  );
  deepEqual(counts[5], [2, 1, 0]);
  deepEqual(counts[1], [0, 0]);
});

Deno.test('an option without days that differs in one line folds into an earlier one (board 174)', () => {
  const dinner = foldOptions(slots[5]!);
  deepEqual(dinner.map((o) => o.index), [0, 1]);
  deepEqual([...dinner[1]!.or], [[1, 'ızgara hindi göğsü']]);
  deepEqual(foldOptions(slots[1]!).map((o) => o.index), [0, 1]); // one line apart, but no frequency to fold into
});

Deno.test("the dietitian's notes: water in litres or ml, hours before sleep", () => {
  equal(waterNoteMl(['Uyumadan 2 saat önce yemeyi bitir', 'Günde en az 2,5 litre su']), 2500);
  equal(waterNoteMl(['Günde 2000 ml su iç']), 2000);
  equal(waterNoteMl(['Şekersiz çay serbest']), null);
  deepEqual(sleepNote(['Günde en az 2,5 litre su', 'Uyumadan 2 saat önce yemeyi bitir']), { note: 'Uyumadan 2 saat önce yemeyi bitir', hours: 2 });
  equal(sleepNote(['Günde en az 2,5 litre su']), null);
  equal(addHours('21:00', 2), '23:00');
  equal(addHours('23:30', 2), '01:30');
});

Deno.test('drinks and Turkish endings (boards 174, 179)', () => {
  equal(isDrink(slots[6]!.options[0]!), true);
  equal(isDrink(slots[2]!.options[0]!), false);
  deepEqual([0, 1, 2, 3, 4, 6].map(trOf), ["0'ı", "1'i", "2'si", "3'ü", "4'ü", "6'sı"]);
  equal(trTime('21:00', 'locative'), "21.00'de");
  equal(trTime('23:00', 'ablative'), "23.00'ten");
  equal(trTime('19:30', 'locative'), "19.30'da");
  equal(trTime('10:00', 'locative'), "10.00'da");
});
