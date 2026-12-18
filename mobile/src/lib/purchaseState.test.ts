// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { guarantee, PARAMS } from '../../../supabase/functions/_shared/rules.ts';
import { addPeriod, guaranteeInputs, parsePeriod, trialDates } from './purchaseState.ts';

Deno.test('trialDates: board 20 for a trial of 7 days started on the story day', () => {
  // D4: 7 days. Started 28 December 2026: reminder 2 January, first charge 4 January 2027.
  deepEqual(trialDates('2026-12-28', { unit: 'day', count: 7 }), { reminder: '2027-01-02', firstCharge: '2027-01-04', days: 7 });
  deepEqual(trialDates('2026-12-28', { unit: 'week', count: 1 }), { reminder: '2027-01-02', firstCharge: '2027-01-04', days: 7 });
  equal(trialDates('2027-01-31', { unit: 'month', count: 1 }).firstCharge, '2027-02-28');
});

Deno.test('addPeriod and parsePeriod: the stores\' periods', () => {
  deepEqual(parsePeriod('P7D'), { unit: 'day', count: 7 });
  deepEqual(parsePeriod('P1W'), { unit: 'week', count: 1 });
  deepEqual(parsePeriod('P1M'), { unit: 'month', count: 1 });
  deepEqual(parsePeriod('P1Y'), { unit: 'year', count: 1 });
  equal(parsePeriod('P1Y2M'), null);
  equal(parsePeriod(null), null);
  equal(addPeriod('2026-12-28', { unit: 'year', count: 1 }), '2027-12-28');
  equal(addPeriod('2028-02-29', { unit: 'year', count: 1 }), '2029-02-28');
  equal(addPeriod('2026-12-31', { unit: 'month', count: 2 }), '2027-02-28');
});

// The reference user (quickstart US7, board 110): trial from 17 December 2026, plan of 550 kcal,
// 92.0 kg at sign-up and 90.9 kg on the story day, meals logged from 18 to 28 December.
const days = Array.from({ length: 11 }, (_, i) => `2026-12-${String(18 + i).padStart(2, '0')}`);
const reference = {
  startedOn: '2026-12-17',
  plans: [{ start_date: '2026-12-17', created_at: '2026-12-17T09:00:00Z', deficit_kcal: 550 }],
  weighIns: [
    { local_date: '2026-12-28', weight_kg: 90.9 },
    { local_date: '2026-12-17', weight_kg: 92.0 },
  ],
  meals: [
    { local_date: '2026-12-17', slot: 'dinner' }, // one planned meal: not a logged day
    ...days.flatMap((d) => [
      { local_date: d, slot: 'breakfast' },
      { local_date: d, slot: 'lunch' },
      { local_date: d, slot: 'evening_snack' }, // not planned: not counted
    ]),
  ],
  planned: PARAMS.plannedMeals.normal,
};

Deno.test('guaranteeInputs: board 110 on the story day', () => {
  const inputs = guaranteeInputs(reference);
  if (!inputs) throw new Error('no inputs');
  equal(inputs.deficitKcal, 550);
  equal(inputs.startKg10, 920);
  equal(inputs.loggedDays.find((d) => d.date === '2026-12-17')?.plannedMeals, 1);
  const g = guarantee({ deficitKcal: inputs.deficitKcal }, reference.startedOn, inputs.startKg10, inputs.loggedDays, inputs.weighIns, '2026-12-28');
  deepEqual(
    { status: g.status, day: g.day, logged: g.loggedDays, weeks: g.weeksWeighed, change: g.changeKg, threshold: g.thresholdKg, opensIn: g.claimOpensInDays },
    { status: 'running', day: 12, logged: 11, weeks: 2, change: 1.1, threshold: 1.1, opensIn: 18 },
  );
});

Deno.test('guaranteeInputs: the plan and weight in force on day 1, not later ones', () => {
  const inputs = guaranteeInputs({
    ...reference,
    startedOn: '2026-12-20',
    plans: [
      ...reference.plans,
      { start_date: '2026-12-28', created_at: '2026-12-28T09:00:00Z', deficit_kcal: 750 }, // a weigh-in made it faster
    ],
    weighIns: [...reference.weighIns, { local_date: '2026-12-19', weight_kg: 91.6 }],
  });
  equal(inputs?.deficitKcal, 550);
  equal(inputs?.startKg10, 916);
  equal(guaranteeInputs({ ...reference, plans: [] }), null);
  equal(guaranteeInputs({ ...reference, weighIns: [] }), null);
});
