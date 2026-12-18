// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import cities from '../../../supabase/functions/_shared/cities_tr.json' with { type: 'json' };
import { themeFor } from '../../../supabase/functions/_shared/rules.ts';
import { compareTr, firstSentence, freshWeather, nearestProvince } from './weatherView.ts';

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
  // Boards 21, 28, 29 and 30 at dinner.
  equal(firstSentence('dinner', 'winter', weather(2, 4, 'snow'), hot), null);
  equal(firstSentence('dinner', 'spring', weather(16, 18, 'rain'), hot), 'rain');
  equal(firstSentence('dinner', 'summer', weather(33, 33, 'clear'), hot), 'heat');
  equal(firstSentence('dinner', 'autumn', weather(14, 16, 'cloudy'), hot), 'autumn');
  // From a high of 30, also when it is cooler now; heat comes before rain.
  equal(firstSentence('breakfast', 'summer', weather(24, 30, 'clear'), hot), 'heat');
  equal(firstSentence('dinner', 'summer', weather(29, 31, 'rain'), hot), 'heat');
  equal(firstSentence('dinner', 'summer', weather(29, 29, 'clear'), hot), null);
  // Rain speaks of the evening: at other meals the plain sentence.
  equal(firstSentence('lunch', 'spring', weather(16, 18, 'rain'), hot), null);
  equal(firstSentence('lunch', 'autumn', weather(12, 14, 'rain'), hot), 'autumn');
  // No city or no row: only the season.
  equal(firstSentence('dinner', 'autumn', null, hot), 'autumn');
  equal(firstSentence('dinner', 'winter', null, hot), null);
});
