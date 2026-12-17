# s3-reminders (T066, T067, T068, expo-notifications)

## Done
- step 1: expo-notifications ~58.1.12, plugin in app.config.ts, prebuild --clean, run:ios on "iPhone 17e", installed+launched on "iPhone 17e B"; both --session answer; no DEVELOPMENT_TEAM, codesign adhoc, TeamIdentifier not set

## Now
- T066 reminderPlan.ts + test, notifications.ts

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
