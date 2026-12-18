// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal, ok } from 'node:assert/strict';

import cities from '../../../supabase/functions/_shared/cities_tr.json' with { type: 'json' };
import { themeFor } from '../../../supabase/functions/_shared/rules.ts';
import { compareTr, firstSentence, foodIdsFrom, freshWeather, KABAK_PIRASA_DISHES, nearestProvince } from './weatherView.ts';

Deno.test('a reading is matched to the nearest of the 81 provinces', () => {
  equal(cities.length, 81);
  equal(nearestProvince(38.4237, 27.1428, cities), 'İzmir'); // Konak, the centre
  equal(nearestProvince(41.0082, 28.9784, cities), 'İstanbul'); // Sultanahmet
  equal(nearestProvince(39.9208, 32.8541, cities), 'Ankara'); // Kızılay
  equal(nearestProvince(40.7654, 29.9408, cities), 'Kocaeli'); // İzmit
  equal(nearestProvince(37.0344, 27.4305, cities), 'Muğla'); // Bodrum is nearer Muğla's centre than Aydın's
});

Deno.test('provinces are listed in Turkish alphabetical order', () => {
  const sorted = ['İzmir', 'Iğdır', 'Çorum', 'Ankara', 'Şanlıurfa', 'Siirt', 'Ordu', 'Ömer', 'Isparta', 'Uşak', 'Ünye']
    .sort(compareTr);
  deepEqual(sorted, ['Ankara', 'Çorum', 'Iğdır', 'Isparta', 'İzmir', 'Ordu', 'Ömer', 'Siirt', 'Şanlıurfa', 'Uşak', 'Ünye']);
  const all = cities.map((c: { name: string }) => c.name).sort(compareTr);
  equal(all[0], 'Adana');
  equal(all[80], 'Zonguldak');
  equal(all.indexOf('Iğdır') < all.indexOf('Isparta') && all.indexOf('Isparta') < all.indexOf('İstanbul'), true);
});

Deno.test('a weather row older than the limit counts as no weather (D74)', () => {
  const row = { temp_c: 2, high_c: 4, condition: 'snow', fetched_at: '2026-12-28T12:00:00Z' } as const;
  const at = (iso: string) => new Date(iso);
  deepEqual(freshWeather(row, at('2026-12-28T17:59:00Z'), 6), { temp_c: 2, high_c: 4, condition: 'snow' });
  deepEqual(freshWeather(row, at('2026-12-28T18:00:00Z'), 6), { temp_c: 2, high_c: 4, condition: 'snow' });
  equal(freshWeather(row, at('2026-12-28T18:01:00Z'), 6), null);
  equal(freshWeather(null, at('2026-12-28T12:00:00Z'), 6), null);
  // A stale row: the date alone and the season's look.
  const stale = freshWeather(row, at('2026-12-29T12:00:00Z'), 6);
  deepEqual(themeFor('2026-12-28', stale?.condition ?? null, 'auto'), { season: 'winter', weather: null });
  deepEqual(themeFor('2026-12-28', freshWeather(row, at('2026-12-28T13:00:00Z'), 6)?.condition ?? null, 'auto'), { season: 'winter', weather: 'snow' });
});

Deno.test("the next-meal card's first sentence follows the weather and the season (spec US9 scenario 4)", () => {
  const hot = 30;
  const weather = (temp_c: number, high_c: number, condition: 'clear' | 'cloudy' | 'rain' | 'snow') => ({ temp_c, high_c, condition });
  // Boards 21, 28, 29 and 30 at dinner; board 30 with a courgette or leek dish ahead in the menu.
  equal(firstSentence('dinner', 'winter', weather(2, 4, 'snow'), hot, false), null);
  equal(firstSentence('dinner', 'spring', weather(16, 18, 'rain'), hot, false), 'rain');
  equal(firstSentence('dinner', 'summer', weather(33, 33, 'clear'), hot, false), 'heat');
  equal(firstSentence('dinner', 'autumn', weather(14, 16, 'cloudy'), hot, true), 'autumn');
  // "menüne ekledim" must be true: no such dish ahead (or no menu), no autumn sentence.
  equal(firstSentence('dinner', 'autumn', weather(14, 16, 'cloudy'), hot, false), null);
  // Such a dish outside autumn says nothing either: the sentence is the board's autumn one.
  equal(firstSentence('dinner', 'winter', weather(2, 4, 'snow'), hot, true), null);
  // From a high of 30, also when it is cooler now; heat comes before rain.
  equal(firstSentence('breakfast', 'summer', weather(24, 30, 'clear'), hot, false), 'heat');
  equal(firstSentence('dinner', 'summer', weather(29, 31, 'rain'), hot, false), 'heat');
  equal(firstSentence('dinner', 'summer', weather(29, 29, 'clear'), hot, false), null);
  // Rain speaks of the evening: at other meals the plain sentence.
  equal(firstSentence('lunch', 'spring', weather(16, 18, 'rain'), hot, false), null);
  equal(firstSentence('lunch', 'autumn', weather(12, 14, 'rain'), hot, true), 'autumn');
  // No city or no row: only the season's dish.
  equal(firstSentence('dinner', 'autumn', null, hot, true), 'autumn');
  equal(firstSentence('dinner', 'winter', null, hot, false), null);
});

Deno.test('the courgette and leek dishes are exactly the food list dishes made with them', () => {
  const csv = Deno.readTextFileSync(new URL('../../../data/foods/foods_tr.csv', import.meta.url)).trim().split('\n');
  const header = (csv[0] ?? '').split(';');
  const [slugAt, recipeAt] = [header.indexOf('slug'), header.indexOf('recipe')];
  const withThem = csv.slice(1).map((line) => line.split(';')).filter((cols) => (cols[recipeAt] ?? '').split(',').some((part) => ['kabak', 'pirasa'].includes(part.split('=')[0] ?? ''))).map((cols) => cols[slugAt]);
  deepEqual([...KABAK_PIRASA_DISHES].sort(), withThem.sort());
  ok(KABAK_PIRASA_DISHES.includes('zeytinyagli_pirasa'));
});

Deno.test("the menu's food ids from today to the end of the week", () => {
  const meals = [
    { day: '2027-10-17', items: [{ food_id: 'past' }] },
    { day: '2027-10-18', items: [{ food_id: 'today' }, { food_id: null }] },
    { day: '2027-10-20', items: [{ food_id: 'later' }, { food_id: 'today' }] },
  ];
  deepEqual(foodIdsFrom(meals, '2027-10-18').sort(), ['later', 'today']);
  deepEqual(foodIdsFrom(meals, '2027-10-21'), []);
  deepEqual(foodIdsFrom([], '2027-10-18'), []);
});
