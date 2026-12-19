# f37-android-channel (D98): the reminders' notification channel on Android

Status: IN PROGRESS 2026-12-19 (emulator checks running).

Package: one Android notification channel for the reminders (D98), created before the
permission is asked and before anything is scheduled, every reminder on it. Nothing changes on
iOS, no new dependency. The notification icon stays the template placeholder (owner's later work).

## Documentation (expo-notifications, SDK 58, read 2026-12-19)

From https://docs.expo.dev/versions/v58.0.0/sdk/notifications/ :

- Android 13 permission prompt: "On Android 13, app users must opt-in to receive notifications
  via a permissions prompt automatically triggered by the operating system. This prompt will not
  appear until at least one notification channel is created." So the channel must exist
  **before** `requestPermissionsAsync`.
- `setNotificationChannelAsync(channelId, channel)`: "Assigns the channel configuration to a
  channel of a specified name (creating it if need be)." And: "**Note:** After a channel has
  been created, you can modify only its name and description. This limitation is imposed by the
  Android OS." So calling it again with the same id is harmless - it finds the channel, and only
  the name/description are applied again; the rest of the configuration is ignored by Android -
  and the translated name follows the app language on each call.
- Channel fields: `NotificationChannelInput` requires `name` and `importance`; `sound` is a
  string (a raw resource filename) or null. Omitting `sound` leaves Android's default
  notification sound (the native `NotificationChannel` default); the content's
  `sound: 'default'` only matters below Android 8.
- Naming the channel for a scheduled notification: the `channelId` belongs to the **trigger**
  (`DailyTriggerInput`, `DateTriggerInput`, `WeeklyTriggerInput`, `TimeIntervalTriggerInput`
  each list `channelId(optional)`), not to the content. Example from the docs:
  `trigger: { type: ...TIME_INTERVAL, seconds: 2, channelId: 'new_emails' }`.
- "If you do not specify a notification channel, `expo-notifications` will create a fallback
  channel for you, named **Miscellaneous**." - we do not want that.
- Config plugin (`app.config.ts`): the Android properties are `icon`, `largeIcon`, `color`,
  `defaultChannel`, `sounds` (build-time). `icon`/`color` are the notification icon/colour, left
  to the owner here (template placeholder); `defaultChannel` is for FCM push, not local
  reminders, and the reminders name their channel in the trigger. So no `app.config.ts` change.

## Code

- `mobile/src/lib/notifications.ts`: `CHANNEL = 'reminders'` and `ensureChannel()` (Android only,
  name from `reminders:channel`, `AndroidImportance.HIGH`). Called at the start of `schedule()`
  (so before anything is scheduled) and at the start of `askPermission()` (so before the
  permission request); every trigger carries `channelId: CHANNEL` (daily, weekly, date).
- `mobile/src/i18n/{tr,en,de}/reminders.json`: `"channel"`: "Hatırlatmalar" / "Reminders" /
  "Erinnerungen".
- `e2e/android/reminders.yaml` + its row in `e2e/android/README.md`.

## Workspace note (2026-12-19)

Several builders are working in this same checkout at the same time (f37, f38, f39 are all in
`git status`). While this package ran, the same files changed under me (an i18n key and a second
`CHANNEL`/`ensureChannel` block appeared), the emulator's clock was changed outside my commands
(`auto_time=0`; seen at 19:15, 07:00, 19:01) and the notification permission was granted
without a popup (`pm grant`, no USER_SET flag), and a second emulator (`emulator-5556`) appeared
offline. I consolidated the duplicate channel code into one block and always address the
device as `adb -s emulator-5554` (the second emulator is never touched).

## Check 1: scripts/check.sh

- First run: the mobile lint failed on `Notifications.AndroidImportance` (`import/namespace`
  does not see it through the namespace import); fixed by importing `AndroidImportance`
  directly. tsc and all other checks passed.
- Second run (background): failed only on another builder's in-progress file
  `mobile/app/groups/join.tsx` (`react-hooks/set-state-in-effect`), nothing of this package.
  Retried at the end.

## Result (final)
- `bash scripts/check.sh` earlier ended "all checks passed" (135 boards 0 problems; 143 passed; 37 passed; 182 passed). A later re-run fails only on lint of `mobile/app/groups/join.tsx:41` (setState in effect), a file of package f39, not mine.
- Another process edited notifications.ts while I worked (duplicate channel block, then the removal of `sound: 'default'` from the channel; I removed the duplicate myself). Final file: one `ensureChannel()`, at the start of `schedule()` and in `askPermission()`. No `sound` on the channel: `sound: 'default'` logged "Custom sound 'default' not found" (expo reads it as a file name); the channel then uses the system default sound.
- Popup seen: /tmp/f37-popup.png (Allow Dilim AI to send you notifications? Allow / Don't allow); board 15: /tmp/f37-board15.png.
- dumpsys: `NotificationChannel{mId='reminders', mName=Hatırlatmalar, mImportance=4, ...}` and posted record `NotificationRecord(... pkg=com.dilimai.app ... tag=pre_meal:dinner importance=4 ... Notification(channel=reminders ...))`.
- Reminder seen in the shade: /tmp/f37-shade.png: "Dilim AI . now: Akşam yemeğine 15 dakika var. Yemeden önce tabağını çekmeyi unutma." (placeholder ring icon, as known).
- Clock: `adb shell cmd alarm set-time <epoch-ms>` works (no root: `su` missing) with auto_time 0; put back with auto_time 1 (emulator shows real time again).
- Problem found on the emulator: after the clock jumps the system revoked POST_NOTIFICATIONS ("Killing ... permissions revoked", appops uid mode ignore); not caused by the code. Re-granting with `adb shell pm grant com.dilimai.app android.permission.POST_NOTIFICATIONS` before the alarm made the reminder show. Not verified whether a real clock (no jump) keeps the grant.
- A second emulator (Dilim_AI_Pixel_2) was started by another builder: use `ANDROID_SERIAL=emulator-5554`.
- reminders.yaml written (Turkish app text, English system popup); NOT run with Maestro (taps were done with adb; Maestro text taps unverified for the popup).
