You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f62-android-walk.md` from the first minute.

## Your work package: Android. One defect, then a walk of every story on the emulator

The Android emulator `Dilim_AI_Pixel` is yours alone. The iOS simulators belong to builder f63.

1. **Defect (found by f61, `build-state/f61-merge-android-health.md`)**: on Android 14 and later, the "privacy policy" link in Health Connect's permission sheet starts the app through the `ViewPermissionUsageActivity` alias, and the app just opens where it was. It must show the privacy notice (`/profile/privacy-notice`; check the route's real name in `mobile/app/profile/`). Look up the current documentation first (react-native-health-connect's Expo plugin, Expo Router's handling of native intents, Context7 or the web) and take the smallest way that works; signed out, the notice must still be readable or the app must land on the welcome screen without a blank screen: say which. Prove it on the emulator.
2. **The walk.** Android has only been walked for the main screens, sign-in, a manual entry, the keyboard, the camera, the health screen and the widget (D97, D98, D102, f43, f57, f61). Walk the rest with real taps (Maestro, `e2e/` has flows and a guide; `scripts/shot.py` with `DILIM_SIM`), story by story from `specs/001-ai-dietitian-app/quickstart.md`: sign-up to a saved plan; plate photo to a logged meal (the model is stubbed); reminders, chat, notes; the weekly menu and a change; weigh-in, review, progress; barcode, search, saved foods, voice typing mode, water, exercise, day detail; trial, paywall, subscription with the development purchases; profile, settings, language, export, account deletion; the themes; Ramadan mode; groups with two users; invite link. For each screen you pass: does it match its board (look at `design/png/`), does anything overflow, is anything unreachable under the system bars or the keyboard, does the back gesture go where the board's back button goes.
3. A defect that is small and certain: failing test first where TypeScript can test it, fix it, show it again. Anything larger: write it down with a screenshot and go on. The list of defects is the product of this package as much as the fixes.

### Machine
- Running and **not yours to stop**: the local Supabase stack, the functions with the stubs (`AI_STUB`, `DEV_PURCHASES`, `WEATHER_STUB`; started by the architect), Metro on port 8081 (shared with f63: never restart it, never `CI=1`). Never `supabase stop` or `db reset`. Never the owner's demo (folder `~/apps/dilim-ai-demo`, port 8082, simulators "Dilim AI demo" and "iPhone 17").
- Android build: `ANDROID_HOME=~/Library/Android/sdk`, `GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json` (read nothing else in `~/.dilim-ai/`), `adb reverse` for 8081 and 54321; keep `mobile/android/app/debug.keystore` (no `--clean` prebuild without saving it). Use `npx expo run:android --no-bundler`.
- Test users of your own by the fixture (STATE.md, "Test users"): addresses starting `f62`.
- f63 edits no file you would; if you must change a shared screen file, make the edit small and say so in your notes at once.

### Files you own
What step 1 needs (a plugin under `mobile/plugins/`, `mobile/app.config.ts`, a native-intent file of the router), files of `mobile/` that a proven Android defect needs (each listed in the report), new flows in `e2e/`, your notes, screenshots in `build-state/f62-shots/`.

### Checks
`bash scripts/check.sh` without `--db` ends with "all checks passed".

### Report
The fix of step 1 with its proof; then a table story by story: walked or not, defects found (screenshot), fixed or left; the gate's summary lines; a plain list of what was not walked and why.
