// POST weather-refresh (contracts/api.md, Scheduled jobs; research.md section 9; D72): called
// every three hours by the cron job `weather` with the secret; the body is ignored. Asks the
// weather provider for each of the 81 provinces of supabase/seed/cities_tr.json and upserts
// weather_cache: the temperature now, the day's high and the condition, in whole degrees. All 81,
// not only the cities in use: a city picked on the theme screen has its weather at once (board
// 31), and the cost is fixed (648 calls a day). A city whose fetch fails keeps its old row and
// does not stop the others. The provider is a parameter, so no test calls a weather service
// (D7); with WEATHER_STUB=1 it answers canned weather.

import { z } from "zod";
import cities from "../../seed/cities_tr.json" with { type: "json" };
import { env } from "../_shared/config.ts";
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

/** WMO weather codes, as Open-Meteo returns them (open-meteo.com/en/docs), by the condition the
 * themes and rules.ts themeFor know. Fog is cloudy; drizzle, freezing rain and thunderstorms are
 * rain; snow grains and snow showers are snow. */
const CONDITIONS: Record<WeatherCondition, readonly number[]> = {
  clear: [0, 1], // clear sky, mainly clear
  cloudy: [2, 3, 45, 48], // partly cloudy, overcast, fog, depositing rime fog
  rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 97, 99],
  snow: [71, 73, 75, 77, 85, 86],
};

/** The condition of a WMO code, or null for a code the table does not know. */
export function conditionOf(code: number): WeatherCondition | null {
  const found = Object.entries(CONDITIONS).find(([, codes]) => codes.includes(code));
  return (found?.[0] as WeatherCondition | undefined) ?? null;
}

const TIMEOUT_MS = 8000;

/** The parts of the forecast API's answer the provider reads. */
const Forecast = z.object({
  current: z.object({ temperature_2m: z.number(), weather_code: z.number() }),
  daily: z.object({ temperature_2m_max: z.tuple([z.number()]) }),
});

/** Open-Meteo's forecast API on the commercial host with WEATHER_API_KEY (its free host is not
 * for commercial use): the temperature and weather code now, and the day's high in Istanbul's
 * time zone, which is all of Turkey's. */
export function openMeteo(fetchFn: typeof fetch = fetch): WeatherProvider {
  return async (city) => {
    const url = new URL("https://customer-api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: String(city.lat),
      longitude: String(city.lon),
      current: "temperature_2m,weather_code",
      daily: "temperature_2m_max",
      timezone: "Europe/Istanbul",
      forecast_days: "1",
      apikey: env("WEATHER_API_KEY"),
    }).toString();
    const res = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
    const { current, daily } = Forecast.parse(await res.json());
    const condition = conditionOf(current.weather_code);
    if (!condition) throw new Error(`unknown weather code ${current.weather_code}`);
    return {
      temp_c: Math.round(current.temperature_2m),
      // The day's high is at least the temperature now.
      high_c: Math.round(Math.max(daily.temperature_2m_max[0], current.temperature_2m)),
      condition,
    };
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

/** Today's date in Istanbul. */
function istanbulDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(at);
}

/** The canned provider of WEATHER_STUB=1: stubWeather on the clock's date in Istanbul. */
export function stubProvider(now: () => Date = () => new Date()): WeatherProvider {
  return (city) => Promise.resolve(stubWeather(city.name, istanbulDate(now())));
}

/** The function with a provider and a clock (fetched_at); tests pass their own. */
export function createHandler(
  {
    provider = Deno.env.get("WEATHER_STUB") === "1" ? stubProvider() : openMeteo(),
    now = () => new Date(),
  }: { provider?: WeatherProvider; now?: () => Date } = {},
) {
  return handle({ auth: "cron", body: z.unknown() }, async () => {
    const fetched_at = now().toISOString();
    const results = await Promise.allSettled(cities.map((city) => provider(city)));
    const rows = [];
    const failed: string[] = [];
    for (const [i, result] of results.entries()) {
      const city = cities[i]!.name;
      if (result.status === "fulfilled") rows.push({ city, fetched_at, ...result.value });
      else {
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
