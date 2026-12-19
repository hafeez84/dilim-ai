// Run from the project root: deno test -A mobile/src/
import { deepStrictEqual as eq } from 'node:assert/strict';

import { healthRowsToWrite, isoDate, syncRange } from './healthSync.ts';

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

Deno.test('syncRange: synced yesterday => only today', () => {
  eq(syncRange('2026-12-28', '2026-12-27'), { from: '2026-12-28', to: '2026-12-28' });
});

Deno.test('syncRange: synced today => only today (re-sync same day)', () => {
  eq(syncRange('2026-12-28', '2026-12-28'), { from: '2026-12-28', to: '2026-12-28' });
});

Deno.test('syncRange: last sync older than 7 days => capped to last 7 days', () => {
  eq(syncRange('2026-12-28', '2026-12-01'), { from: '2026-12-22', to: '2026-12-28' });
});

Deno.test('syncRange: last sync 3 days ago => from 2 days ago to today', () => {
  eq(syncRange('2026-12-28', '2026-12-25'), { from: '2026-12-26', to: '2026-12-28' });
});

Deno.test('isoDate: a stored calendar date is kept, anything else is never synced (null)', () => {
  eq(isoDate('2026-12-28'), '2026-12-28');
  eq(isoDate(null), null);
  eq(isoDate(''), null);
  eq(isoDate('yesterday'), null);
  eq(isoDate('2026-13-01'), null);
  eq(isoDate('2026-02-31'), null);
});
