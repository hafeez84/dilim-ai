// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { ageOn, currentConsents, PROFILE_ROWS, renewsAfterDeletion, stepTarget, subscriptionLine, type SubscriptionRow } from './profileView.ts';

Deno.test('age on the profile card (board 55: born 14 March 1996, 30 on the story day)', () => {
  equal(ageOn('1996-03-14', '2026-12-28'), 30);
  equal(ageOn('1996-12-29', '2026-12-28'), 29); // the birthday is tomorrow
  equal(ageOn('1996-12-28', '2026-12-28'), 30);
});

Deno.test('the newest consent row of each kind is the state; no row is not granted', () => {
  const rows = [
    { kind: 'health_data', granted: true, created_at: '2026-12-17T10:00:00Z' },
    { kind: 'health_data', granted: false, created_at: '2026-12-28T10:00:00Z' },
    { kind: 'terms', granted: true, created_at: '2026-12-17T10:00:00Z' },
  ] as const;
  deepEqual(currentConsents(rows), { terms: true, health_data: false, marketing: false });
  // order of the rows does not matter
  deepEqual(currentConsents([...rows].reverse()), { terms: true, health_data: false, marketing: false });
});

Deno.test('the subscription line counts until expires_at, also when cancelled', () => {
  const now = new Date('2026-12-28T12:00:00Z');
  const trial: SubscriptionRow = { status: 'trial', product: 'dilim_yearly', expires_at: '2027-01-03T12:00:00Z', cancelled: false };
  equal(subscriptionLine(trial, now), 'trial');
  equal(subscriptionLine({ ...trial, cancelled: true }, now), 'cancelled');
  equal(subscriptionLine({ ...trial, expires_at: '2026-12-28T11:59:59Z' }, now), 'none');
  equal(subscriptionLine({ ...trial, status: 'active' }, now), 'yearly');
  equal(subscriptionLine({ ...trial, status: 'active', product: 'dilim_monthly' }, now), 'monthly');
  equal(subscriptionLine({ ...trial, status: 'expired' }, now), 'none');
  equal(subscriptionLine(null, now), 'none');
});

Deno.test('board 57 steppers: 50 kcal and 5 g, within what plan-update accepts (D68)', () => {
  const t = { kcal: 1650, protein: 140, carbs: 220, fat: 5 };
  // The reference user: need 2,600, largest deficit 1,000; no protein limit.
  const limits = { kcalMin: 1600, kcalMax: 3150, proteinMax: () => Infinity };
  deepEqual(stepTarget(t, 'kcal', -1, limits), { targets: { ...t, kcal: 1600 }, refused: false });
  deepEqual(stepTarget({ ...t, kcal: 1600 }, 'kcal', -1, limits), { targets: { ...t, kcal: 1600 }, refused: true });
  deepEqual(stepTarget({ ...t, kcal: 3150 }, 'kcal', 1, limits).refused, true);
  equal(stepTarget(t, 'kcal', 1, limits).targets.kcal, 1700);
  equal(stepTarget(t, 'protein', 1, limits).targets.protein, 145);
  equal(stepTarget(t, 'fat', -1, limits).targets.fat, 0);
  equal(stepTarget({ ...t, fat: 0 }, 'fat', -1, limits).refused, true);
  // a macro worth more than the day: 415 g of carbohydrate is 1,660 kcal of 1,650
  equal(stepTarget({ ...t, carbs: 410 }, 'carbs', 1, limits).refused, true);
  // heart or kidney disease: protein up to the plan's (D54)
  equal(stepTarget(t, 'protein', 1, { ...limits, proteinMax: () => 140 }).refused, true);
  equal(stepTarget(t, 'protein', -1, { ...limits, proteinMax: () => 140 }).refused, false);
});

Deno.test('board 79 warns while a subscription still renews (FR-168)', () => {
  const trial: SubscriptionRow = { status: 'trial', product: 'dilim_ai_yearly', expires_at: '2027-01-03T12:00:00Z', cancelled: false };
  equal(renewsAfterDeletion('active', trial), true);
  equal(renewsAfterDeletion('grace', { ...trial, status: 'active' }), true);
  equal(renewsAfterDeletion('active', { ...trial, cancelled: true }), false); // runs out by itself
  equal(renewsAfterDeletion('none', { ...trial, status: 'expired' }), false);
  equal(renewsAfterDeletion('claimed', { ...trial, status: 'active' }), false);
  equal(renewsAfterDeletion('none', null), false);
});

Deno.test('board 55 (D139): the plan rows a user changes come first, weight history and badges are on Progress only, the widgets under the app', () => {
  deepEqual(PROFILE_ROWS.plan.slice(0, 3), ['target', 'pace', 'goals']);
  deepEqual(PROFILE_ROWS.tracking, ['reminders', 'health', 'groups']);
  deepEqual(PROFILE_ROWS.app, ['theme', 'preferences', 'language', 'widgets']);
  const all: readonly string[] = Object.values(PROFILE_ROWS).flat();
  equal(all.includes('history') || all.includes('badges'), false);
});
