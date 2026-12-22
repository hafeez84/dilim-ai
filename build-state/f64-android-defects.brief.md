You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f64-android-defects.md` from the first minute.

## Your work package: the four findings of the Android walk (`build-state/f62-android-walk.md`; screenshots in `build-state/f62-shots/`)

For each: find the cause by reading, a failing test first where TypeScript can test it, the smallest fix, then show it on the Android emulator `Dilim_AI_Pixel` (yours alone; the iOS simulator belongs to builder f63).

- **D1. One photo, two meals.** At 01:47 on the phone the camera screen's header said breakfast with a budget of 460 kcal, the advice and the logged meal said snack with 180 kcal (`g5`, `g7`). Find where each side takes the meal slot and budget from (the app's `day.ts` and camera screen; the server's `meal-advice` and the slot rule in `rules.ts`; the stub). Every number comes from the rules module: if the app and the server use different rules or different clocks at night, that is the defect; if it is only the stub answering a fixed slot, say so and change nothing but, if cheap, the stub. Decide by the contract `specs/001-ai-dietitian-app/contracts/rules.md`.
- **D2. "App Store" on Android.** The subscription screen's cancel texts and the delete-account popup name the App Store on Android (`subscription.json`: `cancelNote`, `cancel.store`, `cancel.confirm`, in tr, en and de). On Android they name Google Play and the cancel button opens Google Play's subscriptions page (look up the current address in Google's documentation). One text per platform through the existing translation files; `keys.test.ts` and `texts.test.ts` must stay green.
- **D3. The month is cut off** on the birth-date question in English ("Janua.."; `a3`). Look at it in Turkish and German too, on Android and with the longest month name of each language; fix the layout, not the text.
- **D4. About 25 seconds of spinner** after the e-mail code before Today. Measure where the time goes (the app's log, the functions' log, the database) on the emulator and, with builder f63's agreement not needed, by reading only: is it the emulator's network (`adb reverse`), the stubbed `onboarding-complete`, or the app waiting on something it need not wait for. Fix only a cause in our code; otherwise report the measurement.

### Machine
- Running and **not yours to stop**: the local Supabase stack, the functions with the stubs (started by the architect), Metro on port 8081 (shared with f63: never restart it, never `CI=1`). Never `supabase stop` or `db reset`. Never the owner's demo (folder `~/apps/dilim-ai-demo`, port 8082, simulators "Dilim AI demo" and "iPhone 17").
- Android: start the emulator yourself; the app is installed (rebuild only if needed: `ANDROID_HOME=~/Library/Android/sdk`, `GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json`, `npx expo run:android --no-bundler`; keep `mobile/android/app/debug.keystore`); `adb reverse` for 8081 and 54321. f62's notes hold its helper commands and the test user `f62-a@example.com`.
- f63 is working in `mobile/targets/widget/` and on iOS: do not touch the widget files.

### Files you own
The files of `mobile/` and `supabase/functions/` that the four causes need (each listed in the report), their tests, the three languages' `subscription.json`, your notes, screenshots (few, small) in `build-state/f64-shots/`.

### Checks
`bash scripts/check.sh` without `--db` ends with "all checks passed"; if you changed anything under `supabase/`, say that the database gate still has to be run by the architect.

### Report
Per finding: the cause (file and line), the test, the fix, what you saw on the emulator; the gate's summary lines; what was not verified.
