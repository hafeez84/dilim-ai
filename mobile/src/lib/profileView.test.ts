// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { ageOn, currentConsents, renewsAfterDeletion, stepTarget, subscriptionLine, type SubscriptionRow } from './profileView.ts';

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

Deno.test('board 57 steppers: 50 kcal and 5 g, never under the minimum intake or 0 g', () => {
  const t = { kcal: 1550, protein: 140, carbs: 220, fat: 5 };
  deepEqual(stepTarget(t, 'kcal', -1, 1500), { targets: { ...t, kcal: 1500 }, atFloor: false });
  deepEqual(stepTarget({ ...t, kcal: 1500 }, 'kcal', -1, 1500), { targets: { ...t, kcal: 1500 }, atFloor: true });
  deepEqual(stepTarget(t, 'kcal', 1, 1500).targets.kcal, 1600);
  deepEqual(stepTarget(t, 'protein', 1, 1500).targets.protein, 145);
  deepEqual(stepTarget(t, 'fat', -1, 1500).targets.fat, 0);
  equal(stepTarget({ ...t, fat: 0 }, 'fat', -1, 1500).atFloor, true);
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
