You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f51-google-sign-in.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: Google sign-in in the app (decisions D26, D115, D116)

Read D26, D28, D115 and D116 in `specs/001-ai-dietitian-app/decisions.md`. Google's accounts now exist (D116 has the three client IDs; they are not secret). `signInWithGoogle` in `mobile/src/lib/auth.ts` is a stub and `config.authProviders.google` is off. Make the Google button work on iOS and Android, the way Supabase's current guide for Expo / React Native does it ("Login with Google", native sign-in with `signInWithIdToken`). Read that guide and the library's current documentation first; follow them, not memory.

1. Add `@react-native-google-signin/google-signin` (its free "original" `GoogleSignin` API; check the version that supports Expo SDK 58 / React Native 0.88 and say which). Add its config plugin in `mobile/app.config.ts` with the iOS URL scheme of the iOS client (`com.googleusercontent.apps.<the part before .apps.googleusercontent.com>`), only while `config.authProviders.google` is on, as the Apple plugin is handled.
2. `mobile/src/lib/config.ts`: `google: true`, and the web and iOS client IDs (named so a reader knows which is which; a comment naming D116). The Android client needs no ID in code (Google matches it by package and signing key; the web client ID gives the ID token).
3. `signInWithGoogle` in `auth.ts`: configure once with the web and iOS client IDs, check Play services on Android, sign in, pass the ID token to `supabase.auth.signInWithIdToken({ provider: 'google', token })`, answer `cancelled` when the user closes the sheet and the existing codes otherwise, never throw, and pass the given name on as Apple's path does. `signOut` also signs out of Google (ignore its failure), so the next sign-in can choose another account.
4. `supabase/config.toml` `[auth.external.google]`: on, `client_id` the three IDs comma-separated with the web one first (they are not secret, write them in), the secret left as the environment variable, and the nonce check skipped as Supabase's guide says for native iOS. The local stack must still start without that variable set.
5. A unit test for what can be tested without Google (the error mapping, the cancelled case) with the library mocked, if the codebase has tests for `auth.ts` or similar modules; follow their pattern.

### Files you own
`mobile/package.json`, `mobile/package-lock.json`, `mobile/app.config.ts`, `mobile/src/lib/config.ts`, `mobile/src/lib/auth.ts` and a test next to it, `supabase/config.toml` (only `[auth.external.google]`), your notes. Touch nothing else; if something else must change, say so in your notes instead.

### Running things
Start the build's stack with `supabase start` in the root and Metro with `npx expo start --port 8081` in `mobile/`; stop both at the end. The native module needs a new development build: `npx expo run:ios --device "iPhone 17e"` (and for Android the emulator `Dilim_AI_Pixel`, `adb reverse tcp:54321 tcp:54321` and `tcp:8081` after it boots; never the AVD `sahada_pixel7`). **Never touch the owner's demo**: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". Read `HARNESS.md` ("Looking at the app") for the tools.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- On "iPhone 17e": the sign-in screen (board 70) and the sign-up screen (board 19, reached through the questions) show "Google ile …"; tapping it opens Google's sign-in sheet for the app "Dilim AI" (screenshot it). **Do not enter any password**: stop at Google's sheet, close it, and show that the app answers as `cancelled` (no error text, or the text the codebase shows for it). The owner completes a real sign-in afterwards.
- On `Dilim_AI_Pixel`: the same up to Google's account chooser or its "add an account" screen (screenshot); say whether the image has Google Play services.
- Read `supabase/config.toml` back with `supabase status` running: the local auth service has Google on (e.g. `curl -s http://127.0.0.1:54321/auth/v1/settings` shows `"google": true`).

### Report
Finish your notes with: the library and version, the files you changed and why, the tests added, the summary lines of `bash scripts/check.sh --db`, each check with how it was verified, screenshots' paths, the commands to rebuild the app, and what was not verified.
