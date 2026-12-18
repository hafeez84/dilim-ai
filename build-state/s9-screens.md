# s9-screens (T140, T141, T142) — story 9 screens

## State: report accepted; two last fixes asked
- fix 1 DONE: `list` passed in profile/personal.tsx and (onboarding)/birth-date.tsx; both year lists scroll back up, close by X and backdrop (verify/us9/birthdate-*.png)
- fix 2 DONE: autumn sentence only when this week's menu has a kabak/pırasa dish on a day >= today: KABAK_PIRASA_DISHES (9 slugs, test checks them against foods_tr.csv recipes), foodIdsFrom, firstSentence(..., seasonDish); useSeasonDish in weather.ts; walked with a temporary menu row (removed): no menu -> plain, leek on Wed -> sentence on Mon and on Wed, Thu -> plain (verify/us9/autumn-sentence*.png)
- checks: 104 passed; tsc clean; lint 0; doctor 20/20

## Done
- expo-location 58.0.24 pinned; app.config.ts plugin (when-in-use only, reduced accuracy, no always/motion/full-accuracy keys); locales/*.json NSLocationWhenInUseUsageDescription (tr board 76, en, de)
- prebuild --clean + run:ios on 17e + simctl install/launch on 17e B; no DEVELOPMENT_TEAM, adhoc signature, TeamIdentifier not set; 'rebuild done' sent
- lockfile redone under Node 24 only (an npm run under Node 20 had dropped "libc" fields; restored)
- metro.config.js: seed line added then removed again (D74: cities_tr.json in supabase/functions/_shared/) — net no change
- written: tokens seasonLine; Icon cloud/cloudRain; theme/seasons/{Art,Spring,Summer,Autumn,Winter,index}; lib/weatherView.ts + test (4 tests); lib/weather.ts; Today; i18n theme.json x3; app/profile/theme.tsx; _layout route; profile index + preferences Tema rows open the screen; Sheet `list` prop (no drag-to-close, so long lists scroll down)
- side-by-side: 21, 28, 29, 30, 31, 76, 123 (verify/us9/side-*.png) — layers match; spring/summer/autumn differ only in day data (no meals on those dev dates)
- walk: İzmir location -> allow -> city İzmir (DB holds only the name); fresh refusal -> list -> Ankara; blocked -> Settings app; fixed summer -> Today summer at once, profile + preferences rows "Yaz"; auto back; motion off -> identical screenshots, on -> differ; system reduce motion (defaults write) -> identical
- checks: deno test -A mobile/src/ 102 passed; tsc clean; expo lint exit 0; expo-doctor 20/20

## Test user left as: deniz-a@example.com, city İstanbul, theme auto, weather_motion true, language tr; weather_cache refreshed by the stub; location permission reset

## Decisions (also in the report)
- weather: select temp_c, high_c, condition, fetched_at; older than PARAMS.weatherMaxAgeHours by the phone's REAL clock = no weather
- provinces: '../../../supabase/functions/_shared/cities_tr.json'; nearest = equirectangular squared distance
- layer per season; weather changes date line + first sentence only; summer still
- date line: weather -> season colour + condition icon; none or a hand-picked season -> plain muted date
- first sentence from real date + weather: heat (high_c >= 30) > rain (dinner only) > autumn; else default
- look store (useSyncExternalStore) shared by Today and the theme screen
- city list: Sheet + compact OptionRows, Turkish order; blocked permission opens Settings

## Commands
- test user: deno run -A supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --history --weather ; python3 scripts/shot.py --signin deniz-a@example.com CODE
- SQL: scratchpad/sql.sh "..." (docker exec psql)
- stub row back: curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H 'Authorization: Bearer local-dev-cron-secret'
- season compare: scratchpad/season.sh spring 16 18 rain 2027-04-13T19:34 BugunIlkbahar (needs weather_motion=false)
- pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us9/
