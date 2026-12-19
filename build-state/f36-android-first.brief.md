You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f36-android-first.md` from the first minute and after every step: this package has long steps (a first Gradle build) and you may be cut off; another builder continues from your notes.

## Your work package: the first Android build, and a first look (decision D97)

Read decisions D13 and D97 in `specs/001-ai-dietitian-app/decisions.md`. The app (`mobile/`, Expo SDK 58, React Native, Node 24 through `mobile/.nvmrc`: always `source ~/.nvm/nvm.sh && nvm use` in `mobile/`) has only ever run on the iOS simulator. Nobody has built it for Android. Your job: build it, run it on an Android emulator, walk the main screens, and write down exactly what works and what does not. **You change no app code**: only what the build itself needs to succeed, and each such change is reported with its reason (see "Files" below).

### The tools on this Mac
- Android SDK: `~/Library/Android/sdk` (platform `android-36`, build-tools 35 and 36, `emulator`, `platform-tools`, `cmdline-tools/latest`, NDK, CMake). Java 17: `/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home`. Neither `adb` nor `emulator` is on the PATH: use `export ANDROID_HOME=~/Library/Android/sdk; export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"; export JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home`.
- System image: `system-images;android-36;google_apis_playstore;arm64-v8a` (installed).
- **Do not use, change or delete the existing virtual device `sahada_pixel7`**: it belongs to another project. Create the project's own: `avdmanager create avd -n "Dilim_AI_Pixel" -k "system-images;android-36;google_apis_playstore;arm64-v8a" -d pixel_7` (answer "no" to a custom hardware profile), and start it as a background process of yours: `emulator -avd Dilim_AI_Pixel -no-snapshot-save -no-boot-anim &` is **not** allowed (never start anything with `&` inside a command); use your tool's background mode, then wait with `adb wait-for-device` and until `adb shell getprop sys.boot_completed` prints 1.

### Build and launch
- Metro already runs on port 8081 for the iOS builders; one Metro serves both platforms. Do not start another Metro and do not stop it.
- In `mobile/`: `CI=1 npx expo prebuild --platform android --no-install --clean` (this writes `mobile/android/`, which git ignores), then `npx expo run:android --no-bundler` (the first Gradle build downloads its dependencies and takes long: write that in your notes before you start it). Read the documentation of the command if a flag is refused.
- The app reaches the local Supabase stack at `http://127.0.0.1:54321` (the `.env` of `mobile/`); on the emulator 127.0.0.1 is the emulator itself, so forward the ports before opening the app: `adb reverse tcp:54321 tcp:54321` and `adb reverse tcp:8081 tcp:8081`.
- If the build fails: read the error, look up the cause in the current documentation of the library that fails (Context7 or the web), and fix it in the build configuration only if the fix belongs there (`mobile/app.config.ts`'s `android` section or a config plugin's options). A fix in app code is not yours: stop, write the error and its cause in your notes, and report.

### The first look
Sign in the reference user and walk these screens, taking a screenshot of each (`adb exec-out screencap -p > /tmp/f36-<name>.png`) and comparing it with its board (`python3 scripts/compare.py /tmp/f36-cmp-<name>.png <Board>=/tmp/f36-<name>.png`, board files in `design/screens/`); look at every picture:
1. The first screen (signed out), then sign-in: create the user with `deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-android@example.com --menu --groups` (it prints a sign-in code); type the e-mail and the code in the app's own sign-in screen with Maestro (`maestro --device <the emulator's serial from adb devices> test <flow>.yaml`; Maestro drives Android too; the signed-out app may be in English on the emulator: use the texts it shows).
2. Today (board 21 `Bugun2`), the add sheet (board 39 `Ekle`), the weekly menu tab (board 32 `Menu`), a menu meal (board 33 `Tarif`), the progress tab, the dietitian tab, the profile (board 55), the groups list and a group's feed (boards 67, 68).
3. One flow end to end: open the add sheet, "manual entry" (board 50 `ElleEkle`), log a food, and see it on Today. Read the database afterwards: `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select title, kcal from meals m join auth.users u on u.id = m.user_id where u.email = 'deniz-android@example.com'"` (adapt the columns to the table if needed).
For each screen write one line: as the board / differs (how) / broken (what you saw, and the error in `adb logcat -d | grep -i -E "ReactNative|Error" | tail -40` if there is one).

### Files you own
Your notes; flows under `e2e/android/` if you write any (with a short `e2e/android/README.md` saying how to start the emulator, forward the ports and run them); and, only if the build needs it, `mobile/app.config.ts` (the `android` section or a plugin's options) and `mobile/package.json` (no new dependency without writing why). Touch nothing else. Another builder may use the iOS simulator "iPhone 17e" meanwhile: do not touch it. Do not reset the database.

### Checks
- `bash scripts/check.sh` still ends with "all checks passed" if you changed any file under `mobile/`.

### Finish
Leave the emulator running and the app installed on it (the architect looks at it). Write in your notes the exact commands to start the emulator again, to install the build again and to forward the ports.

### Report
Finish your notes with: whether it built (with the time the first build took), every change you made and why, the table of screens (as the board / differs / broken), the flow's result and the database reading, the screenshot paths, and the list of Android-only defects you found, each with the screen, what you saw and what you read in the code about the cause.
