// weather-refresh (contracts/api.md, Scheduled jobs; research.md section 9; D72) against the local
// stack: the handler is called directly (D24) with a provider passed in, so no test reaches a
// weather service (D7); Open-Meteo's provider runs on a fake fetch that answers as its forecast
// API documents (open-meteo.com/en/docs, read 2026-12-18). weather_cache is shared by every user
// of the local stack, so the last test refreshes it with the stub at the real clock, which is
// what the development run leaves there too.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/weather-refresh.test.ts

import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1.0.19";
import cities from "../../functions/_shared/cities_tr.json" with { type: "json" };
import {
  conditionOf,
  createHandler,
  openMeteo,
  stubProvider,
  stubWeather,
} from "../../functions/weather-refresh/handler.ts";
import { admin, STORY_DAY, STORY_WEATHER } from "../fixtures/reference.ts";

const SECRET = "cron-secret-for-tests";
Deno.env.set("CRON_SECRET", SECRET);
Deno.env.set("WEATHER_API_KEY", "key-for-tests");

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

Deno.test("conditionOf: the WMO codes as the four conditions of the themes", () => {
  const expected = {
    clear: [0, 1],
    cloudy: [2, 3, 45, 48],
    rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 97, 99],
    snow: [71, 73, 75, 77, 85, 86],
  };
  for (const [condition, codes] of Object.entries(expected)) {
    for (const code of codes) assertEquals(conditionOf(code), condition, `code ${code}`);
  }
  for (const code of [4, 50, 100, -1, 2.5]) assertEquals(conditionOf(code), null, `code ${code}`);
});

/** A fetch that records the URL and answers like the forecast API for one location. */
function forecastFetch(answer: unknown, status = 200) {
  const urls: URL[] = [];
  const fetchFn: typeof fetch = (input) => {
    urls.push(new URL(String(input)));
    return Promise.resolve(Response.json(answer, { status }));
  };
  return { urls, fetchFn };
}

/** The forecast API's answer with `current` and `daily` as the request asks for them. */
const forecast = (temp: number, code: number, max: number) => ({
  latitude: 41.0,
  longitude: 29.0,
  utc_offset_seconds: 10800,
  timezone: "Europe/Istanbul",
  current_units: {
    time: "iso8601",
    interval: "seconds",
    temperature_2m: "°C",
    weather_code: "wmo code",
  },
  current: { time: "2026-12-28T19:30", interval: 900, temperature_2m: temp, weather_code: code },
  daily_units: { time: "iso8601", temperature_2m_max: "°C" },
  daily: { time: ["2026-12-28"], temperature_2m_max: [max] },
});

Deno.test("openMeteo: the commercial forecast API for one city, read into whole degrees", async () => {
  const { urls, fetchFn } = forecastFetch(forecast(2.4, 71, 3.6));
  assertEquals(await openMeteo(fetchFn)(ISTANBUL), { temp_c: 2, high_c: 4, condition: "snow" });
  const url = urls[0]!;
  assertEquals(url.origin + url.pathname, "https://customer-api.open-meteo.com/v1/forecast");
  assertEquals(Object.fromEntries(url.searchParams), {
    latitude: "41.0082",
    longitude: "28.9784",
    current: "temperature_2m,weather_code",
    daily: "temperature_2m_max",
    timezone: "Europe/Istanbul",
    forecast_days: "1",
    apikey: "key-for-tests",
  });

  // The day's high is never below the temperature now; 29.6 °C is a high of 30 (2,500 ml).
  const hot = forecastFetch(forecast(31.2, 0, 29.6));
  assertEquals(await openMeteo(hot.fetchFn)(ISTANBUL), {
    temp_c: 31,
    high_c: 31,
    condition: "clear",
  });
  const warm = forecastFetch(forecast(27, 2, 29.6));
  assertEquals((await openMeteo(warm.fetchFn)(ISTANBUL)).high_c, 30);
});

Deno.test("openMeteo: an error, an unknown code or a missing field fails the city", async () => {
  const failing = [
    forecastFetch({ error: true, reason: "Too many requests" }, 429),
    forecastFetch(forecast(2, 42, 4)),
    forecastFetch({ ...forecast(2, 71, 4), daily: { time: [], temperature_2m_max: [] } }),
    forecastFetch({ current: { temperature_2m: null, weather_code: 71 } }),
  ];
  for (const { fetchFn } of failing) await assertRejects(() => openMeteo(fetchFn)(ISTANBUL));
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

Deno.test("weather-refresh: with the stub at the real clock, as the development run", async () => {
  const before = Date.now();
  const res = await call(createHandler({ provider: stubProvider() }), SECRET);
  assertEquals(await res.json(), { refreshed: 81, failed: [] });
  const rows = await cache();
  assertEquals(rows.length, 81);
  assert(rows.every((r) => Date.parse(r.fetched_at) >= before - 1000), "all fetched now");
});
