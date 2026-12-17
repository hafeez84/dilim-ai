// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal, ok } from 'node:assert/strict';

import { chart, lastWeek, mondayOf, needsConfirmation, planSegments, ratingDue, weekDots, type Point } from './progressView.ts';

// Board 38: the reference weigh-ins up to the story day, 28 December 2026.
const history: Point[] = [
  { date: '2026-12-17', weightKg10: 920 },
  { date: '2026-12-19', weightKg10: 919 },
  { date: '2026-12-21', weightKg10: 915 },
  { date: '2026-12-24', weightKg10: 914 },
  { date: '2026-12-26', weightKg10: 910 },
  { date: '2026-12-28', weightKg10: 909 },
];
const before = history.slice(0, -1);
// rules.ts's planLine for the reference plan (92,0 kg from 17 December, 550 kcal a day), in tenths.
const plan = { startDate: '2026-12-17', startWeightKg10: 920, deficitKcal: 550 };
const line = (p: typeof plan, date: string) =>
  Math.round(p.startWeightKg10 - (p.deficitKcal * ((Date.parse(date) - Date.parse(p.startDate)) / 86_400_000) * 10) / 7700);
const near = (a: number, b: number) => Math.abs(a - b) < 0.05;

Deno.test('last week is the latest weigh-in seven or more days back (board 35: 0,6 kg less)', () => {
  deepEqual(lastWeek(history, '2026-12-28'), { date: '2026-12-21', weightKg10: 915 });
  equal(lastWeek(history, '2026-12-20'), undefined);
});

Deno.test('a change of more than 5 kg since the last earlier weigh-in asks first (board 94)', () => {
  ok(needsConfirmation(history, '2026-12-28', 859)); // 91,0 on the 26th: 5,1 kg
  ok(!needsConfirmation(history, '2026-12-28', 860)); // exactly 5 kg
  ok(!needsConfirmation(before, '2026-12-28', 909));
  ok(!needsConfirmation([{ date: '2026-12-28', weightKg10: 909 }], '2026-12-28', 800)); // only today's, which is replaced
  ok(!needsConfirmation([], '2026-12-28', 800));
});

Deno.test('the chart reproduces board 34', () => {
  const c = chart(history, planSegments([plan], '2026-12-17', '2026-12-28', line));
  const expected = [
    [36, 25],
    [85.1, 32.5],
    [134.2, 62.5],
    [207.8, 70],
    [256.9, 100],
    [306, 107.5],
  ];
  equal(c.weights.length, expected.length);
  c.weights.forEach((p, i) => ok(near(p.x, expected[i]?.[0] ?? NaN) && near(p.y, expected[i]?.[1] ?? NaN), `point ${i}: ${p.x}, ${p.y}`));
  deepEqual(c.grid, [
    { y: 100, kg10: 910 },
    { y: 25, kg10: 920 },
  ]);
  equal(c.plan.length, 1);
  const [dashed] = c.plan;
  ok(dashed && dashed.x1 === 36 && dashed.y1 === 25 && dashed.x2 === 306 && near(dashed.y2, 85)); // 91,2 kg (the board: 84)
  deepEqual([c.first, c.last], ['2026-12-17', '2026-12-28']);
});

Deno.test('one weigh-in still draws: a point and a grid line in range', () => {
  const c = chart([{ date: '2026-12-17', weightKg10: 920 }], []);
  equal(c.weights.length, 1);
  ok(c.grid.every((g) => g.y >= 25 && g.y <= 107.5));
  ok(c.grid.length >= 1);
});

Deno.test('a wide range keeps two grid lines', () => {
  const c = chart([{ date: '2026-12-17', weightKg10: 920 }, { date: '2027-05-31', weightKg10: 800 }], []);
  deepEqual(
    c.grid.map((g) => g.kg10),
    [800, 900],
  );
});

Deno.test('a new plan starts a new stretch of the plan line; one replaced on its first day draws nothing', () => {
  const faster = { startDate: '2026-12-28', startWeightKg10: 909, deficitKcal: 750 };
  const again = { startDate: '2026-12-28', startWeightKg10: 908, deficitKcal: 750 };
  deepEqual(
    planSegments([plan, faster], '2026-12-17', '2026-12-28', line).map((s) => [s.from.date, s.to.date]),
    [['2026-12-17', '2026-12-28']],
  );
  const segments = planSegments([plan, faster, again], '2026-12-17', '2027-01-04', line);
  deepEqual(
    segments.map((s) => [s.from.date, s.to.date]),
    [
      ['2026-12-17', '2026-12-28'],
      ['2026-12-28', '2027-01-04'],
    ],
  );
  equal(segments[1]?.from.weightKg10, 908);
});

Deno.test('weeks run Monday to Sunday', () => {
  equal(mondayOf('2026-12-28'), '2026-12-28');
  equal(mondayOf('2026-12-27'), '2026-12-21');
  equal(mondayOf('2027-01-03'), '2026-12-28');
});

Deno.test('the week of board 37: Monday logged, the rest to come', () => {
  const week = weekDots('2026-12-28', ['2026-12-27', '2026-12-28']);
  equal(week.length, 7);
  deepEqual(week[0], { date: '2026-12-28', logged: true, future: false });
  ok(week.slice(1).every((d) => d.future && !d.logged));
  equal(week[6]?.date, '2027-01-03');
});

Deno.test('the rating request: after a review with progress, once in 90 days (FR-177)', () => {
  const now = new Date('2026-12-28T09:00:00Z');
  const base = { promptedAt: null, now, weightChangeKg: -0.6, deficitKcal: 550, intervalDays: 90 };
  ok(ratingDue(base));
  ok(!ratingDue({ ...base, promptedAt: '2026-10-01T09:00:00Z' })); // 88 days ago
  ok(ratingDue({ ...base, promptedAt: '2026-09-29T09:00:00Z' })); // 90 days ago
  ok(!ratingDue({ ...base, weightChangeKg: 0.2 })); // no progress
  ok(!ratingDue({ ...base, weightChangeKg: 0 }));
  ok(!ratingDue({ ...base, weightChangeKg: null })); // fewer than two weigh-ins
  ok(ratingDue({ ...base, weightChangeKg: 0.3, deficitKcal: -275 })); // gaining
  ok(!ratingDue({ ...base, weightChangeKg: -0.3, deficitKcal: -275 }));
  ok(!ratingDue({ ...base, deficitKcal: 0 })); // keeping the weight
});
