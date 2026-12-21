You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f57-native-widget.md` from the first minute.

## Your work package: the native home-screen widget (task T156, story 13)

Read T156 and story 13 in `specs/001-ai-dietitian-app/tasks.md`, the requirements of the widget in `spec.md`, board 66 (`design/screens/`, `design/png/66-*.png`: it draws the widgets themselves, which are the contract for their look), `mobile/src/lib/widgetData.ts` with its test, `mobile/app/profile/widgets.tsx`, and D110 in `decisions.md`.

What exists: the screen of board 66 and the data (`widgetData.ts`). What is missing: the widget itself on both platforms. No developer account exists, so everything is proven on the simulator "iPhone 17e" and the Android emulator `Dilim_AI_Pixel`; what only a real phone or a signed build can show is listed in your report, not guessed.

1. Look up the current documentation first (Context7 or the web) for the way an Expo SDK 58 app with prebuild adds a WidgetKit extension and an Android app widget; the task names `mobile/targets/widget/`. Prefer the smallest setup: one config plugin or target folder per platform, no dependency for what a few lines do, versions pinned.
2. The app writes the widget's values (from `widgetData.ts`, nothing computed in the widget: every number comes from the rules module through that file) to storage the widget can read (iOS: an App Group; Android: shared preferences or the like) whenever Today's data changes, and asks the widget to reload. Signed out or without a plan the widget shows its empty state and opens the app.
3. The widgets of board 66, in its sizes, colours and Turkish texts (the three languages through the app's translations where the platform allows; say what you did). A tap opens the app at the route the board gives.
4. Tests for whatever logic is in TypeScript (the payload written for the widget); native code stays as thin as possible.
5. Prove it: build and install on the simulator and on the emulator, add the widget to the home screen, take screenshots beside board 66 (`scripts/compare.py`), log a manual entry in the app and show the widget's number follow.

### Machine
- The local stack is up and **shared** with another builder (f56): never `supabase stop`, never `supabase db reset`, never start `supabase functions serve` (f56's is running, with a real free model behind it: do not use the app's AI features, photo, chat, menu, review). If the database was reset under you, make your test user again (STATE.md, "Test users").
- No Metro is running: you are the only screen builder, start it yourself as `HARNESS.md` says (port 8081, never with `CI=1`) and stop it by PID at the end. Port 8082 and the simulators "Dilim AI demo" and "iPhone 17" belong to the owner's demo: never touch them.
- An Android build needs `GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json` (read `mobile/.env.example`); read nothing else in `~/.dilim-ai/`.
- `mobile/ios` and `mobile/android`: check whether they are tracked by git before you rely on prebuild regenerating them, and keep to what the project already does.

### Files you own
`mobile/targets/**`, new files under `mobile/plugins/` if needed, `mobile/app.json` or `app.config.*`, `mobile/package.json` and its lock file, `mobile/src/lib/widgetData.ts` and its test, a new `mobile/src/lib/widget*.ts`, the one call site that pushes the data, the native folders as far as prebuild writes them, your notes. Do not tick the task.

### Checks
`bash scripts/check.sh` (without `--db`) ends with "all checks passed"; the app still starts on both platforms.

### Report
Files and why, the documentation you followed (links), the commands and their real output, the screenshots' paths, the assumptions, and a plain list of what was not verified (real phone, signed App Group, lock-screen widgets, and so on).

### Stopping what you started
Stop only the processes you started, by PID. Never `pkill` a pattern.
