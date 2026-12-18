// The pure parts of story 9 (T141, T142): the province nearest to one location reading, the
// provinces in Turkish alphabetical order, the age of a weather row, and which first sentence the
// next-meal card gets. No
// imports, so `deno test` runs it as it is; weather.ts reads and writes the data.

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Condition = 'clear' | 'cloudy' | 'rain' | 'snow';

/** The city's row of `weather_cache` (build-state/s9-shapes.md): whole °C now and the day's high. */
export type Weather = { temp_c: number; high_c: number; condition: Condition };

/** The row as read, with the time it was fetched. */
export type WeatherRow = Weather & { fetched_at: string };

/** The weather of a row fetched at most `maxHours` ago by the phone's real clock (D74); an older
 * row, like no row, gives no weather: the date alone and the season's theme. */
export function freshWeather(row: WeatherRow | null, now: Date, maxHours: number): Weather | null {
  if (!row || now.getTime() - Date.parse(row.fetched_at) > maxHours * 3_600_000) return null;
  return { temp_c: row.temp_c, high_c: row.high_c, condition: row.condition };
}

/** One entry of supabase/seed/cities_tr.json; `name` is the value of `profiles.city`. */
export type Province = { name: string; lat: number; lon: number };

/**
 * The province whose centre is nearest, by the squared distance in degrees with the longitude
 * scaled by the cosine of the latitude (an equirectangular projection: at Turkey's size the error
 * against the great circle is far below the distance between two centres). The coordinates are
 * used here and nowhere else (D72).
 * ponytail: nearest centre, not the province the point lies in; near a border a reading can name
 * the neighbour. The user can pick from the list; province outlines would be needed to do better.
 */
export function nearestProvince(lat: number, lon: number, provinces: readonly Province[]): string {
  const scale = Math.cos((lat * Math.PI) / 180);
  let best = '';
  let bestDistance = Infinity;
  for (const p of provinces) {
    const distance = (p.lat - lat) ** 2 + ((p.lon - lon) * scale) ** 2;
    if (distance < bestDistance) [best, bestDistance] = [p.name, distance];
  }
  return best;
}

const ALPHABET = 'abcçdefgğhıijklmnoöprsştuüvyz';
/** Lower case the Turkish way: I is ı and İ is i. */
const letters = (s: string) => [...s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase()];
const rank = (c: string) => {
  const i = ALPHABET.indexOf(c);
  return i < 0 ? ALPHABET.length + c.charCodeAt(0) : i;
};

/** Turkish alphabetical order (Çorum after Ankara, Iğdır before İzmir), for the city list. No
 * `localeCompare`: phones do not agree on Turkish collation (D15). */
export function compareTr(a: string, b: string): number {
  const [x, y] = [letters(a), letters(b)];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = rank(x[i] ?? '') - rank(y[i] ?? '');
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

/**
 * The food list's dishes made with courgette (`kabak`) or leek (`pirasa`), by slug: the only dishes
 * board 30's "Kabak ve pırasa mevsimi geldi, menüne ekledim" may be said about. The recipes live
 * in data/foods/ only, not in the database, so the slugs are listed here and weatherView.test.ts
 * checks them against the recipes of data/foods/foods_tr.csv.
 */
export const KABAK_PIRASA_DISHES: readonly string[] = [
  'sebze_corbasi',
  'saksuka',
  'kabak_mucver',
  'etli_kabak_dolmasi',
  'turlu',
  'sebze_guvec',
  'zeytinyagli_pirasa',
  'haslanmis_sebze',
  'izgara_sebze',
];

/** The food ids of the week's menu items on `today` and the days after it (`menu_meals.items`). */
export function foodIdsFrom(meals: readonly { day: string; items: readonly { food_id: string | null }[] }[], today: string): string[] {
  const ids = meals.filter((m) => m.day >= today).flatMap((m) => m.items.flatMap((i) => (i.food_id ? [i.food_id] : [])));
  return [...new Set(ids)];
}

/**
 * The first sentence of the next-meal card (spec US9 scenario 4; boards 28 to 30): `heat` from a
 * day's high of `hotDayHighC` (the water goal's threshold), `rain` on a rainy evening (the board
 * speaks of the evening), `autumn` in autumn when the week's menu really has a courgette or leek
 * dish from today on (`seasonDish`: the sentence says "menüne ekledim"); otherwise none (board 21:
 * snow has no sentence of its own). It follows the real date and weather, not a season picked by
 * hand.
 */
export function firstSentence(
  slot: string,
  season: Season,
  weather: Weather | null,
  hotDayHighC: number,
  seasonDish: boolean,
): 'heat' | 'rain' | 'autumn' | null {
  if (weather && weather.high_c >= hotDayHighC) return 'heat';
  if (weather?.condition === 'rain' && slot === 'dinner') return 'rain';
  return season === 'autumn' && seasonDish ? 'autumn' : null;
}
