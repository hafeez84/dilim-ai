# f36-android-first (D97): first Android build + first look

Status: DONE 2026-12-19. App installed, signed in and left running on `Dilim_AI_Pixel` (emulator-5554).

## Result

- **It built.** `CI=1 npx expo prebuild --platform android --no-install --clean` then
  `npx expo run:android --no-bundler` in `mobile/` (Node 24 via nvm, Java 17, Android SDK 36):
  **BUILD SUCCESSFUL in 5m 13s** (first build; it downloaded Gradle 9.4.1 and auto-installed
  build-tools 37 / platform android-37). APK: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.
- **No change was needed**: no app code, no `mobile/app.config.ts`, no `mobile/package.json`.
  `git status` shows only `build-state/f36-android-first.md` and `e2e/android/` as new.
  `scripts/check.sh` was not run because nothing under `mobile/` changed (prebuild wrote the
  gitignored `mobile/android/` only; it reported "no changes" to package.json).
- Device: AVD `Dilim_AI_Pixel` (pixel_7, android-36 google_apis_playstore arm64-v8a), 1080x2400
  @ 420 dpi = 411x914 dp (the boards are 390x844, so every screen is a bit taller/wider in dp).
  `sahada_pixel7` was not touched. Emulator locale en-US.

## Commands

```sh
export ANDROID_HOME=~/Library/Android/sdk
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home

# create (once)
echo "no" | avdmanager create avd -n "Dilim_AI_Pixel" -k "system-images;android-36;google_apis_playstore;arm64-v8a" -d pixel_7

# start it (background; never with & inside a command)
emulator -avd Dilim_AI_Pixel -no-snapshot-save -no-boot-anim -no-audio
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 1; done

# forward the local stack and Metro (redo after every emulator/app restart:
# stale entries stay listed but refuse the connection -> every data screen stays blank)
adb reverse tcp:54321 tcp:54321
adb reverse tcp:8081 tcp:8081

# install the build again
cd mobile && source ~/.nvm/nvm.sh && nvm use && export JAVA_HOME=... && npx expo run:android --no-bundler

# Metro (one serves iOS and Android; only the architect normally starts it) and launching
cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start
adb shell am start -a android.intent.action.VIEW \
  -d "dilimai://?__expo_url=http%3A%2F%2F127.0.0.1%3A8081&__expo_disable_fab=1&__expo_disable_auto_launch=1&__expo_disable_onboarding=1"

# reference user + sign-in
deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-android@example.com --menu --groups
# (the app's own "Send code" sends a new code; read it from Mailpit: curl http://127.0.0.1:54324/api/v1/messages)

# the boards' story day (dev clock, kept for the session)
adb shell am start -a android.intent.action.VIEW -d "dilimai:///?now=2026-12-28T19:34"
# other screens by deep link, e.g.
adb shell am start -a android.intent.action.VIEW -d "dilimai:///groups"

# Maestro (taps work; inputText stalls on this emulator)
maestro --device emulator-5554 test e2e/android/sign-in.yaml -e EMAIL=... -e CODE=...
# text entry instead:
adb shell input text "deniz-android@example.com"   # %s for a space
```

Tooling found while walking: Maestro 2.11 taps work, but `inputText` stalls (gRPC
DEADLINE_EXCEEDED after 120 s) and the device server died once; `adb shell input tap` is
sometimes swallowed right after a screen change (tap again / wait); `adb shell input text` eats
the first character if the field was just focused. The app's cold start on the emulator is slow
(~40-60 s of black screen while Metro serves the bundle), every screen works after it.

## Screens (board vs app)

Board name = file in `design/screens/`. App copy was English on the en-US emulator (the boards
are Turkish); the numbers and layout are what was compared. Screenshots `/tmp/f36-<name>.png`,
side-by-sides `/tmp/f36-cmp-<name>.png` (made with `python3 scripts/compare.py`).

| Screen | Board | Result |
|---|---|---|
| Welcome, signed out | 01 Main | as the board (English; the offer shows the real numbers where the board has placeholders) |
| Sign-in: e-mail, code | 70 Giris, 71 Eposta, 72 EpostaKod | works (no side-by-side): e-mail code sign-in succeeded |
| Today (story day) | 21 Bugun2 | as the board (no weather line without `--weather`; streak "1 gün" vs 11 - the fixture has no earlier days, known; meal times/food icons differ) |
| Add sheet | 39 Ekle | as the board except the "Bu saatte sık yediklerin" section is not drawn (known D33/T110 pending) |
| Menu | 32 Menu | as the board (meal kcal from the food list differ from the drawings, D32; bowl placeholders for dish drawings) |
| A menu meal | 33 Tarif | as the board (dinner: title is board 32's, item kcal differ a little, D32; bowl placeholder) |
| Progress | 34 Ilerleme | as the board (streak "0 days" on first load, "1 day" after relogin - the fixture has meals only on the story day; English) |
| Dietitian | 25 Diyetisyen | differs: only the day's advice bubble, no conversation; the bubble's numbers can be older than the chip above it (chip 1.600 kcal eaten, bubble says 770 left while Today says 450) |
| Profile | 55 Profil | as the board (English UI over a profile set to Türkçe; all rows/values match) |
| Groups list | 67 Gruplar | as the board (bowl placeholders for group drawings; real member counts) |
| Group feed | 68 GrupDetay | as the board (post avatar colours differ from the board's; English) |
| Manual entry | 50 ElleEkle | as the board; logged a food (see below) |
| Home screen widgets | 66 | as the board (dev clock) - was blank once while the reverse port was dead, fine after |

## The flow end to end

Add sheet -> "Search food" -> "Add by hand" -> name "Test meatball", 320 kcal -> "Add to meal".
The app logged it into the dinner slot and returned to Today, which shows it
(`Test meatball`, Akşam · 17:34, 320 kcal) and the new totals (1.600 kcal eaten, 450 left).

Database reading (`meals` has no kcal column; the kcal are in `meal_items`):

```
docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc \
 "select m.title, m.slot, mi.name, mi.kcal from meals m join meal_items mi on mi.meal_id=m.id \
  join auth.users u on u.id=m.user_id where u.email='deniz-android@example.com' order by m.created_at desc limit 2"
Test meatball|dinner|Test meatball|320
Yoğurt, ceviz|snack|Yoğurt|125
```

## Android-only defects found

- None proven in the main screens: every required screen renders and works once the network is
  reachable. The suspects were all environmental:
  - blank Progress/Profile/weigh-in/widgets: a stale `adb reverse` (listed but refusing
    connections) made every data load hang; re-running the two `adb reverse` commands fixed all
    of them. Re-do it after every emulator or app restart.
  - English UI while the profile says Türkçe: the app applies the profile's language at boot,
    but when that profile read failed (same dead port) it kept the phone's language until the
    next restart (shared code, not Android-specific: `session.tsx` applies it once per userId).
  - Maestro `inputText` stalls and adb first-key loss: tooling, not the app.
- Still unverified on Android (not walked): camera/photo, voice logging, notifications/push
  (Android has no notification channel yet, D13), purchases, Health Connect, widget (native),
  share sheet, permissions popups, light/dark system bars, tablet/large screens.
- Dev-only: the "Open debugger to view warnings" toast appears on cold starts (the known
  development-only warning of note 127 in decisions.md).

## Artifacts

- `e2e/android/README.md`: how to start the emulator, forward the ports and run the flows.
- `e2e/android/sign-in.yaml`: the e-mail + code sign-in flow (needs the text-entry workaround
  above on this emulator).
- Notes: this file.

## After the walk (environment, 17:47-18:00)

- The emulator process died on its own (gfxstream/GL context errors in its log). It was started
  again in the background with `emulator -avd Dilim_AI_Pixel -no-snapshot-save -no-boot-anim
  -no-audio -gpu swiftshader_indirect`; the app data was kept (still signed in).
- Metro on 8081 was gone (nothing listening; the demo's Expo on 8082 is another project). The app
  could not load its bundle ("Unable to load script"), so `npx expo start` was started again in
  `mobile/` in the background - the architect should know a new Metro is running. With that,
  `adb reverse` again and `am start -a android.intent.action.VIEW -d
  "dilimai://?__expo_url=http%3A%2F%2F127.0.0.1%3A8081"` brought the app back.
- The `?now=` dev clock is flaky to apply from a deep link when the app is already on Today; it
  applied after opening another route and returning. The app is finally left on Today with
  `?now=2026-12-28T19:34` (story day, Turkish, the manual entry visible).
