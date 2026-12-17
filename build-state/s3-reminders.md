# s3-reminders (T066, T067, T068, expo-notifications)

## Done
- step 1: expo-notifications ~58.1.12, plugin in app.config.ts, prebuild --clean, run:ios on "iPhone 17e", installed+launched on "iPhone 17e B"; both --session answer; no DEVELOPMENT_TEAM, codesign adhoc, TeamIdentifier not set

- T066 written: src/lib/reminderPlan.ts (+test, 7 pass), src/lib/notifications.ts; wired in _layout.tsx (useReminders, 4 routes), scanFlow.ts (mealLogged), meals.ts (mealDeleted)
- T067/T068 written: app/profile/reminders.tsx, app/setup/{notifications,meal-times,obstacles}.tsx; i18n reminders.json, setup.json (tr/en/de); BrandMark onAccent prop
- tsc + lint pass (first run)

- compared 58, 15, 13, 11, 77, 73 (scratchpad verify/us3-reminders/side-*.png): match except status bar (D25); 73 is the system's own dialog in the device language (English)
- refusal path walked: 15 -> allow -> system dialog -> Don't Allow -> Today; status denied, 0 scheduled
- simulator language is English: switch the app with app-eval `mod("src/lib/i18n.ts").changeLanguage("tr")`
- db was reset once: test user recreated (fixture has obstacles ['portions'])

- reinstalled app on "iPhone 17e" (permission reset); allow path walked: 15 -> Allow -> 13; picker set snack 23:00, dinner 23:50; Kaydet -> Today; profiles.meal_times saved (D40 grant works)
- schedule listed: 30 after grant (defaults), 32 after new times; evening switched off on 58 -> 31, evening gone, profiles.reminders.evening=false
- expo-doctor 20/20; deno test -A mobile/src/ 40 passed
- list script: scratchpad/list.sh (identifier | when | body)

- 23:30 missed-snack notification arrived (verify/us3-reminders/fire-2330-1.png), in English: Metro reloads (other builder's edits) reset the app to the phone language, and reschedule-at-start rewrote the texts in English
- list.sh 'once' times are now+interval-at-scheduling: approximate by the minutes since the last reschedule

- 23:35 pre-dinner notification arrived (fire-2335.png; delivered-2330-2335.png shows both in Notification Center)
- tap: a test notification (data kind pre_meal) banner tapped -> camera opened (after-tap.png); Notification Center taps could not be driven by Maestro
- log dinner via app-eval scanFlow.logMeal (functions server down, so no camera walk): 30 -> 29, exactly missed_meal:dinner:2026-12-17 gone; deleteMeal -> back to 30, it returns
- restored: evening on (via board 58 tap), meal_times defaults; camera permission allowed again after reinstall
- _layout.tsx: added <Stack.Screen name="dietitian-notes" /> for the other screen builder (architect's request)

- final checks: tsc 0 errors, expo lint clean, expo-doctor 20/20, deno test -A mobile/src/ 40 passed (reminderPlan 7)

## Now
- done; report handed back

## Left
- T066 notifications.ts + reminderPlan.ts (+test)
- T067 profile/reminders.tsx (board 58)
- T068 setup/notifications (15, 73), setup/meal-times (13, 77), setup/obstacles (11)
- compare boards 11, 13, 15, 58, 73, 77; prove reminders on the simulator
- checks: tsc, lint, expo-doctor, deno test -A mobile/src/

## Decisions
- D40 (architect): meal_times becomes user-updatable (db builder adds grant); board 13 saves with a plain update; no phone-only fallback
- expo-notifications ~58.1.12 installed; plugin 'expo-notifications' with defaults (aps-environment development; Expo CLI only forces signing for applesignin/associated-domains)

## Commands
- test user: deniz-a@example.com (simulator "iPhone 17e")
