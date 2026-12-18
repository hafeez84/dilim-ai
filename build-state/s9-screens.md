# s9-screens (T140, T141, T142) — story 9 screens

## Done
- expo-location 58.0.24 pinned; app.config.ts plugin (when-in-use only, reduced accuracy); locales/*.json NSLocationWhenInUseUsageDescription
- prebuild --clean + run:ios on 17e + simctl install/launch on 17e B; no DEVELOPMENT_TEAM, adhoc signature; 'rebuild done' sent
- read boards 21, 28-31, 76 and Today/profile/preferences code; read build-state/s9-shapes.md
- metro.config.js: ../supabase/seed in watchFolders (coordinator restarts Metro; told)

## Now
- writing code (order below)

## Left (in order)
1. tokens.ts season card borders; Icon cloud + cloudRain
2. src/theme/seasons/{Falling,Spring,Summer,Autumn,Winter}.tsx: part top|card|thumb
3. src/lib/weatherView.ts (pure) + weatherView.test.ts; src/lib/weather.ts (I/O)
4. Today index.tsx: layers, date line, first sentence
5. i18n theme.json x3; app/profile/theme.tsx; _layout route; profile index + preferences Tema rows
6. checks; side-by-side 21/28/29/30/31/76; walk (İzmir, refuse, fixed season, motion off, reduced motion)
7. research.md line for expo-location goes in report (not my file)

## Decisions
- weather: weather_cache select temp_c, high_c, condition eq city maybeSingle; no age limit (s9-shapes.md)
- provinces: import cities from '../../../supabase/seed/cities_tr.json' ({name,lat,lon}[81])
- layer per season (boards); weather changes only date line + first sentence
- date line: weather present -> season colour + condition icon + "· 2° karlı"; absent -> as before (muted, no icon)
- manual theme: themeFor gives weather null -> date line without weather (contract)
- first sentence: from real date + weather row regardless of theme: heat (high_c >= PARAMS.hotDayHighC, glasses from waterGoal/GLASS_ML) > rain (dinner only: "akşam") > autumn season sentence; else default body
- motion: winter/spring/autumn fall in loop (two stacked copies, translateY -h..0); summer still; off when weather_motion false or system reduce motion
- city picker: Sheet with compact OptionRows like birth-date; Turkish alphabetical order
- denied + cannot ask again -> "Konumumu kullan" opens Settings (as camera screen)
- dev presets: Today `?weather=33:clear[:high]`; theme screen `?preset=board`

## Commands
- simulator "iPhone 17e"; pictures under /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us9/
