# Story 9: what the database gives the app

Written by the architect from the server builder's "migration final" message (18 December
2026). `0009_reference.sql` is applied with `supabase migration up` (no reset).

- `weather_cache`: `city` (a `province` value, primary key), `fetched_at`, `temp_c` (the
  temperature now, whole °C), `high_c` (the day's high, whole °C), `condition` (`clear` |
  `cloudy` | `rain` | `snow`). Any signed-in user may read; only `weather-refresh` writes.
- `ramadan_times`: `city`, `day`, `imsak`, `iftar`, unique (`city`, `day`). Empty until story 10.
- The cron job `weather` runs every three hours and refreshes all 81 provinces, so a city picked
  a moment ago already has its row. A failed fetch leaves the previous row; readers apply no age
  limit.

How the app reads its city's weather: `supabase.from('weather_cache').select('temp_c, high_c,
condition').eq('city', profile.city).maybeSingle()`. No row or no city means no weather:
`themeFor(date, null, preference)`, no weather line, `waterGoal(null)`. The date line shows
`temp_c` ("2° karlı"), `themeFor` takes `condition`, the water goal is `waterGoal(high_c)`.

The provinces: `supabase/seed/cities_tr.json`, a JSON array of 81 `{ "name", "lat", "lon" }` in
plate-code order; `name` is exactly a value of the `province` type and is what goes into
`profiles.city`. The file is not loaded into the database. For Metro, `mobile/metro.config.js`
must add `../supabase/seed` to `watchFolders` before `import cities from
'../../../supabase/seed/cities_tr.json'` resolves.
