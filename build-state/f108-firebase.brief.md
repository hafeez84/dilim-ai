You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f108-firebase.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: crash reports and analytics through Firebase (D157)

Read D157, D116, D117 in `specs/001-ai-dietitian-app/decisions.md`, `build-state/f52-expo-firebase-wiring.md` (how Android's `google-services.json` is wired through `GOOGLE_SERVICES_JSON`), and React Native Firebase's current Expo documentation (rnfirebase.io: app, crashlytics, analytics, the Expo config plugins, `expo-build-properties` `useFrameworks: "static"`, and the settings that turn off the advertising id). Follow the documentation, not memory.

1. **The iOS config file.** The owner's Firebase project already has the Android app (`~/.dilim-ai/google-services.json`; read its project id there). Add the iOS app `com.dilimai.app` to the same project and download `GoogleService-Info.plist` to `~/.dilim-ai/` (mode 600). Use the Firebase CLI (`npx firebase-tools`) if it can sign in without a password: `login` opens a browser. Otherwise use the Firefox profile `~/.dilim-ai/firefox-profile`, already signed in to the owner's Google account. **Never delete that profile; enter no passwords or two-step codes**: if a sign-in is asked, stop and write down what the owner must do. Never put either file in the repository.
2. **Wiring.**
   - Add `@react-native-firebase/app`, `/crashlytics` and `/analytics` with `npx expo install`.
   - Configure their config plugins in `mobile/app.config.ts`. `ios.googleServicesFile` comes from `GOOGLE_SERVICE_INFO_PLIST`, as Android's file comes from `GOOGLE_SERVICES_JSON`. Without the variables the plugins and native Firebase stay out, and every existing build, test and the owner's demo work as today. Document the variables in `mobile/.env.example`.
   - If static frameworks break another native module (widgets, health, RevenueCat, camera), say which and find the documented fix. If there is none, stop and report.
3. **Turn off the advertising id and ad personalisation**:
   - `google_analytics_adid_collection_enabled` false;
   - default personalisation off;
   - no IDFA, so no tracking prompt;
   - Analytics collection off by default (the `firebase.json` settings or the plugin's).
4. **A small module `mobile/src/lib/telemetry.ts`.** It is the only place the app talks to Firebase:
   - `logScreen(route)` from the router;
   - `logEvent(name, params)` with a fixed allow-list of event names and of parameter keys. A test proves that health fields are refused (weight, kcal, food names, conditions, text).
   - `recordError(error, context)` for caught errors. The existing error paths call it: the root error boundary, the offline and retry screens, and a failed function call.
   - Crashlytics is on by default.
   - Analytics follows a switch "Kullanım istatistikleri" on the privacy screen, off by default (D157 (3)). Add its keys in tr, en and de **only as new keys** (`telemetry.*`). f106 is editing the legal keys of the same files: change none of theirs. The switch is stored in the profile only if that needs no migration; otherwise on the phone.
   - With no Firebase configured, every function does nothing.
   - The analytics id is never the Supabase user id or the e-mail.
5. **A board**: the privacy screen with the new switch. Add it as a new board or as a change to the existing one, following `design/` rules, and run `python3 design/build.py` (0 problems).
6. **Prove it.**
   - Build the dev app with both variables set, on "iPhone 17e" and on the emulator `Dilim_AI_Pixel` (never `sahada_pixel7`).
   - Force a test crash from a hidden development-only control (`__DEV__` only) and see it arrive in the Crashlytics console. A crash shows after the next start; use the Firefox profile to look.
   - Switch analytics on and see a screen event in DebugView.
   - Screenshots.
   - Then build once **without** the variables and show the app still starts.

### Files you own
- `mobile/app.config.ts`, `mobile/package.json` and its lockfile, `mobile/.env.example`, `mobile/firebase.json` (new), `mobile/src/lib/telemetry.ts` and its test;
- the call sites in `mobile/app/_layout.tsx` and the error paths;
- the privacy screen's switch, with new `telemetry.*` keys only;
- the board for the switch and `design/boards.json`;
- your notes and `build-state/f108-shots/`.

**f106 (legal texts) and f107 (rules, food data) run at the same time:**
- Do not touch `contracts/`, `rules.ts`, `data/foods/`, `evals/` or `legal/`.
- Do not touch the existing legal or consent keys.
- Do not reset their database: f107 owns the build's Supabase stack. Use it as it runs. Do not run `scripts/check.sh --db`; run `bash scripts/check.sh` without `--db` only if f107 is not running its gate at that moment.

### Running things
- Run your own Metro on 8081, the simulator "iPhone 17e" and the emulator `Dilim_AI_Pixel`. Stop them at the end, by PID.
- The Mac has been under heavy load from macOS `searchpartyd`. If an emulator build times out, retry once with a longer wait, then report.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.
- Send no personal data to Firebase: test with the synthetic users only.

### Checks
- In `mobile/`: `npx tsc --noEmit`, `npx expo lint`, and `deno test` on `mobile/src` pass, including your test.
- `npx expo config --type public` shows the Firebase plugins only when the variables are set.
- A crash appears in Crashlytics, with a screenshot of the console.
- A screen event appears in DebugView when analytics is on, and none when it is off.
- The build without the variables still starts.

### Report
Finish your notes with:
- the files changed;
- the exact build commands with the variables;
- what each check showed, with screenshot paths;
- what the store privacy answers must now declare (for the architect and f106);
- what was not verified.

**Do not commit.**
