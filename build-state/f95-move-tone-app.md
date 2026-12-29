# f95 move reminder + notification tones (D146, D147)
## Status
- DONE code: notificationText.ts(+test), movePlan.ts(+test), i18n reminders.json x3, migration 0023, health steps(), notifications.ts (tone, move, AppState), reminders.tsx (board 58), notification-examples.tsx (155), MoveReminderSheet.tsx (156/157), setup/health-sync.tsx (move=1, offer once)
- tsc: only error = typed route /profile/notification-examples (regenerates on expo start) + f93's onboardingStore
- NOW: db test + run on emulator/simulator, screenshots
## Left
- supabase stack (was down at start), db reset not mine to do if f93 up; screenshots build-state/f95-shots/
- gate
## Plan / decisions
- tone column: profiles.notification_tone text 'personal'|'neutral' default 'personal' (0023); `tone` already = dietitian tone
- move switch: profiles.reminders.move (optional key in the jsonb check, default false)
- text choice: mobile/src/lib/notificationText.ts (pure); tr tones in tr/reminders.json `tones.female|male.*`
- move rule: mobile/src/lib/movePlan.ts (pure); MOVE_STEP_THRESHOLD 250 steps / 120 min
- no background task: move reminders scheduled for today only as local notifications, re-planned at every app start + foreground with the last 2 h of steps
- server: only reminder push is the nudge (push-jobs); copy deck has no tone lines for it -> unchanged, reported
- sheet 156 in profile's setup/health-sync.tsx (not onboarding: f93); 157 from board 58 -> /setup/health-sync?move=1
## Commands
- deno test -A mobile/src/lib/notificationText.test.ts mobile/src/lib/movePlan.test.ts
- I started supabase stack at 18:55 (stop at end)
- I started emulator Dilim_AI_Pixel + Metro 8083 (stop at end: adb -s emulator-5554 emu kill; kill metro pid)
## Emulator (Dilim_AI_Pixel) progress
- app reads Metro 8083 via shared pref debug_http_host (run-as ... shared_prefs/com.dilimai.app_preferences.xml); eval helper = scratchpad/eval.mjs (app-eval with 8083)
- user f95-deniz@example.com (reference fixture, male); meal_times dinner set 22:30 for the test
- shots: 58-reminders.png, 157-needs-data.png, 154-move-male-android.png (move fired 19:23, HC steps 0 in last 2 h)
- 157 -> Saglik verisini bagla -> HC permission -> reminders.move=true saved (verified in db)
- machine load avg ~50-170: emulator ANR dialogs, adb screencap slow
- shots: 155-premeal-female-android.png (female pre-meal + male move, both arrived). Android alarms are inexact (window up to ~1 h)
- DONE: gate --db 'all checks passed' (163/48/232/54 passed); metro 8083, emulator, supabase stopped; app prefs debug_http_host cleared
## Status: finished, waiting for architect review
