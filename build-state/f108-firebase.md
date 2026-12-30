# f108 notes (Firebase crash + analytics, D157)
- started 2026-12-30. steps: 0 docs, 1 iOS plist, 2 deps+plugins, 3 adid off, 4 telemetry.ts+test+call sites, 5 board, 6 builds+proof
- now: step 0 reading docs
- docs read (rnfirebase.io): Expo SDK58 -> useFrameworks "dynamic" (docs: "static" makes pod install fail) — conflicts with brief "static"; following docs
- adid: firebase.json google_analytics_adid_collection_enabled false (android); iOS analytics plugin option withoutAdIdSupport true; analytics_default_allow_ad_personalization_signals false; analytics_auto_collection_enabled false
- crashlytics debug builds: need crashlytics_debug_enabled true; docs: forced crash from dev-client build usually does not reach Crashlytics -> use Release build
- step1 done: firebase-tools 16.0.1 already signed in (h.qasemy). iOS app created: 1:703398994592:ios:dcbbd30aefff61fa599fc5 "Dilim AI iOS"; plist at ~/.dilim-ai/GoogleService-Info.plist (600). IS_ANALYTICS_ENABLED false: GA not linked to project (D117) -> needed for DebugView, do in console later
- now: step 2 deps (rnfb 27.2.0)
- firebase.json written (D157 (2)(3)); crashlytics_debug_enabled true so dev builds report
- step2 done: deps pinned 27.2.0; app.config.ts: firebase iff GOOGLE_SERVICES_JSON && GOOGLE_SERVICE_INFO_PLIST -> ios.googleServicesFile, plugins app/crashlytics/analytics{withoutAdIdSupport}, useFrameworks dynamic. NEW file mobile/react-native.config.js (not in owned list, needed): unlinks RNFB native without vars (verified with expo-modules-autolinking react-native-config)
- decided: analytics switch on phone (AsyncStorage) — consent_kind is an enum, adding one needs a migration
- decided: pure allow-list in src/lib/telemetryEvents.ts (+ .test.ts, deno), telemetry.ts imports RNFB (codebase pattern: tests import pure modules only)
- now: step 4 code
- step4 done: telemetry.ts, telemetryEvents.ts(+test 5 pass), i18n NEW namespace files src/i18n/{tr,en,de}/telemetry.json (usage, usageDetail) so f106's profile.json untouched; call sites: _layout (startTelemetry, logScreen(useSegments), export ErrorBoundary->recordError 'root'), OfflineScreen (recordError 'offline'), api.ts callFunction (internal/unknown/ai_unavailable -> 'function', name w/o query), privacy.tsx third toggle + __DEV__ ?crash=1 -> testCrash()
- checks so far: tsc ok, expo lint ok, deno test mobile/src 246 passed
- now: step 5 board 64 third row
- step5 done: board 64 Verilerim third row, build.py 0 problems, png re-rendered (only 64)
- step6: building in an APFS clone so the shared mobile/ios, mobile/android stay untouched:
  W=/Users/hafizullahqasemi/apps/dilim-ai-f108 (moved from /private/tmp: expo-widgets bundling failed on the /tmp symlink; delete at the end; mobile/ + supabase/functions/_shared copies; resync src with rsync before Metro)
  export GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json GOOGLE_SERVICE_INFO_PLIST=$HOME/.dilim-ai/GoogleService-Info.plist
  cd $W/mobile && npx expo prebuild --platform ios --clean && npx expo run:ios --device "iPhone 17e" --no-bundler
- now: ios prebuild+build (Firebase)
- GA linked in Firebase console (Firefox profile, port 9223 already running; my tab window.name=f108; script scratchpad/pp/fx.mjs): account "Default Account for Firebase" 393573615, new property "dilim-ai" 572048593, streams android 16655987145, ios 16655996291 (read back via firebase API analyticsDetails)
- emulator Dilim_AI_Pixel started, pid in scratchpad/emu.pid
- .env.example documented
- iOS Firebase build OK on iPhone 17e (dynamic frameworks; widgets/healthkit/revenuecat/camera compile). next: Metro 8081 from clone
- iOS app starts (Firebase build). now: test user f108-ios@example.com via reference.ts, scripts/shot.py
- architect addition: AD_ID blocked in android.blockedPermissions; must show merged manifest/aapt without it
- iOS: crash forced via dilimai /profile/privacy?crash=1 at ~10:53 UTC, relaunched 10:54 UTC; non-fatal 'f108 test non-fatal' recorded
- iOS crash report uploaded (sim log: crashlyticsreports-pa batchlog 72KB out at 13:54:26 local). waiting for console. next: android build
- android build 1 OK (install failed once: emulator system restarting; adb install ok). aapt: no gms AD_ID but ACCESS_ADSERVICES_AD_ID + _ATTRIBUTION present -> blocked both too; rebuilding android
- iOS DebugView ON: screen_view x12 at 14:06 (f108-shots/debugview-on-ios.png); user f108-ios2@example.com (f108-ios lost its profile: DB was reset by someone ~13:55)
- android build 2 OK; aapt dump permissions: no AD_ID/ADSERVICES (f108-shots/android-permissions.txt)
- android: emulator restarted cold (system_server broke under load), APK installed, starts (f108-shots/android-start-firebase.png)
- Android crash in Crashlytics: 'java.lang.RuntimeException - Crash Test' (f108-shots/crashlytics-android*.png). iOS crash: not in console yet (~25 min)
- Android DebugView: nothing from launch 14:15 to switch-on; after on 14:18:47 screen_view x5, firebase_screen=/profile/privacy (f108-shots/debugview-on-android.png, debugview-android-screen-params.png). test user f108-android@example.com on emulator
- iOS off check: setAnalytics(false) at 14:07:37, navigated 6 screens to 14:08:11
- next: check iOS debugview after off, iOS crashlytics, then no-variable build (Android in clone? -> use real tree? see below)
- iOS non-fatal in Crashlytics: 'JavaScriptError - f108 test non-fatal', context function (f108-shots/crashlytics-ios-nonfatal.png). iOS fatal crash of 13:53 NOT in console (crash-free 100%); retrying 14:2x
- iOS fatal crash: console says "1 unprocessed crash. Upload 1 dSYM" (debug build has no dSYM). Made dSYMs with dsymutil from DerivedData app (DilimAI, .debug.dylib, React, RNFB*) to scratchpad/dsyms, uploaded with firebase-ios-sdk/Crashlytics/upload-symbols -gsp ~/.dilim-ai/GoogleService-Info.plist -p ios: success. Second crash 14:21:41 uploaded 14:22:15
- now: no-variable builds (clone, vars unset)
- BUG FOUND by no-var build: static RNFB import throws 'Native module NativeRNFBTurboApp is not registered' -> telemetry.ts now checks TurboModuleRegistry.get and import()s the packages lazily; also calls getCrashlytics() at start (installs JS fatal handler)
- iOS no-var build (clone, vars unset): Podfile.lock no Firebase, no use_frameworks, app starts, telemetry no-ops incl. testCrash (f108-shots/ios-novar-privacy.png)
- lazy-import telemetry re-verified on Android Firebase build: screen_view 14:29:48/52 after on; nothing while off (f108-shots/debugview-android-lazy.png)
- Android no-var build: gradle 0, no google-services plugin, dex has 0 RNFB/crashlytics/analytics classes, app starts (f108-shots/android-novar-start.png)
- iOS crash in Crashlytics after dSYM upload: '__invoking___ EXC_BAD_ACCESS', 2 events (f108-shots/crashlytics-ios.png)
- DONE. Metro (my 8081) and emulator stopped; my Firefox tab closed (browser left running); clone /Users/hafizullahqasemi/apps/dilim-ai-f108 deleted. 17e simulator left booted (was booted before me), holds the no-var build, user f108-ios2.
- final checks: tsc 0, expo lint clean, deno test mobile/src 249 passed 0 failed, design/build.py 180 boards 0 problems
## Report: see the hand-back to the architect (same content)
