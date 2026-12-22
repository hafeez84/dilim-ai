// POST weather-refresh (contracts/api.md, Scheduled jobs; research.md section 9; D72, D74): called
// every three hours by the cron job `weather` with the secret; the body is ignored. Asks the
// weather provider for each of the 81 provinces of _shared/cities_tr.json and upserts
// weather_cache: the temperature now, the day's high and the condition, in whole degrees. All 81,
// not only the cities in use: a city picked on the theme screen has its weather at once (board
// 31), and the cost is fixed (648 calls a day). A city whose fetch fails keeps its old row and
// does not stop the others. The provider is a parameter, so no test calls a weather service
// (D7); with WEATHER_STUB=1 it answers canned weather.

import { z } from "zod";
import cities from "../_shared/cities_tr.json" with { type: "json" };
import { admin, handle, json } from "../_shared/guard.ts";
import { type Season, season, type WeatherCondition } from "../_shared/rules.ts";

export interface City {
  name: string;
  lat: number;
  lon: number;
}

/** What weather_cache keeps of a city, in whole degrees Celsius. */
export interface Weather {
  temp_c: number;
  high_c: number;
  condition: WeatherCondition;
}

/** The one thing a weather provider does (D72). */
export type WeatherProvider = (city: City) => Promise<Weather>;

/** MET Norway's symbol codes (github.com/metno/weathericons, weather/legend.csv, read 2026-12-22)
 * without their _day, _night and _polartwilight suffix, by the condition the themes and rules.ts
 * themeFor know. Fair and partly cloudy keep the spirit of the old WMO table (0 and 1 clear, 2
 * cloudy): "fair" is clear, "partlycloudy" is cloudy; fog is cloudy. Rain, rain showers, thunder
 * with rain and sleet are rain (sleet is wet, not settled snow); every kind of snow, thunder with
 * snow included, is snow. The two "lightss..." spellings are MET's own typo and are in the API. */
const CONDITIONS: Record<WeatherCondition, readonly string[]> = {
  clear: ["clearsky", "fair"],
  cloudy: ["partlycloudy", "cloudy", "fog"],
  rain: [
    "lightrainshowers",
    "rainshowers",
    "heavyrainshowers",
    "lightrainshowersandthunder",
    "rainshowersandthunder",
    "heavyrainshowersandthunder",
    "lightsleetshowers",
    "sleetshowers",
    "heavysleetshowers",
    "lightssleetshowersandthunder",
    "sleetshowersandthunder",
    "heavysleetshowersandthunder",
    "lightrain",
    "rain",
    "heavyrain",
    "lightrainandthunder",
    "rainandthunder",
    "heavyrainandthunder",
    "lightsleet",
    "sleet",
    "heavysleet",
    "lightsleetandthunder",
    "sleetandthunder",
    "heavysleetandthunder",
  ],
  snow: [
    "lightsnowshowers",
    "snowshowers",
    "heavysnowshowers",
    "lightssnowshowersandthunder",
    "snowshowersandthunder",
    "heavysnowshowersandthunder",
    "lightsnow",
    "snow",
    "heavysnow",
    "lightsnowandthunder",
    "snowandthunder",
    "heavysnowandthunder",
  ],
};

/** The condition of a MET symbol code (suffix allowed), or null for a code the table does not know. */
export function conditionOf(symbol: string): WeatherCondition | null {
  const code = symbol.replace(/_(day|night|polartwilight)$/, "");
  const found = Object.entries(CONDITIONS).find(([, codes]) => codes.includes(code));
  return (found?.[0] as WeatherCondition | undefined) ?? null;
}

const TIMEOUT_MS = 8000;

/** MET Norway's terms ask for an identifying User-Agent with a contact (D130). */
export const USER_AGENT = "DilimAI/1.0 github.com/hafeez84/dilim-ai";

/** The parts of the compact forecast the provider reads. */
const Summary = z.object({ summary: z.object({ symbol_code: z.string() }) });
const Forecast = z.object({
  properties: z.object({
    timeseries: z.array(z.object({
      time: z.string(),
      data: z.object({
        instant: z.object({ details: z.object({ air_temperature: z.number() }) }),
        next_1_hours: Summary.optional(),
        next_6_hours: Summary.optional(),
      }),
    })).min(1),
  }),
});

/** Today's date in Istanbul. */
function istanbulDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(at);
}

/** Coordinates of at most four decimals: MET answers 403 to more. */
const coordinate = (degrees: number) => String(Number(degrees.toFixed(4)));

/** MET Norway's Locationforecast 2.0 (api.met.no, no key): the temperature of the first hour, the
 * condition of its symbol code, and the highest temperature of today's hours in Istanbul's time
 * zone (all of Turkey's) that the forecast still holds, at least the temperature now. */
export function metNorway(
  fetchFn: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): WeatherProvider {
  return async (city) => {
    const url = new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");
    url.search = new URLSearchParams({ lat: coordinate(city.lat), lon: coordinate(city.lon) })
      .toString();
    const res = await fetchFn(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`MET Norway answered ${res.status}`);
    const series = Forecast.parse(await res.json()).properties.timeseries;
    const first = series[0]!;
    const temp = first.data.instant.details.air_temperature;
    const symbol = (first.data.next_1_hours ?? first.data.next_6_hours)?.summary.symbol_code;
    if (!symbol) throw new Error("no symbol code in the first hour");
    const condition = conditionOf(symbol);
    if (!condition) throw new Error(`unknown symbol code ${symbol}`);
    const today = istanbulDate(now());
    const high = Math.max(
      temp,
      ...series.filter((e) => istanbulDate(new Date(e.time)) === today)
        .map((e) => e.data.instant.details.air_temperature),
    );
    return { temp_c: Math.round(temp), high_c: Math.round(high), condition };
  };
}

/** The boards' weather in İstanbul for each season: 21 and 31 (2° karlı), 28 (16° yağmurlu),
 * 29 (33° güneşli, a high from 30 °C: two more glasses of water) and 30 (14° bulutlu). */
const STUB: Record<Season, Weather> = {
  winter: { temp_c: 2, high_c: 4, condition: "snow" },
  spring: { temp_c: 16, high_c: 18, condition: "rain" },
  summer: { temp_c: 33, high_c: 35, condition: "clear" },
  autumn: { temp_c: 14, high_c: 17, condition: "cloudy" },
};

/** The stub's weather of a province on a date: the season's weather of the boards, in İstanbul
 * exactly, elsewhere up to 3 degrees warmer or colder by the province's place in the list. */
export function stubWeather(name: string, date: string): Weather {
  const base = STUB[season(date)];
  const index = cities.findIndex((c) => c.name === name);
  const shift = name === "İstanbul" ? 0 : (index % 7) - 3;
  return { ...base, temp_c: base.temp_c + shift, high_c: base.high_c + shift };
}

/** The canned provider of WEATHER_STUB=1: stubWeather on the clock's date in Istanbul. */
export function stubProvider(now: () => Date = () => new Date()): WeatherProvider {
  return (city) => Promise.resolve(stubWeather(city.name, istanbulDate(now())));
}

/** Calls to the provider at a time. */
const BATCH = 5;

/** The function with a provider and a clock (fetched_at); tests pass their own. */
export function createHandler(
  {
    provider = Deno.env.get("WEATHER_STUB") === "1" ? stubProvider() : metNorway(),
    now = () => new Date(),
  }: { provider?: WeatherProvider; now?: () => Date } = {},
) {
  return handle({ auth: "cron", body: z.unknown() }, async () => {
    const at = now();
    const fetched_at = at.toISOString();
    // The day's high never falls below the one already stored for the same Istanbul date: the
    // forecast no longer holds the hours that have passed. One read, not 81.
    const stored = await admin().from("weather_cache").select("city, fetched_at, high_c");
    if (stored.error) throw stored.error;
    const today = istanbulDate(at);
    const highSoFar = new Map(
      stored.data.filter((r) => istanbulDate(new Date(r.fetched_at)) === today)
        .map((r) => [r.city as string, r.high_c as number]),
    );
    // In batches, so the 81 calls stay far below MET's 20 requests a second.
    const results: PromiseSettledResult<Weather>[] = [];
    for (let i = 0; i < cities.length; i += BATCH) {
      results.push(...await Promise.allSettled(cities.slice(i, i + BATCH).map((c) => provider(c))));
    }
    const rows = [];
    const failed: string[] = [];
    for (const [i, result] of results.entries()) {
      const city = cities[i]!.name;
      if (result.status === "fulfilled") {
        const weather = result.value;
        rows.push({
          city,
          fetched_at,
          ...weather,
          high_c: Math.max(weather.high_c, highSoFar.get(city) ?? weather.high_c),
        });
      } else {
        console.error(`weather of ${city}: ${result.reason}`);
        failed.push(city);
      }
    }
    if (rows.length) {
      const { error } = await admin().from("weather_cache").upsert(rows);
      if (error) throw error;
    }
    return json({ refreshed: rows.length, failed });
  });
}

export const handler = createHandler();
