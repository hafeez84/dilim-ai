# f57 native widget (T156)
## Done
- read brief, board 66, widgetData.ts, day.ts, session.tsx
- docs: https://docs.expo.dev/versions/v58.0.0/sdk/widgets/ -> expo-widgets (official; iOS + Android via enableAndroid; layouts from @expo/ui swift-ui / jetpack-compose)
- installed expo-widgets 58.0.34, @expo/ui 58.2.0 (npx expo install; pin exact)
## Now
- FINISHED. Metro, emulator, iPhone 17e stopped. Report sent.
## (old) Now
- writing widgetProps (widgetData.ts) + test, targets/widget/DilimWidget.tsx (iOS) + .android.tsx, src/lib/widget.ts, plugin in app.config.ts
## Left
- call sites: day.ts after setToday(fresh) -> pushWidget; session.tsx signed-out -> clear (both outside owned list, one line each, report)
- iOS build "iPhone 17e" + add widget + screenshot; Android Dilim_AI_Pixel same; compare.py; check.sh
## Decisions
- mobile/ios, mobile/android gitignored -> prebuild regenerates
- one widget "DilimWidget": iOS systemSmall (left tile) + systemMedium (both tiles of board 66); Android one 4x2 widget (row of both tiles); Android env has no size
- strings translated in the app (i18n) and passed as props; widget computes nothing
- tap: small/left tile -> dilimai:/// (Today); "Tabağı çek" -> dilimai:///scan
- empty state (signed out / no plan): brand name only, taps open app (board 66 draws no empty state)
- borders: nested rounded backgrounds (line colour, 1pt inset) on both platforms
## Commands
- DONE: widgetProps + 4 tests (deno test mobile/src/lib/widgetData.test.ts: 10 passed), targets/widget/DilimWidget.tsx (iOS), DilimWidget.android.tsx, src/lib/widget.ts (pushWidget/clearWidget), call sites day.ts (after setToday(fresh)) + session.tsx (signed out), plugin block in app.config.ts, versions pinned. tsc + lint clean.
- NOW: iOS prebuild + build on "iPhone 17e"
- Metro started by f57: PID in scratchpad metro.pid (npx expo start --port 8081); stop by PID at end
- test user: f57-widget@example.com (createReference fixture); sign in: python3 scripts/shot.py --signin f57-widget@example.com <code>
- iOS: built+installed on iPhone 17e; widget appears in gallery (small+medium) with live data; adding via Maestro flows in scratchpad/flows
- iOS PROVEN: widgets small+medium on home; manual entry 310 kcal -> widget 2.050->1.740, budget 480->450. shots scratchpad ios-home-before.png / ios-home-after.png
- iOS: tap Tabağı çek -> /scan camera; tap small (cold) -> Today; sign-out -> widgets show 'Dilim AI' empty state. Test user currently signed OUT on iPhone 17e.
- NOW: Android prebuild + build on Dilim_AI_Pixel
- emulator started by f57: PID in scratchpad emu.pid
- Android: built, installed on Dilim_AI_Pixel (adb reverse 8081, 54321); sign-in via DILIM_SIM='sdk_gphone64_arm64 - 16 - API 36' python3 scripts/shot.py --signin
- Android PROVEN: widget 4x2 on home with live data (1.740, Kahvaltı 08:00, Bütçe 450, Tabağı çek) after fix (Glance: no spacer fill; bottom-aligned box)
- Android: tap snap -> camera; tap left -> Today; force-stop shows expo's initial layout until next app launch (Android stopped-state); signed out on Android now
- check.sh: all checks passed (mobile/src 187 tests)
- screenshots: scratchpad of session 1f4e7e47 (compare-ios.png, compare-android.png, ios-*/android-*.png)
- re-run: cd mobile && npx expo prebuild --platform ios|android --no-install; npx expo run:ios --no-bundler -d <udid>; ANDROID_HOME=~/Library/Android/sdk GOOGLE_SERVICES_JSON=~/.dilim-ai/google-services.json npx expo run:android --no-bundler
