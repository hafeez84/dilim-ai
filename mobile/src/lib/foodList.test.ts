// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { addedRow, adviceItemOf, amountOf, capitalized, isDrink, itemRow, joined, ownFoodRow, portionOf, storedPortion, ranked, searchTerm, slotNote, splitLabel, weightOf, type Food } from './foodList.ts';

// The food list's row (data/foods/foods_tr.csv).
const soup: Food = {
  id: 'f1', owner_id: null, barcode: null, brand: null,
  name_tr: 'Mercimek çorbası', name_en: 'Red lentil soup', name_de: 'Rote Linsensuppe', category: 'mixed',
  portion_label_tr: '1 kase', portion_label_en: '1 bowl', portion_label_de: '1 Schale', portion_g: 250,
  kcal: 149, protein_g: 7.8, carbs_g: 23.4, fat_g: 3.2, fiber_g: 4, sugar_g: 1.5, sodium_mg: 496,
};

Deno.test('a food in the user language, the Turkish name where a translation is missing', () => {
  equal(portionOf(soup, 'de').name, 'Rote Linsensuppe');
  equal(portionOf(soup, 'en').label, '1 bowl');
  equal(portionOf({ ...soup, name_en: null }, 'en').name, 'Mercimek çorbası');
});

Deno.test('household portions split into count, word and amount', () => {
  deepEqual(splitLabel('1 kase'), { count: 1, word: 'kase', amount: null });
  deepEqual(splitLabel('4 adet (120 g)'), { count: 4, word: 'adet', amount: '120 g' });
  deepEqual(splitLabel('1 şiş, yaklaşık 150 g'), { count: 1, word: 'şiş', amount: '150 g' });
  deepEqual(splitLabel('1 şişe (300 ml)'), { count: 1, word: 'şişe', amount: '300 ml' });
  deepEqual(splitLabel('porsiyon'), { count: null, word: 'porsiyon', amount: null });
  deepEqual(splitLabel('1,5 adet'), { count: 1.5, word: 'adet', amount: null });
  // Products (Open Food Facts quantities): a package counts as one, a bare measure in itself.
  deepEqual(splitLabel('300 ml şişe'), { count: 1, word: 'şişe', amount: '300 ml' });
  deepEqual(splitLabel('50 g'), { count: 50, word: 'g', amount: null });
});

Deno.test('the amount control counts in the portion word, else in grams', () => {
  deepEqual(amountOf(portionOf(soup, 'tr'), 1.5), { value: 1.5, word: 'kase' });
  deepEqual(amountOf({ ...portionOf(soup, 'tr'), label: 'porsiyon' }, 2), { value: 500, word: 'g' });
});

Deno.test('two bowls are logged as one item with the values doubled', () => {
  deepEqual(itemRow(portionOf(soup, 'tr'), 2, '2 kase'), {
    food_id: 'f1', name: 'Mercimek çorbası', portion_label: '2 kase', grams: 500, category: 'mixed',
    kcal: 298, protein_g: 15.6, carbs_g: 46.8, fat_g: 6.4, fiber_g: 8, sugar_g: 3, sodium_mg: 992,
    eaten_fraction: 1, estimated: false,
  });
  equal(itemRow(portionOf(soup, 'tr'), 0.5, '0,5 kase').kcal, 75); // 74.5 rounds up
});

Deno.test('the weight of an amount, in the unit of the label', () => {
  deepEqual(weightOf(portionOf(soup, 'tr'), 2), { value: 500, unit: 'g' });
  deepEqual(weightOf({ ...portionOf(soup, 'tr'), label: '1 şişe (300 ml)' }, 1.5), { value: 450, unit: 'ml' });
  deepEqual(weightOf({ ...portionOf(soup, 'tr'), label: '300 ml şişe' }, 2), { value: 600, unit: 'ml' });
});

Deno.test('a corrected estimate is remembered at the corrected amount, named in the user language', () => {
  const kumru = { ...portionOf(soup, 'tr'), food_id: null, name: 'Kumru', label: '1 adet', estimated: true };
  const own = ownFoodRow(itemRow(kumru, 2, '2 adet'), 'en');
  equal(own.name_tr, 'Kumru');
  equal(own.name_en, 'Kumru');
  equal(own.name_de, null);
  equal(own.portion_label_tr, '2 adet');
  equal(own.kcal, 298);
  equal(own.portion_g, 500);
});

Deno.test('an estimate of several items is one portion of the searched name', () => {
  const part = { ...portionOf(soup, 'tr'), food_id: null, estimated: true };
  const one = joined('kumru', '1 porsiyon', [part, { ...part, kcal: 100.4, category: 'bread' }]);
  equal(one.name, 'kumru');
  equal(one.kcal, 249);
  equal(one.category, 'mixed');
  equal(one.estimated, true);
  equal(joined('kumru', '1 adet', [part]).category, 'mixed');
});

Deno.test('the line of board 48 by the slot budget', () => {
  equal(slotNote(149, 340), 'start');
  equal(slotNote(200, 340), 'fits');
  equal(slotNote(341, 340), 'over');
});

Deno.test('drinks by category or millilitres', () => {
  equal(isDrink({ ...portionOf(soup, 'tr'), category: 'dairy', label: '1 şişe (300 ml)' }), true);
  equal(isDrink(portionOf(soup, 'tr')), false);
});

Deno.test('a typed name becomes a title with the Turkish capital I', () => {
  equal(capitalized('kumru'), 'Kumru');
  equal(capitalized('içli köfte'), 'İçli köfte');
  equal(capitalized('ıspanak'), 'Ispanak');
});

Deno.test('search terms lose the filter syntax; prefix matches come first', () => {
  equal(searchTerm(' su, (böreği)* '), 'su böreği');
  const names = ['Yeşil mercimek çorbası', 'Mercimek çorbası', 'Izgara köfte'];
  deepEqual(ranked(names, 'mercimek', (n) => n), ['Mercimek çorbası', 'Yeşil mercimek çorbası', 'Izgara köfte']);
  deepEqual(ranked(names, 'ızgara', (n) => n)[0], 'Izgara köfte');
});

Deno.test('a picked food joins the scan in progress as one portion, advised whole', () => {
  const item = adviceItemOf(portionOf(soup, 'tr'));
  equal(item.portion_label, '1 kase');
  equal(item.advised_fraction, 1);
  equal(item.food_id, 'f1');
  equal('label' in item, false);
});

Deno.test('a picked food is added to a logged meal at its portion, the amount as what was eaten', () => {
  const row = addedRow(portionOf(soup, 'tr'), 1.5, '1 kase');
  deepEqual([row.portion_label, row.grams, row.kcal, row.eaten_fraction, row.food_id], ['1 kase', 250, 149, 1.5, 'f1']);
});

Deno.test('a saved meal picked whole: each item at its portion and the share that was eaten', () => {
  const { label: _label, ...soupItem } = portionOf(soup, 'tr');
  deepEqual(storedPortion({ ...soupItem, portion_label: '1 kase', eaten_fraction: 0.5 }), { portion: portionOf(soup, 'tr'), amount: 0.5 });
  equal(storedPortion({ ...soupItem, portion_label: null, eaten_fraction: 1 }).portion.label, '');
});
