// Run from the project root: deno test -A mobile/src/
import { deepStrictEqual as eq } from 'node:assert/strict';

import { cleanEvent, screenName } from './telemetryEvents.ts';

Deno.test('cleanEvent: a listed event keeps its listed keys with plain values', () => {
  eq(cleanEvent('meal_logged', { source: 'camera', slot: 'lunch' }), { name: 'meal_logged', params: { source: 'camera', slot: 'lunch' } });
  eq(cleanEvent('paywall_shown', {}), { name: 'paywall_shown', params: {} });
  eq(cleanEvent('purchase_started', { result: 'ok', method: 'yearly' }), { name: 'purchase_started', params: { result: 'ok', method: 'yearly' } });
});

Deno.test('cleanEvent: an event name that is not listed is refused', () => {
  eq(cleanEvent('weight_changed', {}), null);
  eq(cleanEvent('Meal_Logged', {}), null);
  eq(cleanEvent('', {}), null);
});

Deno.test('cleanEvent: health fields are refused (D157 (1)): weight, kcal, foods, conditions, text', () => {
  const health = {
    weight_kg: 92,
    weight: '92.0',
    kcal: 2050,
    target_kcal: 2050,
    food: 'mercimek çorbası',
    foods: 'menemen',
    food_name: 'simit',
    condition: 'diabetes',
    health_conditions: 'pregnancy',
    text: 'bugün çok yedim',
    message: 'merhaba',
    email: 'deniz@example.com',
    user_id: 'c0ffee',
  };
  eq(cleanEvent('meal_logged', { ...health, source: 'camera' }), { name: 'meal_logged', params: { source: 'camera' } });
});

Deno.test('cleanEvent: a listed key with a number, free text or a long value is dropped', () => {
  eq(cleanEvent('meal_logged', { source: 2050 }), { name: 'meal_logged', params: {} });
  eq(cleanEvent('meal_logged', { source: 'mercimek çorbası' }), { name: 'meal_logged', params: {} });
  eq(cleanEvent('meal_logged', { source: 'Menemen' }), { name: 'meal_logged', params: {} });
  eq(cleanEvent('meal_logged', { source: 'a'.repeat(41) }), { name: 'meal_logged', params: {} });
  eq(cleanEvent('meal_logged', { source: null, slot: { kcal: 1 } }), { name: 'meal_logged', params: {} });
  eq(cleanEvent('purchase_started', { result: true }), { name: 'purchase_started', params: { result: true } });
});

Deno.test('screenName: the route pattern, never its values', () => {
  eq(screenName(['(tabs)']), '/(tabs)');
  eq(screenName(['meal', '[id]']), '/meal/[id]');
  eq(screenName(['profile', 'privacy']), '/profile/privacy');
  eq(screenName([]), '/');
  // A segment that is not a plain route name (a value that slipped in) is masked.
  eq(screenName(['day', '2026-12-28']), '/day/[value]');
  eq(screenName(['groups', 'Deniz Yılmaz']), '/groups/[value]');
});
