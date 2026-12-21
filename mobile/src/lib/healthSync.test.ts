// Run from the project root: deno test -A mobile/src/
import { deepStrictEqual as eq } from 'node:assert/strict';

import {
  healthReadFrom,
  healthRowsToWrite,
  isoDate,
  phoneDay,
  phoneMidnight,
  phoneSpan,
  syncRange,
} from './healthSync.ts';

Deno.test('healthRowsToWrite: maps provider days to activity_days rows', () => {
  const out = healthRowsToWrite(
    {
      days: [
        { date: '2026-12-28', steps: 6240, exerciseMinutes: 35 },
        { date: '2026-12-27', steps: 3000, exerciseMinutes: 10 },
      ],
      weights: [],
    },
    new Set(),
  );
  eq(out.activityDays, [
    { local_date: '2026-12-28', steps: 6240, exercise_minutes: 35 },
    { local_date: '2026-12-27', steps: 3000, exercise_minutes: 10 },
  ]);
  eq(out.weighIns, []);
});

Deno.test('healthRowsToWrite: no weight readings produces no weigh_ins', () => {
  const out = healthRowsToWrite(
    { days: [{ date: '2026-12-28', steps: 100, exerciseMinutes: 0 }], weights: [] },
    new Set(),
  );
  eq(out.weighIns, []);
});

Deno.test('healthRowsToWrite: writes health weigh-in when day has no existing weigh-in', () => {
  const out = healthRowsToWrite(
    { days: [], weights: [{ date: '2026-12-28', weightKg: 90.9 }] },
    new Set(),
  );
  eq(out.weighIns, [{ local_date: '2026-12-28', weight_kg: 90.9, source: 'health' }]);
});

Deno.test('healthRowsToWrite: never writes a second weigh-in for a day that already has one (manual or health)', () => {
  const out = healthRowsToWrite(
    {
      days: [],
      weights: [
        { date: '2026-12-27', weightKg: 91.0 },
        { date: '2026-12-28', weightKg: 90.9 },
      ],
    },
    new Set(['2026-12-27']),
  );
  // 2026-12-27 already exists (manual) -> skip. 2026-12-28 free -> write.
  eq(out.weighIns, [{ local_date: '2026-12-28', weight_kg: 90.9, source: 'health' }]);
});

Deno.test('healthRowsToWrite: skips duplicate health reading already written', () => {
  const out = healthRowsToWrite(
    { days: [], weights: [{ date: '2026-12-28', weightKg: 90.9 }] },
    new Set(['2026-12-28']),
  );
  eq(out.weighIns, []);
});

Deno.test('healthRowsToWrite: empty read gives empty rows', () => {
  const out = healthRowsToWrite({ days: [], weights: [] }, new Set());
  eq(out, { activityDays: [], weighIns: [] });
});

Deno.test('syncRange: never synced => last 7 days including today', () => {
  eq(syncRange('2026-12-28', null), { from: '2026-12-22', to: '2026-12-28' });
});

Deno.test('syncRange: synced yesterday => yesterday again (steps after that sync) and today', () => {
  eq(syncRange('2026-12-28', '2026-12-27'), { from: '2026-12-27', to: '2026-12-28' });
});

Deno.test('syncRange: synced today => only today (re-sync same day)', () => {
  eq(syncRange('2026-12-28', '2026-12-28'), { from: '2026-12-28', to: '2026-12-28' });
});

Deno.test('syncRange: last sync older than 7 days => capped to last 7 days', () => {
  eq(syncRange('2026-12-28', '2026-12-01'), { from: '2026-12-22', to: '2026-12-28' });
});

Deno.test('syncRange: last sync 3 days ago => from that day to today', () => {
  eq(syncRange('2026-12-28', '2026-12-25'), { from: '2026-12-25', to: '2026-12-28' });
});

Deno.test('isoDate: a stored calendar date is kept, anything else is never synced (null)', () => {
  eq(isoDate('2026-12-28'), '2026-12-28');
  eq(isoDate(null), null);
  eq(isoDate(''), null);
  eq(isoDate('yesterday'), null);
  eq(isoDate('2026-13-01'), null);
  eq(isoDate('2026-02-31'), null);
});

Deno.test('phoneSpan: from midnight of the first day to midnight after the last, on the phone clock', () => {
  const { start, end } = phoneSpan('2026-12-22', '2026-12-31');
  eq([phoneDay(start), start.getHours(), phoneDay(end), end.getHours()], ['2026-12-22', 0, '2027-01-01', 0]);
  eq(phoneDay(phoneMidnight('2026-03-29')), '2026-03-29');
});

// The phone's records as the providers hand them over. In the app `dateOf` is the phone's own
// calendar day; here UTC, so the tests do not depend on the machine's time zone.
const utcDate = (at: Date) => at.toISOString().slice(0, 10);
const at = (iso: string) => new Date(iso);

Deno.test('healthReadFrom: steps per day are summed and rounded, days outside the range dropped', () => {
  const read = healthReadFrom(
    {
      steps: [
        { start: at('2026-12-27T00:00:00Z'), steps: 3000.4 },
        { start: at('2026-12-28T00:00:00Z'), steps: 6000 },
        { start: at('2026-12-28T12:00:00Z'), steps: 240.2 },
        { start: at('2026-12-21T00:00:00Z'), steps: 999 },
      ],
      workouts: [],
      weights: [],
    },
    '2026-12-22',
    '2026-12-28',
    utcDate,
  );
  eq(read, {
    days: [
      { date: '2026-12-27', steps: 3000, exerciseMinutes: 0 },
      { date: '2026-12-28', steps: 6240, exerciseMinutes: 0 },
    ],
    weights: [],
  });
});

Deno.test('healthReadFrom: workouts count on the day they start, seconds to whole minutes', () => {
  const read = healthReadFrom(
    {
      steps: [{ start: at('2026-12-28T00:00:00Z'), steps: 6240 }],
      workouts: [
        { start: at('2026-12-28T07:00:00Z'), seconds: 25 * 60 + 20 },
        { start: at('2026-12-28T18:00:00Z'), seconds: 9 * 60 + 50 },
        { start: at('2026-12-26T23:30:00Z'), seconds: 3600 },
      ],
      weights: [],
    },
    '2026-12-22',
    '2026-12-28',
    utcDate,
  );
  eq(read.days, [
    { date: '2026-12-26', steps: 0, exerciseMinutes: 60 },
    { date: '2026-12-28', steps: 6240, exerciseMinutes: 35 },
  ]);
});

Deno.test('healthReadFrom: a day never holds more than 1,440 exercise minutes', () => {
  const read = healthReadFrom(
    {
      steps: [],
      workouts: [
        { start: at('2026-12-28T01:00:00Z'), seconds: 20 * 3600 },
        { start: at('2026-12-28T02:00:00Z'), seconds: 20 * 3600 },
      ],
      weights: [],
    },
    '2026-12-28',
    '2026-12-28',
    utcDate,
  );
  eq(read.days, [{ date: '2026-12-28', steps: 0, exerciseMinutes: 1440 }]);
});

Deno.test('healthReadFrom: an empty day (refused or no data) gives no row', () => {
  const read = healthReadFrom(
    { steps: [{ start: at('2026-12-28T00:00:00Z'), steps: 0 }], workouts: [], weights: [] },
    '2026-12-22',
    '2026-12-28',
    utcDate,
  );
  eq(read, { days: [], weights: [] });
});

Deno.test('healthReadFrom: one weight per day, the latest reading, in kg to one decimal', () => {
  const read = healthReadFrom(
    {
      steps: [],
      workouts: [],
      weights: [
        { at: at('2026-12-28T20:00:00Z'), kg: 90.86 },
        { at: at('2026-12-28T07:00:00Z'), kg: 91.24 },
        { at: at('2026-12-27T07:00:00Z'), kg: 91.0 },
      ],
    },
    '2026-12-22',
    '2026-12-28',
    utcDate,
  );
  eq(read.weights, [
    { date: '2026-12-27', weightKg: 91.0 },
    { date: '2026-12-28', weightKg: 90.9 },
  ]);
});

Deno.test('healthReadFrom: weights the database would refuse or outside the range are dropped', () => {
  const read = healthReadFrom(
    {
      steps: [],
      workouts: [],
      weights: [
        { at: at('2026-12-26T07:00:00Z'), kg: 4.2 },
        { at: at('2026-12-27T07:00:00Z'), kg: 412 },
        { at: at('2026-12-20T07:00:00Z'), kg: 93 },
        { at: at('2026-12-28T07:00:00Z'), kg: 90.9 },
      ],
    },
    '2026-12-22',
    '2026-12-28',
    utcDate,
  );
  eq(read.weights, [{ date: '2026-12-28', weightKg: 90.9 }]);
});

Deno.test('healthReadFrom then healthRowsToWrite: a second sync of the same records adds no weigh-in', () => {
  const records = {
    steps: [{ start: at('2026-12-28T00:00:00Z'), steps: 6240 }],
    workouts: [{ start: at('2026-12-28T07:00:00Z'), seconds: 35 * 60 }],
    weights: [{ at: at('2026-12-28T07:00:00Z'), kg: 90.9 }],
  };
  const first = healthRowsToWrite(healthReadFrom(records, '2026-12-28', '2026-12-28', utcDate), new Set());
  eq(first.weighIns, [{ local_date: '2026-12-28', weight_kg: 90.9, source: 'health' }]);
  const second = healthRowsToWrite(
    healthReadFrom(records, '2026-12-28', '2026-12-28', utcDate),
    new Set(['2026-12-28']),
  );
  eq(second.weighIns, []);
  // Activity is an upsert on (user, day): the same row again, never a second one.
  eq(second.activityDays, first.activityDays);
});
