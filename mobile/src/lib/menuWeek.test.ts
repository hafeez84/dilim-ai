// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { changesLeft, eatenRows, itemName, mealsOf, menuPhoto, PREPARING_STALE_MINUTES, renewsOn, shownStatus, weekDays, type Food, type MenuMeal } from './menuWeek.ts';

const food = (id: string, name_tr: string, extra: Partial<Food> = {}): Food => ({
  id, name_tr, name_en: null, name_de: null, category: 'protein', portion_g: 100, fiber_g: 0, sugar_g: 0, sodium_mg: 0, ...extra,
});
const foods = new Map([
  ['kofte', food('kofte', 'Izgara köfte', { name_en: 'Grilled meatballs', name_de: 'Gegrillte Köfte', portion_g: 120, fiber_g: 1.3, sugar_g: 0.7, sodium_mg: 410 })],
  ['cacik', food('cacik', 'Cacık', { name_en: 'Cacık', category: 'dairy', portion_g: 200, fiber_g: 0.5, sugar_g: 7, sodium_mg: 300 })],
]);
const item = (food_id: string | null, name: string, grams: number, kcal: number) => ({ food_id, name, portion_label: `${grams} g`, grams, kcal, protein_g: 10, carbs_g: 5, fat_g: 3 });
const meal = (id: string, day: string, slot: MenuMeal['slot'], items = [item('kofte', 'Izgara köfte', 120, 320)]): MenuMeal => ({
  id, day, slot, title: 'Izgara köfte ve taze fasulye', items, kcal: items.reduce((s, i) => s + i.kcal, 0), note: null,
});

Deno.test('the week runs Monday to Sunday and renews on the next Monday (story day 28 December 2026)', () => {
  deepEqual(weekDays('2026-12-28'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  equal(renewsOn('2026-12-28'), '2027-01-04'); // board 91: "4 Ocak'ta yenilenir"
});

Deno.test('three changes a week, never fewer than none', () => {
  deepEqual([0, 1, 2, 3, 4].map(changesLeft), [3, 2, 1, 0, 0]);
});

Deno.test('a day lists its meals in the order of the day', () => {
  const meals = [meal('d', '2026-12-28', 'dinner'), meal('x', '2026-12-29', 'breakfast'), meal('e', '2026-12-28', 'evening_snack'), meal('b', '2026-12-28', 'breakfast')];
  deepEqual(mealsOf(meals, '2026-12-28').map((m) => m.id), ['b', 'd', 'e']);
  // A fasting day (D78): sahur, iftar, the evening snack.
  const fasting = [meal('e', '2027-02-15', 'evening_snack'), meal('i', '2027-02-15', 'iftar'), meal('s', '2027-02-15', 'sahur')];
  deepEqual(mealsOf(fasting, '2027-02-15').map((m) => m.id), ['s', 'i', 'e']);
});

Deno.test('dish names come from the food list in the user language, else the item name', () => {
  const names = (lang: 'tr' | 'en' | 'de') => [item('kofte', 'Izgara köfte', 120, 320), item('cacik', 'Cacık', 200, 90), item(null, 'Tam buğday ekmeği', 25, 60)].map((i) => itemName(i, foods, lang));
  deepEqual(names('tr'), ['Izgara köfte', 'Cacık', 'Tam buğday ekmeği']);
  deepEqual(names('en'), ['Grilled meatballs', 'Cacık', 'Tam buğday ekmeği']);
  deepEqual(names('de'), ['Gegrillte Köfte', 'Cacık', 'Tam buğday ekmeği']); // cacık has no German name: Turkish
});

Deno.test('eating it as the menu has it keeps the menu values and takes the rest from the food', () => {
  const m = meal('menu-1', '2026-12-28', 'dinner', [item('kofte', 'Izgara köfte', 240, 640), item(null, 'Ekmek', 25, 60)]);
  const rows = eatenRows(m, foods, 'tr');
  deepEqual(rows.meal, { slot: 'dinner', source: 'menu', title: 'Izgara köfte ve taze fasulye', menu_meal_id: 'menu-1' });
  // Two portions of köfte: fibre, sugar and sodium doubled from the food's 120 g values.
  deepEqual(rows.items[0], {
    food_id: 'kofte', name: 'Izgara köfte', portion_label: '240 g', grams: 240, category: 'protein', kcal: 640,
    protein_g: 10, carbs_g: 5, fat_g: 3, fiber_g: 2.6, sugar_g: 1.4, sodium_mg: 820, eaten_fraction: 1, estimated: false,
  });
  // Not in the food list: no values to scale, and marked as an estimate.
  deepEqual(rows.items[1], {
    food_id: null, name: 'Ekmek', portion_label: '25 g', grams: 25, category: 'mixed', kcal: 60,
    protein_g: 10, carbs_g: 5, fat_g: 3, fiber_g: 0, sugar_g: 0, sodium_mg: 0, eaten_fraction: 1, estimated: true,
  });
});

Deno.test('a menu preparing past the function limit shows as failed, so the user is not left on a spinner', () => {
  const at = Date.parse('2026-12-28T10:00:00Z');
  const menu = (status: 'preparing' | 'ready' | 'failed') => ({ status, updated_at: '2026-12-28T10:00:00Z' });
  const later = (minutes: number) => at + minutes * 60_000;
  equal(shownStatus(menu('preparing'), later(1)), 'preparing');
  equal(shownStatus(menu('preparing'), later(PREPARING_STALE_MINUTES)), 'preparing');
  equal(shownStatus(menu('preparing'), later(PREPARING_STALE_MINUTES + 1)), 'failed');
  equal(shownStatus(menu('ready'), later(60)), 'ready');
  equal(shownStatus(menu('failed'), later(0)), 'failed');
});

Deno.test('a plate photo from a menu meal carries its id and the slot meal-advice takes (board 33)', () => {
  equal(menuPhoto({}), undefined); // from Today or the plus button: the server picks the slot by the clock
  deepEqual(menuPhoto({ menuMealId: 'm1', slot: 'dinner' }), { id: 'm1', slot: 'dinner' });
  deepEqual(menuPhoto({ menuMealId: 'm1', slot: 'evening_snack' }), { id: 'm1', slot: 'evening_snack' });
  // meal-advice takes iftar and sahur in Ramadan mode (story 10); nothing else is a slot: linked, slot by the clock.
  deepEqual(menuPhoto({ menuMealId: 'm1', slot: 'iftar' }), { id: 'm1', slot: 'iftar' });
  deepEqual(menuPhoto({ menuMealId: 'm1', slot: 'sahur' }), { id: 'm1', slot: 'sahur' });
  deepEqual(menuPhoto({ menuMealId: 'm1', slot: 'brunch' }), { id: 'm1', slot: null });
  deepEqual(menuPhoto({ menuMealId: 'm1' }), { id: 'm1', slot: null });
});
