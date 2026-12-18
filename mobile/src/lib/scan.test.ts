// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { asCategory, correctedItem, itemRecords, localTime, mealRecord, ownFoodRecord, splitPortion, type Advice, type AdviceItem } from './scan.ts';

const item = (name: string, kcal: number, category: AdviceItem['category'], advised_fraction: number, portion_label = '1 adet'): AdviceItem => ({
  name,
  portion_label,
  grams: 150,
  category,
  kcal,
  protein_g: 10,
  carbs_g: 20,
  fat_g: 5,
  fiber_g: 1,
  sugar_g: 1,
  sodium_mg: 100,
  advised_fraction,
  food_id: null,
  estimated: true,
});

// The reference plate of board 24: 850 kcal, 585 advised at a 650 budget.
const reference: Advice = {
  slot: 'dinner',
  title: 'Akşam yemeği',
  budget_kcal: 650,
  plate_kcal: 850,
  advised_kcal: 585,
  left_after_kcal: 185,
  verdict: 'eat_part',
  headline: 'Hepsini bitirme',
  explanation: 'Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.',
  over_budget_minimum: false,
  macros_advised: { protein_g: 38, carbs_g: 36, fat_g: 32 },
  items: [
    item('Adana kebap', 380, 'protein', 1, '1 şiş, yaklaşık 150 g'),
    item('Bulgur pilavı', 190, 'grain', 0.5, '150 g'),
    item('Lavaş', 170, 'bread', 0),
    item('Ayran', 75, 'dairy', 1, '1 bardak, 200 ml'),
    item('Közlenmiş domates, biber', 35, 'vegetable', 1, '1 domates, 1 biber'),
  ],
  photo_path: null,
};

const eatenKcal = (rows: ReturnType<typeof itemRecords>) => rows.reduce((sum, r) => sum + r.kcal * r.eaten_fraction, 0);

Deno.test('as advised: each item eaten by its advised share, 585 kcal (quickstart US2 step 4)', () => {
  const rows = itemRecords(reference, 'advised');
  deepEqual(rows.map((r) => r.eaten_fraction), [1, 0.5, 0, 1, 1]);
  deepEqual(rows.map((r) => r.advised_fraction), [1, 0.5, 0, 1, 1]);
  equal(eatenKcal(rows), 585);
  const meal = mealRecord(reference, 'advised');
  equal(meal.ate_as_advised, true);
  equal(meal.title, 'Adana kebap, Bulgur pilavı, Ayran, Közlenmiş domates, biber'); // the lavaş was left
  deepEqual([meal.budget_kcal, meal.advised_kcal, meal.verdict, meal.source], [650, 585, 'eat_part', 'photo']);
  equal(meal.advice_text, reference.explanation);
});

Deno.test('ate it all: every item whole, 850 kcal, not as advised (quickstart US2 step 5)', () => {
  const rows = itemRecords(reference, 'all');
  deepEqual(rows.map((r) => r.eaten_fraction), [1, 1, 1, 1, 1]);
  equal(eatenKcal(rows), 850);
  equal(mealRecord(reference, 'all').ate_as_advised, false);
  // A plate that was advised whole is eaten as advised either way.
  const whole = { ...reference, items: reference.items.map((i) => ({ ...i, advised_fraction: 1 })) };
  equal(mealRecord(whole, 'all').ate_as_advised, true);
});

Deno.test('the title and the advice text fit their columns (80 and 300 characters)', () => {
  const long = { ...reference, explanation: 'x'.repeat(400), items: reference.items.map((i) => ({ ...i, name: i.name.repeat(5) })) };
  equal(mealRecord(long, 'all').title.length, 80);
  equal(mealRecord(long, 'all').advice_text?.length, 300);
});

Deno.test('only a plate photo is advice: a spoken meal has null advice columns', () => {
  const meal = mealRecord({ ...reference, verdict: 'eat_all' }, 'all', 'voice');
  deepEqual([meal.source, meal.budget_kcal, meal.advised_kcal, meal.verdict, meal.advice_text, meal.ate_as_advised], ['voice', null, null, null, null, null]);
  equal(meal.title, 'Adana kebap, Bulgur pilavı, Lavaş, Ayran, Közlenmiş domates, biber');
});

Deno.test('splitPortion reads the count and unit at the start of a portion label', () => {
  deepEqual(splitPortion('1 şiş, yaklaşık 150 g'), { count: 1, unit: 'şiş' });
  deepEqual(splitPortion('150 g'), { count: 150, unit: 'g' });
  deepEqual(splitPortion('1,5 kase'), { count: 1.5, unit: 'kase' });
  equal(splitPortion('yarım porsiyon'), null);
});

Deno.test('a corrected item scales the estimate with the amount; a renamed one loses its food match', () => {
  const kebab = { ...reference.items[0]!, food_id: 'f1', estimated: false };
  const double = correctedItem(kebab, 'Adana kebap', 2, '2 şiş');
  deepEqual([double.grams, double.kcal, double.protein_g, double.sodium_mg, double.portion_label], [300, 760, 20, 200, '2 şiş']);
  deepEqual([double.food_id, double.estimated], ['f1', false]);
  const same = correctedItem(kebab, 'Adana kebap', 1, '1 şiş');
  equal(same.portion_label, '1 şiş, yaklaşık 150 g');
  const renamed = correctedItem(kebab, 'Urfa kebap', 1, '1 şiş');
  deepEqual([renamed.name, renamed.food_id, renamed.estimated], ['Urfa kebap', null, true]);
  equal('advised_fraction' in renamed, false);
});

Deno.test('a corrected item becomes the user\'s own food with the name the analysis gave', () => {
  const food = ownFoodRecord({ ...reference.items[0]!, name: 'Urfa kebap' }, 'Adana kebap', 'tr');
  deepEqual([food.name_tr, food.recognised_as, food.portion_g, food.kcal], ['Urfa kebap', 'Adana kebap', 150, 380]);
  equal(ownFoodRecord(reference.items[0]!, 'Adana kebap', 'de').name_de, 'Adana kebap');
});

Deno.test('localTime gives the phone time with its offset', () => {
  const at = new Date(2026, 11, 28, 19, 34, 5);
  const text = localTime(at);
  equal(text.slice(0, 19), '2026-12-28T19:34:05');
  equal(new Date(text).getTime(), at.getTime());
});

Deno.test('a category read from a row keeps its type; an unknown one counts as mixed', () => {
  equal(asCategory('dairy'), 'dairy');
  equal(asCategory('snack food'), 'mixed');
});
