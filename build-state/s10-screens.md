# s10-screens: Ramadan mode in the app (T145, T146)

Simulator "iPhone 17e", user deniz-a@example.com. Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us10/

## Done
- read docs + code (profile, day, scanFlow, menuWeek, reminderPlan, notifications, foods, logging, theme)
- message to main: asked for food/[id].tsx (crash: mealBudget iftar w/o ramadan), setup/meal-times.tsx checkbox, scan/meal slot labels; asked sahur/evening-snack time rule

## Now
- ramadan.ts pure part (ramadanView.ts? no: ramadanPlan in ramadan.ts must be importless for deno) + tests

## Left
- profile/ramadan.tsx (board 61), _layout route, profile row
- day.ts Ramadan next meal; Today names; menu tab names; logging.ts chooseSlot
- reminderPlan.ts Ramadan (test first), notifications.ts
- i18n ramadan.json tr/en/de; en "Suhoor" -> "Sahur"
- compare board 61, walk on Ramadan dev clock

## Decisions (provisional until server builder's names)
- calendar day in Ramadan: sahur (imsak-60), iftar, evening snack (iftar+120)
- no times: no time pill, slots open until logged, no iftar/sahur reminders
- water reminders: all silent in Ramadan mode; weigh-in, evening stay
- slot names: evening_snack = "Ara öğün" in Ramadan (board 61)

## Commands
- cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint
- deno test -A mobile/src/
