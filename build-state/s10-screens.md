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

## Now
- walk: reminders list (needs ramadan_times rows for real dates 18-24 Dec: insert test rows with service role, delete after), switch off, reference day board 21, diabetes user popup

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
