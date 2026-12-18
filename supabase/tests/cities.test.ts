// The 81 provinces of supabase/functions/_shared/cities_tr.json (T138; one copy for the functions
// and the app, D74): the app matches a location to the nearest of them (D72) and weather-refresh
// asks the provider for each at its coordinates. The names must be the values of the `province`
// domain of 0001_core.sql, in its plate-code order. No database needed.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/cities.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import cities from "../functions/_shared/cities_tr.json" with { type: "json" };

const CORE = new URL("../migrations/0001_core.sql", import.meta.url);

/** The values of `create domain public.province ... check (value in (...))`, in order. */
function provinces(): string[] {
  const sql = Deno.readTextFileSync(CORE);
  const list = /create domain public\.province as text check \(value in \(([^)]*)\)\)/.exec(sql);
  assert(list, "the province domain in 0001_core.sql");
  return [...list[1]!.matchAll(/'([^']+)'/g)].map(([, name]) => name!);
}

Deno.test("cities_tr.json: the 81 provinces as the province type spells them", () => {
  assertEquals(cities.length, 81);
  assertEquals(cities.map((c) => c.name), provinces());
});

Deno.test("cities_tr.json: every centre inside Turkey, no two at one place", () => {
  for (const c of cities) {
    assert(c.lat >= 35.8 && c.lat <= 42.2, `${c.name} latitude ${c.lat}`);
    assert(c.lon >= 25.6 && c.lon <= 44.9, `${c.name} longitude ${c.lon}`);
    for (const v of [c.lat, c.lon]) {
      assertEquals(Math.round(v * 1e4) / 1e4, v, `${c.name}: at most four decimals`);
    }
  }
  assertEquals(new Set(cities.map((c) => `${c.lat},${c.lon}`)).size, 81);
});

Deno.test("cities_tr.json: well-known centres where they are", () => {
  const KNOWN: Record<string, [number, number]> = {
    "İstanbul": [41.01, 28.98],
    "Ankara": [39.93, 32.86],
    "İzmir": [38.42, 27.14],
    "Antalya": [36.9, 30.71],
    "Van": [38.49, 43.38],
    "Trabzon": [41.0, 39.72],
  };
  for (const [name, [lat, lon]] of Object.entries(KNOWN)) {
    const city = cities.find((c) => c.name === name);
    assert(city, name);
    assert(Math.abs(city.lat - lat) <= 0.2 && Math.abs(city.lon - lon) <= 0.2, name);
  }
});
