You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f37-android-channel.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the reminders' notification channel on Android (decision D98)

Read decisions D13, D97 and D98 in `specs/001-ai-dietitian-app/decisions.md`, and the notes of the previous package, `build-state/f36-android-first.md` (how the emulator, the ports and the build were run).

The reminders (user story 3) are local notifications scheduled by `mobile/src/lib/notifications.ts` with `expo-notifications` (version in `mobile/package.json`). The permission is asked only on board 15 (`mobile/app/setup/notifications.tsx`, `askPermission()`); `rescheduleReminders()` schedules them. **No Android notification channel is created anywhere.** Look up the current Expo documentation of `expo-notifications` for SDK 58 (Context7 or the web; do not write it from memory) for: creating a channel on Android (`setNotificationChannelAsync`: id, name, importance, sound), whether a channel must exist **before** `requestPermissionsAsync` for Android 13+ to show the system popup, and how a scheduled notification names its channel (the `channelId` of the trigger or the content). Quote what you find, with the links, in your notes.

### What to build
- In `notifications.ts`: one channel for the reminders, created on Android only (`Platform.OS === 'android'`), before the permission is asked and before anything is scheduled; every reminder scheduled on it. Its visible name is translated (`mobile/src/i18n/<lang>/*.json`: add one key in tr, en and de, in the file where the reminders' other texts are; Turkish informal like the reminder texts, e.g. "Hatırlatmalar"). Creating a channel again with the same id is harmless per the documentation: say whether that is so.
- Nothing changes on iOS. No new dependency. Keep the file's style (short comments in the voice of the existing ones).
- If the documentation says the app config needs something for Android notifications (an icon or colour in the `expo-notifications` plugin entry of `mobile/app.config.ts`), write it in your notes and do it only if the build needs it; the notification icon itself is the owner's later work (the template placeholder is known).

### Files you own
`mobile/src/lib/notifications.ts`, the i18n files for the one new key, `mobile/app.config.ts` only as above, a flow `e2e/android/reminders.yaml` with its row in `e2e/android/README.md`, your notes. Touch nothing else. Do not reset the database. Another builder may use the iOS simulator "iPhone 17e": do not touch it. Do not use or change the virtual device `sahada_pixel7`.

### Checks
1. `bash scripts/check.sh` ends with "all checks passed" (the stack, the functions and Metro on 8081 are running; do not start or stop them).
2. **On the Android emulator** `Dilim_AI_Pixel` (emulator-5554; it is running with the app installed and signed in as `deniz-android@example.com`; if it is not, `build-state/f36-android-first.md` has every command). The JavaScript change reaches the app through Metro (reload the app; no new native build is needed unless you changed `app.config.ts`). Run `adb reverse tcp:54321 tcp:54321` and `adb reverse tcp:8081 tcp:8081` again first.
   - Reset the app's notification permission so the popup can show: `adb shell pm revoke com.dilimai.app android.permission.POST_NOTIFICATIONS` and `adb shell pm clear-permission-flags com.dilimai.app android.permission.POST_NOTIFICATIONS user-set user-fixed` (check these commands; write what worked).
   - Open board 15: `adb shell am start -a android.intent.action.VIEW -d "dilimai:///setup/notifications"` (check the route in `mobile/app/setup/`), tap its main button, **see the system popup** (screenshot `adb exec-out screencap -p > /tmp/f37-popup.png` and look at it), allow.
   - `adb shell dumpsys notification | grep -i -A3 dilimai` shows the channel with its name; write the lines in your notes.
   - A reminder is really scheduled and shown: the reference user's meal times and reminders are in `profiles` (`docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select meal_times, reminders from profiles p join auth.users u on u.id = p.id where u.email = 'deniz-android@example.com'"`). Do not change the user's data in the database; instead set the emulator's clock close before the next pre-meal reminder (`adb shell su 0 date …` or `adb shell cmd alarm set-time …`; the emulator is a google_apis_playstore image and may refuse root: then say so and find what works, or wait for a real reminder time if one is within the hour), and see the notification in the shade (`adb shell cmd statusbar expand-notifications`, screenshot, look) with its Turkish text. Put the clock back afterwards (`adb shell settings put global auto_time 1`).
   - Write `e2e/android/reminders.yaml` for the board-15 step (tap the button, assert the popup's "Allow" text) and say whether it ran.

### Report
Finish your notes with: the files you changed, what the documentation says (quoted, with links), the summary lines of `bash scripts/check.sh`, the `dumpsys` lines, the screenshots' paths and what they show, whether a reminder was seen, and anything that did not work.
