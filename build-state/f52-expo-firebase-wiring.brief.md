You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f52-expo-firebase-wiring.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: connect the app to the Expo project and Firebase, and prove a real push on Android (decision D117)

Read D116 and D117 in `specs/001-ai-dietitian-app/decisions.md` and the "owner's service accounts" section of `build-state/STATE.md`. Follow Expo's current documentation (push notifications setup, FCM V1, `googleServicesFile`, `extra.eas.projectId`), not memory.

1. `mobile/app.config.ts` (values in `mobile/src/lib/config.ts` with a comment naming D117, as the Google IDs are): the Expo `owner` `h.qasemy` and `extra.eas.projectId` `ce2a1838-f582-4341-bf8c-87e15db9159f`, so `getExpoPushTokenAsync` finds the project.
2. Android's Firebase file stays **out of the repository**: `android.googleServicesFile` is set only when the environment variable `GOOGLE_SERVICES_JSON` names a file (the owner's copy is `~/.dilim-ai/google-services.json`); without it the config is as today and every existing build still works. Document the variable in `mobile/.env.example`, together with `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `_ANDROID_KEY` (a build against the hosted backend uses RevenueCat's Test Store key, keychain "Dilim AI RevenueCat test store key"; a local build leaves them empty and keeps the development purchases of D66). Do not create a hosted `.env`; do not change `purchases.ts`.
3. **Prove a real push on Android**: with `GOOGLE_SERVICES_JSON` set, prebuild and build the development app for the emulator `Dilim_AI_Pixel` (it has Google Play services; never the AVD `sahada_pixel7`), let the app register for notifications the way it does (read `mobile/src/lib/notifications.ts`; allow the permission), read the Expo push token it gets (from the database row it stores, the log, or a temporary log line you remove again), and send one notification to it through Expo's push API with the robot token (`security find-generic-password -s "Dilim AI EXPO_ACCESS_TOKEN" -a dilim-ai -w`; never print the token). Screenshot the notification on the emulator, and read the push receipt.
4. On "iPhone 17e" only check that the development app still starts (iOS push needs Apple's account, not yet).

### Files you own
`mobile/app.config.ts`, `mobile/src/lib/config.ts`, `mobile/.env.example`, your notes. A temporary log line elsewhere must be gone before you finish. Touch nothing else.

### Running things
Start the build's stack (`supabase start` in the root) and Metro (`npx expo start --port 8081` in `mobile/`), and stop both, the emulator and the "iPhone 17e" simulator at the end. Never touch the owner's demo: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". `HARNESS.md` ("Looking at the app") and `build-state/f51-google-sign-in.md` (rebuild commands, `adb reverse`) have the tools.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- `npx expo config --type public` shows the owner and the project id; with `GOOGLE_SERVICES_JSON` set it shows `android.googleServicesFile`, without it it does not.
- The push of point 3 arrives on the emulator (screenshot) and its receipt says `ok`.

### Report
Finish your notes with: the files you changed and why, the summary lines of `bash scripts/check.sh --db`, each check with how it was verified, screenshots' paths, the exact commands for an Android build with the Firebase file, and what was not verified.
