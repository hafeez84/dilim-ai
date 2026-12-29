You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f95-move-tone-app.md` from the first minute.

## Your work package: the move reminder and the notification tones in the app (D146, D147)

Read D146 and D147 in `specs/001-ai-dietitian-app/decisions.md`, boards 58 (`Hatirlatma`), 154 to 157 (`HareketBildirim`, `BildirimTon`, `HareketTeklif`, `HareketAdim`) and 74 in `design/screens/`, and the copy deck `specs/001-ai-dietitian-app/copy/notifications.md` (its Turkish lines are final; copy them exactly). Read how reminders work today: `mobile/src/lib/notifications.ts`, the reminders screen, `mobile/src/i18n/*/reminders.json`, the health-data provider of story 11 (D89, T148 to T150), and the server's pushes (`supabase/functions/_shared/templates.ts`, `eveningMessage`).

1. **Tone**: a setting "Bildirim dili" (Bana göre / Nötr, default Bana göre) stored with the user's settings where the other reminder settings live (a migration if needed: **number it 0023 or the next free number after a `git pull`; another builder (f93) has added 0022**). Every local reminder and every server push picks the female, male or neutral text from the user's sex (board 02's answer) and that setting; "Belirtmek istemiyorum" and Nötr give the neutral text. The tones are Turkish only: English and German users always get the neutral text. Board 155 ("Örnekleri gör") reachable from board 58.
2. **Move reminder** (off by default): the row on board 58, the sheets 156 (offered once after health data is allowed) and 157 (switching it on without health data). Logic: during waking hours (from the first to the last meal time of the user's plan), outside 30 minutes around each meal, when the step count of the last ~2 hours is under a small threshold (pick one, e.g. 250 steps, as a named constant with a comment), send one reminder; at most two a day, at least 2 hours apart. Work within what the platforms allow: on iOS a background fetch / HealthKit background delivery is opportunistic, so schedule the reminder locally at check points and cancel it when steps show movement when the app next runs (or the closest approach the existing code supports); write down exactly what fires when, on each platform, and its limits. No location is used.
3. **Tests**: the text choice (sex × setting × language) as a pure function with a test; the move rule (steps, waking hours, meal windows, the daily cap) as a pure function with a test.

### Files you own
`mobile/src/lib/notifications.ts` and new files beside it, the reminders screen and the new sheets, `mobile/src/i18n/*/reminders.json` (and a new i18n file if cleaner), the health-data provider only to read steps for a window, `supabase/functions/_shared/templates.ts` and the push function that sends reminders, a new migration, their tests, your notes, `build-state/f95-shots/`. **Not** the onboarding (`mobile/app/(onboarding)/`), `mobile/src/theme/`, or `design/`: another builder (f93) works there now.

### Running things
Start the build's stack only if it is not already up (`supabase status`); if f93 started it, use it and do not stop it; if you started it, stop it at the end. Use Metro on port 8083 (`npx expo start --port 8083`), and the simulator "iPhone 17e" only after f93 has finished with it, else the Android emulator `Dilim_AI_Pixel` (never `sahada_pixel7`). Never touch the owner's demo: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". Stop only processes you started; never `pkill` by pattern. No paid model calls.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed" (if f93's stack is in use, run without `--db` and say so).
- On a simulator or emulator: board 58 with the new rows, both sheets, a female-tone and a male-tone reminder arriving (schedule one a minute ahead through the dev screen or a test hook you remove again), screenshotted beside the boards.
- The move rule fires on the emulator with Health Connect's test data (or say exactly why not).

### Report
Notes: files changed, the migration, how the move reminder fires on each platform and its limits, the tests, the gate's lines, screenshots, what was not verified. **Do not commit** (builder commits are refused here); list your files. The architect commits.
