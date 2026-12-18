// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { glasses, healthTip, manualItem, minutesByKind, nameKey, sameNamed, type ManualForm } from './logView.ts';

Deno.test('glasses: board 54 and 53, past the goal, a hot day', () => {
  deepEqual(glasses(1250, 2000), { drunk: 5, goal: 8 });
  deepEqual(glasses(1500, 2000), { drunk: 6, goal: 8 }, 'scenario 7: one more glass');
  deepEqual(glasses(1375, 2000), { drunk: 5, goal: 8 }, 'only whole glasses');
  deepEqual(glasses(2750, 2000), { drunk: 11, goal: 8 });
  deepEqual(glasses(0, 2500), { drunk: 0, goal: 10 });
});

const board50: ManualForm = { name: 'Annemin kuru fasulyesi', portion: '1 kase', kcal: '310', protein: '18', carbs: '41', fat: '8' };

Deno.test('manualItem: board 50 as a meal item', () => {
  deepEqual(manualItem(board50, '1 porsiyon'), {
    name: 'Annemin kuru fasulyesi',
    portion_label: '1 kase',
    grams: 100,
    category: 'mixed',
    kcal: 310,
    protein_g: 18,
    carbs_g: 41,
    fat_g: 8,
    fiber_g: 0,
    sugar_g: 0,
    sodium_mg: 0,
    advised_fraction: null,
    eaten_fraction: 1,
    estimated: false,
  });
});

Deno.test('manualItem: a name and calories are enough (scenario 12)', () => {
  const item = manualItem({ name: '  Kumru ', portion: '', kcal: '450', protein: '', carbs: '', fat: '' }, '1 porsiyon');
  equal(item?.name, 'Kumru');
  equal(item?.portion_label, '1 porsiyon');
  equal(item?.kcal, 450);
  equal(item?.protein_g, 0);
});

Deno.test('manualItem: decimals with a comma or a point', () => {
  const item = manualItem({ ...board50, protein: '12,5', fat: '3.5' }, '1 porsiyon');
  equal(item?.protein_g, 12.5);
  equal(item?.fat_g, 3.5);
});

Deno.test('manualItem: nothing to log without a name or valid numbers', () => {
  equal(manualItem({ ...board50, name: '   ' }, '1 porsiyon'), null);
  equal(manualItem({ ...board50, kcal: '' }, '1 porsiyon'), null);
  equal(manualItem({ ...board50, kcal: '31.5' }, '1 porsiyon'), null, 'calories are whole');
  equal(manualItem({ ...board50, kcal: '-5' }, '1 porsiyon'), null);
  equal(manualItem({ ...board50, kcal: '12345' }, '1 porsiyon'), null);
  equal(manualItem({ ...board50, carbs: 'çok' }, '1 porsiyon'), null);
  equal(manualItem({ ...board50, fat: '1,25' }, '1 porsiyon'), null, 'one decimal, as numeric(6,1)');
});

Deno.test('manualItem: the title fits meals.title', () => {
  equal(manualItem({ ...board50, name: 'a'.repeat(100) }, '1 porsiyon')?.name.length, 80);
});

Deno.test('minutesByKind: summed per kind in the order first logged', () => {
  deepEqual(minutesByKind([]), []);
  deepEqual(
    minutesByKind([
      { kind: 'walk', minutes: 30 },
      { kind: 'run', minutes: 15 },
      { kind: 'walk', minutes: 5 },
    ]),
    [
      { kind: 'walk', minutes: 35 },
      { kind: 'run', minutes: 15 },
    ],
  );
});

Deno.test('healthTip: board 54, protein fine and no vegetables', () => {
  deepEqual(healthTip({ protein: 2, fibre: 1, sugar: 2, sodium: 2, vegFruit: 0 }), { praise: 'protein', suggest: 'vegFruit' });
  deepEqual(healthTip({ protein: 2, fibre: 2, sugar: 2, sodium: 2, vegFruit: 0 }), { praise: 'protein', suggest: 'vegFruit' });
});

Deno.test('healthTip: the fewest points win, ties in the fixed order', () => {
  deepEqual(healthTip({ protein: 1, fibre: 0, sugar: 2, sodium: 0, vegFruit: 2 }), { praise: 'vegFruit', suggest: 'fibre' });
  deepEqual(healthTip({ protein: 1, fibre: 2, sugar: 0, sodium: 2, vegFruit: 2 }), { praise: 'fibre', suggest: 'sugar' });
  deepEqual(healthTip({ protein: 2, fibre: 2, sugar: 2, sodium: 0, vegFruit: 2 }), { praise: 'protein', suggest: 'sodium' });
});

Deno.test('healthTip: nothing to praise, nothing to suggest', () => {
  deepEqual(healthTip({ protein: 0, fibre: 1, sugar: 0, sodium: 0, vegFruit: 0 }), { praise: null, suggest: 'vegFruit' });
  deepEqual(healthTip({ protein: 2, fibre: 2, sugar: 2, sodium: 2, vegFruit: 2 }), { praise: 'protein', suggest: null });
});

Deno.test('sameNamed: a name saved again finds the own food it already is', () => {
  const own = [
    { id: 'a', name_tr: 'Kumru' },
    { id: 'b', name_tr: 'Işkembe çorbası' },
    { id: 'c', name_tr: 'Annemin kuru fasulyesi' },
  ];
  equal(sameNamed(own, '  kumru ')?.id, 'a', 'trimmed, case ignored');
  equal(sameNamed(own, 'IŞKEMBE ÇORBASI')?.id, 'b', 'capital I is the dotless ı in Turkish');
  equal(sameNamed(own, 'ışkembe  çorbası')?.id, 'b', 'inner spaces');
  equal(sameNamed(own, 'ANNEMİN KURU FASULYESİ')?.id, 'c', 'capital İ');
  equal(sameNamed(own, 'Kumru tost'), undefined);
  equal(sameNamed([], 'Kumru'), undefined);
  equal(nameKey(' Pizza  Margherita '), 'pizza margherita');
});
