# s9-server: story 9 on the server (T138, T139)

## Done (all)
- T138: supabase/migrations/0009_reference.sql (weather_cache, ramadan_times, cron `weather` 0 */3 * * *), applied with `supabase migration up --local` (no reset)
- supabase/seed/cities_tr.json (81 {name, lat, lon}, plate order, coordinates from memory); supabase/tests/cities.test.ts
- rls.test.ts: 5 rejects + 1 step (weather_cache, ramadan_times)
- "migration final" sent to main
- T139: supabase/functions/weather-refresh/{handler.ts,index.ts}, [functions.weather-refresh] in config.toml; supabase/tests/functions/weather-refresh.test.ts
- WEATHER_STUB=1 in /tmp/dilim-stub.env; shared serve restarted; HTTP 200 {"refreshed":81,"failed":[]}; one-line message sent
- _shared/context.ts: `weather` {temp_c, condition}|null; context.test.ts; fixture option `weather` + STORY_WEATHER
- checks green (see report)

## Follow-up D74 (done)
- T138's path changed: the province file is now supabase/functions/_shared/cities_tr.json (supabase/seed/cities_tr.json removed). Why: a deployed function can only be relied on to bundle files under supabase/functions/, and Metro already watches _shared (one copy for functions and app)
- a weather row older than rules.ts `PARAMS.weatherMaxAgeHours` (6) counts as no weather: contextFrom gives null (ContextRows.weather carries fetched_at); fixture writes fetched_at = story day 19:00+03:00
- message with path and constant sent to main

## Decisions
- all 81 cities refreshed (not only those in use): theme screen shows today's weather for a just-picked city; 648 calls/day; no profile query
- temp_c, high_c smallint (rounded by refresh); high = max(daily max, temp now)
- no low_c (data-model has none)
- condition from Open-Meteo `current.weather_code`; high from daily temperature_2m_max; commercial host customer-api.open-meteo.com + apikey (WEATHER_API_KEY); no free-host fallback
- readers apply no age limit on rows
- context.weather optional in type (evals/run.ts literal); contextFrom always sets it
- get_day, templates unchanged (agent.md silent); no server code computes a water goal (stats.ts uses PARAMS.waterGoalMl)
- cities_tr.json not loaded into the DB; seed path unchanged
- stub: boards' İstanbul weather per season, other provinces shifted −3..+3 by list index

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/cities.test.ts supabase/tests/functions/weather-refresh.test.ts
- (cd supabase/functions && deno test -A _shared/context.test.ts)
- curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"
- fixture: deno run -A supabase/tests/fixtures/reference.ts --email=x@example.com --weather
