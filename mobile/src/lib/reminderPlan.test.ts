// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal, ok } from 'node:assert/strict';

import { DEFAULT_MEAL_TIMES, reminderPlan, shiftTime, type Reminders } from './reminderPlan.ts';

const allOn: Reminders = { pre_meal: true, missed_meal: true, weigh_in: true, evening: true, water: true };
const allOff: Reminders = { pre_meal: false, missed_meal: false, weigh_in: false, evening: false, water: false };
// The story day of the boards, at noon, breakfast logged.
const base = { mealTimes: DEFAULT_MEAL_TIMES, today: '2026-12-28', now: '12:00', loggedToday: ['breakfast'] };

const ids = (reminders: Reminders, input: Partial<typeof base> = {}) => reminderPlan({ ...base, ...input, reminders }).map((r) => r.id);

Deno.test('15 minutes before each meal, every day (scenario 1: dinner 19:30 gives 19:15)', () => {
  const plan = reminderPlan({ ...base, reminders: { ...allOff, pre_meal: true } });
  deepEqual(
    plan.map((r) => [r.id, r.trigger]),
    [
      ['pre_meal:breakfast', { repeat: 'daily', time: '07:45' }],
      ['pre_meal:lunch', { repeat: 'daily', time: '12:45' }],
      ['pre_meal:snack', { repeat: 'daily', time: '16:15' }],
      ['pre_meal:dinner', { repeat: 'daily', time: '19:15' }],
    ],
  );
  equal(plan[3]?.slot, 'dinner');
});

Deno.test('30 minutes after each meal time, once per day for a week, not for a logged or passed meal (scenario 2)', () => {
  const plan = reminderPlan({ ...base, reminders: { ...allOff, missed_meal: true } });
  // Today: breakfast is logged, lunch, snack and dinner are still to come.
  deepEqual(
    plan.slice(0, 3).map((r) => [r.id, r.trigger]),
    [
      ['missed_meal:lunch:2026-12-28', { repeat: 'once', date: '2026-12-28', time: '13:30' }],
      ['missed_meal:snack:2026-12-28', { repeat: 'once', date: '2026-12-28', time: '17:00' }],
      ['missed_meal:dinner:2026-12-28', { repeat: 'once', date: '2026-12-28', time: '20:00' }],
    ],
  );
  // Then all four meals on each of the next six days (the app reschedules whenever it starts).
  equal(plan.length, 3 + 6 * 4);
  equal(plan.at(-1)?.id, 'missed_meal:dinner:2027-01-03');
  ok(plan.some((r) => r.id === 'missed_meal:breakfast:2026-12-29'), "tomorrow's breakfast is still asked about");
  // At 13:45 lunch's question time has passed: it is not scheduled any more.
  ok(!ids({ ...allOff, missed_meal: true }, { now: '13:45' }).includes('missed_meal:lunch:2026-12-28'));
  // Logging lunch takes its question away.
  ok(!ids({ ...allOff, missed_meal: true }, { loggedToday: ['breakfast', 'lunch'] }).includes('missed_meal:lunch:2026-12-28'));
});

Deno.test('weigh-in on Monday 08:00, evening summary at 21:30', () => {
  deepEqual(
    reminderPlan({ ...base, reminders: { ...allOff, weigh_in: true, evening: true } }).map((r) => [r.id, r.trigger]),
    [
      ['weigh_in', { repeat: 'weekly', weekday: 2, time: '08:00' }],
      ['evening', { repeat: 'daily', time: '21:30' }],
    ],
  );
});

Deno.test('water every two hours from breakfast until dinner', () => {
  deepEqual(ids({ ...allOff, water: true }), ['water:10:00', 'water:12:00', 'water:14:00', 'water:16:00', 'water:18:00']);
  deepEqual(ids({ ...allOff, water: true }, { mealTimes: { ...DEFAULT_MEAL_TIMES, breakfast: '09:30', dinner: '17:30' } }), [
    'water:11:30',
    'water:13:30',
    'water:15:30',
    'water:17:30',
  ]);
});

Deno.test('switching one reminder off stops only that one (scenario 10)', () => {
  const everything = ids(allOn);
  for (const kind of Object.keys(allOn) as (keyof Reminders)[]) {
    const without = ids({ ...allOn, [kind]: false });
    deepEqual(without, everything.filter((id) => !id.startsWith(`${kind}`)));
  }
  deepEqual(ids(allOff), []);
});

Deno.test('times around midnight', () => {
  deepEqual(shiftTime('00:10', -15), { time: '23:55', days: -1 });
  deepEqual(shiftTime('23:45', 30), { time: '00:15', days: 1 });
  const plan = reminderPlan({
    ...base,
    now: '23:00',
    loggedToday: [],
    mealTimes: { breakfast: '00:10', lunch: '13:00', snack: '16:30', dinner: '23:45' },
    reminders: { ...allOff, pre_meal: true, missed_meal: true },
  });
  deepEqual(plan.find((r) => r.id === 'pre_meal:breakfast')?.trigger, { repeat: 'daily', time: '23:55' });
  // Tonight's late dinner is asked about after midnight; the reminder keeps the meal's date.
  deepEqual(plan.find((r) => r.id === 'missed_meal:dinner:2026-12-28')?.trigger, { repeat: 'once', date: '2026-12-29', time: '00:15' });
  // Today's breakfast question (00:40) is long past.
  ok(!plan.some((r) => r.id === 'missed_meal:breakfast:2026-12-28'));
});

Deno.test('everything on stays under the 64 pending notifications iOS keeps', () => {
  const plan = reminderPlan({ ...base, now: '00:00', loggedToday: [], reminders: allOn });
  ok(plan.length <= 64, `${plan.length} reminders`);
  equal(new Set(plan.map((r) => r.id)).size, plan.length, 'identifiers are unique');
});
