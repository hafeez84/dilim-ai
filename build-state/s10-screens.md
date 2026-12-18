# s10-screens: Ramadan mode in the app (T145, T146)

Simulator "iPhone 17e", user deniz-a@example.com. Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us10/

## Done
- main granted: food/[id].tsx (Ramadan chips + budget), setup/meal-times.tsx checkbox, slot labels in scan/index, scan/analysing, meal/[id]
- D78 + amendments (build-state/s10-shapes.md): server functions in rules.ts used (openRamadanSlots, chooseRamadanSlot, ramadanMealTimes, RAMADAN_DAY); my presets deleted
- reminderPlan.ts Ramadan (tests first, 12 pass): once per day pre/missed for sahur/iftar/evening snack; no times -> none; water iftar+2h..23:00 daily; weigh-in/evening stay
- notifications.ts: ramadan days from fastTimes(city, today, 7); texts ramadan:notification.*
- ramadan.ts: fastTimes, saveRamadanMode (plan-update), slotName/rememberRamadan
- day.ts/Today: Ramadan next (time only with real times), names; menuWeek order sahur,iftar,evening; adviceSlots + iftar/sahur; menu tab names
- logging.ts: chooseRamadanSlot for manual; day detail eveningLeft = iftar open
- profile/ramadan.tsx board 61; route in _layout; profile row wired; board 13 checkbox wired
- i18n ramadan.json tr/en/de; food.json detail.slots iftar/sahur; en Suhoor -> Sahur
- tsc, lint clean; deno test mobile/src 109 pass

- board 61 compared (61-side.png): select padding/arrow fixed; diff = status bar (D25), extra times/noTimes line, Kaydet 10pt higher (home inset)
- walk so far: switch on (w03-w05: row Açık, plan 2050 unchanged), Today iftar 18:16 900 (w06), photo -> iftar, budget 900, logged slot iftar (w07-w09), menu tab Ramadan week built by server (w10)
- D80: board 124 RamazanDoktor drawn (row 10, US10), board 61 switch links to it, build.py 0 problems, PNG rendered; asksDoctorFirst pure+test; popup in ramadan.tsx and meal-times.tsx

- reminders listed (reminders-on.txt with test rows 18-23 Dec, deleted after; reminders-off.txt); no times -> only weigh_in+evening
- switch off walked (w12-w14): mode false, plan 2050, menu rebuilt normal, changes_used 0; story day vs board 21 (w15-side)
- D80 walked: diabetes via plan-update; popup vs board 124 (124-side); cancel keeps off; yes+Kaydet on; board 13: off never asks, on asks, cancel writes nothing, Kaydet off saved; conditions restored []

- no-times states: Today iftar without pill (w25), board 61 without city: placeholder, no extra line (w26)
- checks: tsc 0, lint 0, deno test mobile/src 110 passed, design/build.py 0 problems
- test user deniz-a restored: mode off, city İstanbul, conditions [], water reminder off

## Now
- done; report handed back

## Open (outside my files)
- app/menu/[mealId].tsx label line: "Gece" for the Ramadan evening snack (needs slotName)
- add.tsx/search.tsx/product.tsx use today.next.slot: differs from chooseRamadanSlot only for a 2nd entry before imsak+30 with sahur logged
- format.ts has no time function; times shown raw HH:MM like Today's pill

## Left
- ask main for menu/[mealId].tsx label line (Gece in Ramadan)
- walk with fixture { ramadan: true } (Istanbul 15-21 Feb 2027) and with no times

## Decisions
- D78 (architect). Water: iftar+2h every 2h until 23:00 (RAMADAN_WATER_UNTIL)
- board 61 extra line: times or 'noTimes' (only when a city is chosen); select placeholder 'Şehrini seç'
- times shown raw HH:MM (format.ts has no time function; same as Today pill)

## Commands
- cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint
- deno test -A mobile/src/
