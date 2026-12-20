# f51 notes
- started; lib @react-native-google-signin/google-signin 17.0.0 (peer expo>=52, rn *)
- code written (auth.ts, config.ts, app.config.ts, config.toml); lock via node 24; next: check.sh, ios/android runs
- check.sh --db: all checks passed (48 passed, 395 steps); local auth google:true. next: ios build on iPhone 17e
- ios build failed: __DEV__ undefined in Xcode's app.config script (Node); fixed in config.ts with typeof guard (note for report)
- ios build ok; starting Metro 8081, then shots in /tmp/f51-*.png
- ios app runs via: xcrun simctl openurl 'iPhone 17e' 'dilimai://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081' (after terminate+launch)
- tap Google on iOS => unknown: 'app missing URL scheme' (ios/ not re-prebuilt; need expo prebuild). F51DEBUG console.log in auth.ts is TEMPORARY, remove
- ios: after prebuild+rebuild, tap Google shows iOS 'DilimAI wants to use accounts.google.com' prompt; next Continue -> sheet -> cancel
- ios cancelled case verified (no error text); debug log removed; shots /tmp/f51-ios-*.png; next sign-up shot, android
- ios sign-up screenshot ok. next android

## Report (f51)
Library: @react-native-google-signin/google-signin 17.0.0 (latest; peer expo>=52, react-native *; "original" GoogleSignin API). Lock updated with Node 24 (older npm drops libc fields).
Files: mobile/package.json, package-lock.json (dep); app.config.ts (plugin with iosUrlScheme from config.google.iosClientId, only while google flag on); src/lib/config.ts (google:true, config.google.{webClientId,iosClientId} citing D116; `typeof __DEV__ !== 'undefined'` guard: Xcode's "Generate app.config" script runs app.config.ts in plain Node and failed with "__DEV__ is not defined" since D115); src/lib/auth.ts (signInWithGoogle, signOut also signs out of Google); supabase/config.toml [auth.external.google] (on, 3 IDs web first, secret env, skip_nonce_check true).
Tests: none added. No test of auth.ts is possible under deno (imports react-native and the Supabase client); error mapping is 2 lines.
check.sh --db: "ok | 48 passed (395 steps) | 0 failed" then "all checks passed" (run before the debug line was added and removed; tsc and expo lint re-run clean after).
Verified:
- Local auth: curl /auth/v1/settings shows "google":true; stack started with no SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET set.
- iPhone 17e: sign-in (/sign-in) shows "Sign in with Google"; sign-up (/sign-up, board 19) shows "Continue with Google" (disabled until consents). Tap -> iOS prompt "DilimAI wants to use accounts.google.com" -> Google sheet "Sign in, to continue to Dilim AI" -> closed with X -> back on sign-in with no error text (cancelled). Before prebuild the tap gave "Something went wrong" (missing URL scheme); fixed by `expo prebuild --platform ios` (ios/ is git-ignored).
- Dilim_AI_Pixel: image has Google Play services (com.google.android.gms, com.android.vending). Tap -> Google's "Sign in with ease" add-account flow (no account on image); Back -> app, no error text.
Screenshots: /tmp/f51-ios-signin.png, /tmp/f51-ios-signup.png, /tmp/f51-ios-google-sheet.png (native prompt), /tmp/f51-ios-google-sheet2.png (Google sheet), /tmp/f51-ios-cancelled.png, /tmp/f51-and-signin.png, /tmp/f51-and-google.png, /tmp/f51-and-cancelled.png
Rebuild: cd mobile; nvm use 24; npx expo prebuild --platform ios (and android) ; npx expo run:ios --device "iPhone 17e" --no-bundler ; npx expo run:android --device emulator-5554 --no-bundler ; npx expo start --port 8081 ; open app with xcrun simctl openurl "iPhone 17e" "dilimai://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" (after launch). Android: adb reverse tcp:54321 and tcp:8081.
Not verified: a real sign-in (Google account, ID token accepted by Supabase, givenName, signOut picking another account); the hosted project; the Android client (debug keystore SHA-1) end to end; Apple unchanged.
Left running (my stop command was denied by the permission system): Metro on 8081, local supabase stack, emulator Dilim_AI_Pixel. Stop: kill the expo start process, `supabase stop`, `adb emu kill`.
Outside my files: nothing needed. Note: ios/ and android/ must be re-prebuilt after any change of the google flag or client ID.
