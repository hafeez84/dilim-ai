// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { dayLogs, guarantee, guaranteeStart, type MealSlot } from '../../../supabase/functions/_shared/rules.ts';
import { addPeriod, chargeTextKey, guaranteeRows, guaranteeRowShown, parsePeriod, renewalCardDue, trialDates, trialFor } from './purchaseState.ts';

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

Deno.test('trialFor: "free" only for a buyer the store gives the trial (D71)', () => {
  const week = { unit: 'week', count: 1 } as const;
  deepEqual(trialFor('eligible', week, false), week);
  equal(trialFor('ineligible', week, false), null); // had one already: the no-trial version
  equal(trialFor('none', week, false), null);
  equal(trialFor('unknown', week, false), null); // iPhone: unknown or a failed check shows the price
  deepEqual(trialFor('unknown', week, true), week); // Android: the product data decides
  equal(trialFor('unknown', null, true), null);
  equal(trialFor('eligible', null, false), null);
});

Deno.test('guaranteeRowShown: board 62 lists the guarantee only where it can matter', () => {
  const base = { status: 'running', claimed: false, running: true, paid: false, renewalOff: false };
  equal(guaranteeRowShown(base), true); // a running trial: the period starts with it
  equal(guaranteeRowShown({ ...base, running: false }), false); // a trial that ended unpaid
  equal(guaranteeRowShown({ ...base, running: false, paid: true, status: 'claimable' }), true); // paid, then lapsed
  equal(guaranteeRowShown({ ...base, status: 'closed' }), false); // after day 45
  equal(guaranteeRowShown({ ...base, running: false, status: 'closed', claimed: true }), true); // a claim shows board 113
  equal(guaranteeRowShown({ ...base, renewalOff: true }), false); // board 104
  equal(guaranteeRowShown({ ...base, renewalOff: true, paid: true, status: 'claimable' }), true);
});

// The reference user (quickstart US7, board 110): trial from 17 December 2026, plan of 550 kcal,
// 92.0 kg at sign-up and 90.9 kg on the story day, meals logged from 18 to 28 December. The rows
// go through the app's wiring (guaranteeRows) into rules.ts as the server's claim uses it.
const days = Array.from({ length: 11 }, (_, i) => `2026-12-${String(18 + i).padStart(2, '0')}`);
const plans = [{ start_date: '2026-12-17', created_at: '2026-12-17T09:00:00Z', deficit_kcal: 550, start_weight_kg: 92.0 }];
const weighIns = [
  { local_date: '2026-12-28', weight_kg: 90.9 },
  { local_date: '2026-12-17', weight_kg: 92.0 },
];
const meals: { local_date: string; slot: MealSlot }[] = [
  { local_date: '2026-12-17', slot: 'dinner' }, // one planned meal: not a logged day
  ...days.flatMap((d) => [
    { local_date: d, slot: 'breakfast' as const },
    { local_date: d, slot: 'lunch' as const },
    { local_date: d, slot: 'evening_snack' as const }, // not planned: not counted
  ]),
];

function standing(startedOn: string, today: string, p = plans, w = weighIns) {
  const rows = guaranteeRows(p, w);
  const start = guaranteeStart(rows.plans, rows.weighIns, startedOn);
  if (!start) return null;
  const g = guarantee({ deficitKcal: start.deficitKcal }, startedOn, start.startKg10, dayLogs(meals, new Map()), rows.weighIns, today);
  return { ...start, status: g.status, day: g.day, logged: g.loggedDays, weeks: g.weeksWeighed, change: g.changeKg, threshold: g.thresholdKg, opensIn: g.claimOpensInDays };
}

Deno.test('guaranteeRows into rules.ts: board 110 on the story day', () => {
  deepEqual(standing('2026-12-17', '2026-12-28'), {
    deficitKcal: 550, startKg10: 920, status: 'running', day: 12, logged: 11, weeks: 2, change: 1.1, threshold: 1.1, opensIn: 18,
  });
});

Deno.test('guaranteeRows into rules.ts: the plan and weight in force on day 1 (D70)', () => {
  // A later, faster plan and a weigh-in before day 1; plans arrive in any order.
  const later = { start_date: '2026-12-28', created_at: '2026-12-28T09:00:00Z', deficit_kcal: 750, start_weight_kg: 90.9 };
  const s = standing('2026-12-20', '2026-12-28', [later, ...plans], [...weighIns, { local_date: '2026-12-19', weight_kg: 91.6 }]);
  equal(s?.deficitKcal, 550);
  equal(s?.startKg10, 916);
  // No weigh-in on or before day 1: the plan's start weight.
  equal(standing('2026-12-17', '2026-12-28', [{ ...plans[0]!, start_weight_kg: 92.4 }], [weighIns[0]!])?.startKg10, 924);
  equal(standing('2026-12-17', '2026-12-28', []), null);
});

Deno.test('chargeTextKey: a card without the amount has its own text (a trial row has no first_amount yet)', () => {
  equal(chargeTextKey('trial', '12,99 TL'), 'screen.trialText');
  equal(chargeTextKey('trial', ''), 'screen.trialTextNoPrice');
  equal(chargeTextKey('active', ''), 'screen.activeTextNoPrice');
  equal(chargeTextKey('active', '1 TL'), 'screen.activeText');
});

Deno.test('renewalCardDue: an active yearly renewal from 30 days before until the day, until confirmed (D160 (1))', () => {
  const yearly = { status: 'active' as const, product: 'dilim_ai_yearly', cancelled: false };
  equal(renewalCardDue(yearly, '2027-01-27', '2026-12-28', null, 30), true); // 30 days
  equal(renewalCardDue(yearly, '2027-01-28', '2026-12-28', null, 30), false); // 31 days
  equal(renewalCardDue(yearly, '2026-12-28', '2026-12-28', null, 30), true); // the day itself
  equal(renewalCardDue(yearly, '2026-12-27', '2026-12-28', null, 30), false); // renewed
  equal(renewalCardDue(yearly, '2027-01-27', '2026-12-28', '2026-12-28', 30), false); // confirmed
  equal(renewalCardDue(yearly, '2027-01-27', '2026-12-28', '2026-01-20', 30), true); // last year's
  equal(renewalCardDue({ ...yearly, product: 'dilim_ai_monthly' }, '2027-01-10', '2026-12-28', null, 30), false);
  equal(renewalCardDue({ ...yearly, cancelled: true }, '2027-01-10', '2026-12-28', null, 30), false);
  equal(renewalCardDue({ ...yearly, status: 'trial' }, '2027-01-10', '2026-12-28', null, 30), false);
  equal(renewalCardDue(yearly, null, '2026-12-28', null, 30), false);
});
