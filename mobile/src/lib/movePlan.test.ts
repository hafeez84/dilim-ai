// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { MOVE_STEP_THRESHOLD, moveReminderTimes } from './movePlan.ts';

// Deniz's meal times (the column's default): waking hours 08:00 to 19:30.
const meals = ['08:00', '13:00', '16:30', '19:30'];
const moved = MOVE_STEP_THRESHOLD;
const still = MOVE_STEP_THRESHOLD - 1;
const times = (now: string, steps: number | null, sentToday: string[] = []) => moveReminderTimes({ mealTimes: meals, now, steps, sentToday });

Deno.test('after movement the next reminder is two hours later; the second two hours after it', () => {
  deepEqual(times('09:00', 1200), ['11:00', '13:30']); // 13:00 ± 30 minutes is lunch
});

Deno.test('two hours with almost no steps: the reminder is due at once', () => {
  deepEqual(times('15:00', still), ['15:01', '17:01']);
  deepEqual(times('15:00', 0), ['15:01', '17:01']);
});

Deno.test('the threshold: that many steps count as moving', () => {
  deepEqual(times('15:00', moved), ['17:00', '19:00']); // 30 minutes from the snack and from dinner
});

Deno.test('never within 30 minutes of a meal', () => {
  deepEqual(times('12:40', still), ['13:30', '15:30']); // 12:30 to 13:30 is lunch's
  deepEqual(times('16:10', still), ['17:00', '19:00']); // 16:00 to 17:00 is the snack's
});

Deno.test('only in waking hours, and two of them must have passed since the first meal', () => {
  deepEqual(times('06:00', null), ['10:00', '12:00']);
  deepEqual(times('08:10', still), ['10:00', '12:00']);
  deepEqual(times('19:00', still), []);
  deepEqual(times('22:00', still), []);
});

Deno.test('steps that cannot be read count as movement: nothing is sent on a guess for the next two hours', () => {
  deepEqual(times('09:00', null), ['11:00', '13:30']);
});

Deno.test('at most two a day, at least two hours apart, with those already sent', () => {
  deepEqual(times('15:00', still, ['11:00', '13:30']), []);
  deepEqual(times('12:00', still, ['11:00']), ['13:30']);
  deepEqual(times('11:30', still, ['10:00']), ['12:00']);
});

Deno.test('meal times in any order', () => {
  deepEqual(moveReminderTimes({ mealTimes: ['19:30', '08:00', '16:30', '13:00'], now: '09:00', steps: 1200, sentToday: [] }), ['11:00', '13:30']);
});
