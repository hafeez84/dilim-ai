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

## Now
- reinstall app on "iPhone 17e" to reset permission (xcrun simctl uninstall/install built DilimAI.app), then allow path + reminder proofs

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
