// weather-refresh (contracts/api.md, Scheduled jobs; research.md section 9; D72) against the local
// stack: the handler is called directly (D24) with a provider passed in, so no test reaches a
// weather service (D7); MET Norway's provider runs on a fake fetch that answers with a real
// Locationforecast answer (D130). weather_cache is shared by every user
// of the local stack, so the last test refreshes it with the stub at the real clock, which is
// what the development run leaves there too.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/weather-refresh.test.ts

import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1.0.19";
import cities from "../../functions/_shared/cities_tr.json" with { type: "json" };
import {
  conditionOf,
  createHandler,
  metNorway,
  stubProvider,
  stubWeather,
} from "../../functions/weather-refresh/handler.ts";
import { admin, STORY_DAY, STORY_WEATHER } from "../fixtures/reference.ts";

const SECRET = "cron-secret-for-tests";
Deno.env.set("CRON_SECRET", SECRET);

const ISTANBUL = cities.find((c) => c.name === "İstanbul")!;

const call = (fn: (req: Request) => Promise<Response>, auth?: string) =>
  fn(
    new Request("http://localhost/functions/v1/weather-refresh", {
      method: "POST",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    }),
  );

async function cache() {
  const { data, error } = await admin.from("weather_cache").select().order("city");
  if (error) throw error;
  return data as {
    city: string;
    fetched_at: string;
    temp_c: number;
    high_c: number;
    condition: string;
  }[];
}

Deno.test("conditionOf: every MET symbol code as one of the four conditions, with or without suffix", () => {
  const expected = {
    clear: ["clearsky", "fair"],
    cloudy: ["partlycloudy", "cloudy", "fog"],
    rain: [
      ...["lightrainshowers", "rainshowers", "heavyrainshowers"],
      ...["lightrainshowersandthunder", "rainshowersandthunder", "heavyrainshowersandthunder"],
      ...["lightsleetshowers", "sleetshowers", "heavysleetshowers"],
      ...["lightssleetshowersandthunder", "sleetshowersandthunder", "heavysleetshowersandthunder"],
      ...["lightrain", "rain", "heavyrain", "lightrainandthunder", "rainandthunder"],
      ...["heavyrainandthunder", "lightsleet", "sleet", "heavysleet", "lightsleetandthunder"],
      ...["sleetandthunder", "heavysleetandthunder"],
    ],
    snow: [
      ...["lightsnowshowers", "snowshowers", "heavysnowshowers"],
      ...["lightssnowshowersandthunder", "snowshowersandthunder", "heavysnowshowersandthunder"],
      ...["lightsnow", "snow", "heavysnow"],
      ...["lightsnowandthunder", "snowandthunder", "heavysnowandthunder"],
    ],
  };
  let count = 0;
  for (const [condition, codes] of Object.entries(expected)) {
    for (const code of codes) {
      count++;
      assertEquals(conditionOf(code), condition, code);
      for (const suffix of ["day", "night", "polartwilight"]) {
        assertEquals(conditionOf(`${code}_${suffix}`), condition, `${code}_${suffix}`);
      }
    }
  }
  assertEquals(count, 41, "the 41 codes of the legend");
  for (const code of ["hail", "", "clearsky_dusk", "rain_night_day", "partly"]) {
    assertEquals(conditionOf(code), null, code);
  }
});

/** A fetch that records the request and answers like Locationforecast for one location. */
function forecastFetch(answer: unknown, status = 200) {
  const requests: { url: URL; init?: RequestInit }[] = [];
  const fetchFn: typeof fetch = (input, init) => {
    requests.push({ url: new URL(String(input)), init });
    return Promise.resolve(Response.json(answer, { status }));
  };
  return { requests, fetchFn };
}

/** A real compact answer for İstanbul (22 December 2026, 17:00 UTC, 30 hours), cut down to the
 * fields the provider reads. */
const MET = JSON.parse(
  await Deno.readTextFile(new URL("../fixtures/met-istanbul.json", import.meta.url)),
);
/** 11:00 in Istanbul on 23 December: the forecast's first hours are still yesterday's evening. */
const MET_NOW = () => new Date("2026-12-23T08:00:00Z");

/** An answer of one hour with the given temperature and symbol codes. */
const hour = (temp: number, next1?: string, next6?: string) => ({
  properties: {
    timeseries: [{
      time: "2026-12-23T08:00:00Z",
      data: {
        instant: { details: { air_temperature: temp } },
        ...(next1 && { next_1_hours: { summary: { symbol_code: next1 } } }),
        ...(next6 && { next_6_hours: { summary: { symbol_code: next6 } } }),
      },
    }],
  },
});

Deno.test("metNorway: the compact forecast of one city with four decimals and a User-Agent", async () => {
  const { requests, fetchFn } = forecastFetch(MET);
  await metNorway(fetchFn, MET_NOW)(ISTANBUL);
  await metNorway(fetchFn, MET_NOW)({ name: "x", lat: 39.123456789, lon: 30.5 });
  const [first, second] = requests;
  assertEquals(
    first!.url.origin + first!.url.pathname,
    "https://api.met.no/weatherapi/locationforecast/2.0/compact",
  );
  assertEquals(Object.fromEntries(first!.url.searchParams), { lat: "41.0082", lon: "28.9784" });
  assertEquals(Object.fromEntries(second!.url.searchParams), { lat: "39.1235", lon: "30.5" });
  assertEquals(
    new Headers(first!.init?.headers).get("User-Agent"),
    "DilimAI/1.0 github.com/hafeez84/dilim-ai",
  );
  assert(first!.init?.signal, "with a timeout");
});

Deno.test("metNorway: the first hour's temperature and symbol, the high of today's hours", async () => {
  const { fetchFn } = forecastFetch(MET);
  // First hour 12.9 °C, light rain showers; today in Istanbul (23 December) peaks at 15.5 °C.
  assertEquals(await metNorway(fetchFn, MET_NOW)(ISTANBUL), {
    temp_c: 13,
    high_c: 16,
    condition: "rain",
  });
  // On the forecast's own first evening (22 December, 20:30 Istanbul) only four hours are today's:
  // the high is 12.9 °C.
  assertEquals(
    (await metNorway(fetchFn, () => new Date("2026-12-22T17:30:00Z"))(ISTANBUL)).high_c,
    13,
  );
  // The high is never below the temperature now, even with no hour of today in the answer.
  const late = forecastFetch(hour(31.2, "clearsky_day"));
  assertEquals(await metNorway(late.fetchFn, () => new Date("2026-12-25T08:00:00Z"))(ISTANBUL), {
    temp_c: 31,
    high_c: 31,
    condition: "clear",
  });
});

Deno.test("metNorway: the condition from next_1_hours without suffix, else next_6_hours", async () => {
  const run = (answer: unknown) => metNorway(forecastFetch(answer).fetchFn, MET_NOW)(ISTANBUL);
  assertEquals((await run(hour(2, "heavysnow_day", "clearsky_day"))).condition, "snow");
  assertEquals((await run(hour(2, "fair_night"))).condition, "clear");
  assertEquals((await run(hour(2, "fog"))).condition, "cloudy");
  assertEquals((await run(hour(2, undefined, "sleetshowers_polartwilight"))).condition, "rain");
});

Deno.test("metNorway: an error, an unknown code or a missing field fails the city", async () => {
  const failing = [
    forecastFetch({ error: true }, 403),
    forecastFetch(hour(2, "hail")),
    forecastFetch(hour(2)),
    forecastFetch({ properties: { timeseries: [] } }),
    forecastFetch({
      properties: { timeseries: [{ time: "x", data: { instant: { details: {} } } }] },
    }),
  ];
  for (const { fetchFn } of failing) {
    await assertRejects(() => metNorway(fetchFn, MET_NOW)(ISTANBUL));
  }
});

Deno.test("stubWeather: the boards' weather in İstanbul for each season, the same every time", () => {
  assertEquals(stubWeather("İstanbul", STORY_DAY.date), STORY_WEATHER, "the fixture's weather");
  assertEquals(stubWeather("İstanbul", "2027-04-13"), {
    temp_c: 16,
    high_c: 18,
    condition: "rain",
  });
  assertEquals(stubWeather("İstanbul", "2027-07-20"), {
    temp_c: 33,
    high_c: 35,
    condition: "clear",
  });
  assertEquals(stubWeather("İstanbul", "2027-10-18"), {
    temp_c: 14,
    high_c: 17,
    condition: "cloudy",
  });
  for (const city of cities) {
    const weather = stubWeather(city.name, "2026-12-28");
    assertEquals(weather, stubWeather(city.name, "2026-12-28"), city.name);
    assertEquals(weather.condition, "snow", city.name);
    assert(Math.abs(weather.temp_c - 2) <= 3, city.name);
    assertEquals(weather.high_c - weather.temp_c, 2, city.name);
  }
  assert(stubWeather("Ankara", "2026-12-28").temp_c !== stubWeather("İzmir", "2026-12-28").temp_c);
});

Deno.test("weather-refresh: only with the cron secret", async () => {
  const fn = createHandler({ provider: () => Promise.reject(new Error("not called")) });
  for (const auth of [undefined, "wrong"]) {
    const res = await call(fn, auth);
    assertEquals(res.status, 401);
    assertEquals((await res.json()).error.code, "unauthorized");
  }
});

Deno.test("weather-refresh: every province; a failed city keeps its old row", async () => {
  const VAN = {
    city: "Van",
    fetched_at: "2026-12-27T21:00:00+00:00",
    temp_c: -7,
    high_c: -3,
    condition: "clear",
  };
  const up = await admin.from("weather_cache").upsert(VAN);
  if (up.error) throw up.error;

  // 28 December 2026, 22:00 in Istanbul (the job's run at 19:00 UTC).
  const NOW = new Date("2026-12-28T19:00:00Z");
  const stub = stubProvider(() => NOW);
  const asked: string[] = [];
  const fn = createHandler({
    now: () => NOW,
    provider: (city) => {
      asked.push(city.name);
      return city.name === "Van" ? Promise.reject(new Error("timeout")) : stub(city);
    },
  });
  const res = await call(fn, SECRET);
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { refreshed: 80, failed: ["Van"] });
  assertEquals(asked.toSorted(), cities.map((c) => c.name).toSorted(), "each province once");

  const rows = await cache();
  assertEquals(rows.length, 81);
  for (const row of rows) {
    if (row.city === "Van") {
      assertEquals({ ...row, fetched_at: Date.parse(row.fetched_at) }, {
        ...VAN,
        fetched_at: Date.parse(VAN.fetched_at),
      });
      continue;
    }
    const { city, fetched_at, ...weather } = row;
    assertEquals(Date.parse(fetched_at), NOW.getTime(), city);
    assertEquals(weather, stubWeather(city, "2026-12-28"), city);
  }
  assertEquals(rows.find((r) => r.city === "İstanbul")?.temp_c, 2, "board 21: 2° karlı");
});

Deno.test("weather-refresh: today's stored high is kept, yesterday's is not; five calls at a time", async () => {
  const NOW = new Date("2026-12-28T19:00:00Z"); // 22:00 on 28 December in Istanbul
  const stored = [
    { city: "Ankara", fetched_at: "2026-12-28T10:00:00Z", temp_c: 9, high_c: 20 }, // today, higher
    { city: "Bursa", fetched_at: "2026-12-28T10:00:00Z", temp_c: 5, high_c: 6 }, // today, lower
    { city: "İzmir", fetched_at: "2026-12-27T10:00:00Z", temp_c: 20, high_c: 25 }, // yesterday
    // 21:30 UTC on the 27th is already the 28th in Istanbul, so it is today's.
    { city: "Adana", fetched_at: "2026-12-27T21:30:00Z", temp_c: 9, high_c: 22 },
  ].map((r) => ({ ...r, condition: "clear" }));
  const up = await admin.from("weather_cache").upsert(stored);
  if (up.error) throw up.error;

  let running = 0;
  let most = 0;
  const fn = createHandler({
    now: () => NOW,
    provider: async () => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 1));
      running--;
      return { temp_c: 8, high_c: 10, condition: "rain" };
    },
  });
  assertEquals(await (await call(fn, SECRET)).json(), { refreshed: 81, failed: [] });
  assertEquals(most, 5);

  const high = Object.fromEntries((await cache()).map((r) => [r.city, r.high_c]));
  assertEquals(high["Ankara"], 20);
  assertEquals(high["Adana"], 22);
  assertEquals(high["Bursa"], 10);
  assertEquals(high["İzmir"], 10);
  assertEquals(high["Van"], 10);
});

Deno.test("weather-refresh: with the stub at the real clock, as the development run", async () => {
  const before = Date.now();
  const res = await call(createHandler({ provider: stubProvider() }), SECRET);
  assertEquals(await res.json(), { refreshed: 81, failed: [] });
  const rows = await cache();
  assertEquals(rows.length, 81);
  assert(rows.every((r) => Date.parse(r.fetched_at) >= before - 1000), "all fetched now");
});
