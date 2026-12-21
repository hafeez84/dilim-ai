You are a builder in the Dilim AI build harness. You work in **your own git worktree** (your current folder), not in /Users/hafizullahqasemi/apps/dilim-ai, because another builder (f57, the native widget) is changing `mobile/package.json`, `app.config.ts` and the native folders there right now. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f60-health-native.md` (in your worktree) from the first minute, and commit your work on your worktree's branch when you finish (this package is the exception to "do not commit": the architect merges your branch; never push, never touch `main`).

## Your work package: real health data (tasks T148 to T150, story 11)

Read T148 to T150 and story 11 in `specs/001-ai-dietitian-app/tasks.md`, the requirements of health data in `spec.md`, D89 in `decisions.md`, boards 14 and 74 (`design/screens/`, `design/png/`), `mobile/src/lib/health.ts` with its development provider and tests, `mobile/app/setup/health-sync.tsx`, and the notes of the packages before you (`build-state/f17-health.md`, `f19-health-wiring.md`).

What exists: the provider interface, a development stand-in, the sync (13 tests), the screen of board 14, burned calories in the day's target. What is missing: the real providers behind that interface.

1. Look up current documentation first (Context7 or the web) for reading steps, workouts and weight, and optionally writing meals, from HealthKit on iOS and Health Connect on Android in an Expo SDK 58 app with prebuild. Choose maintained libraries with config plugins, pin them, as few as possible.
2. Implement the two real providers behind the existing interface. The development stand-in stays for tests and stays selectable in development; say how the choice is made. Permissions asked are exactly those the board and the spec name; usage texts in Turkish, English and German where the platform takes them.
3. Board 74 is the system's own permission sheet: the app opens it from board 14; a refusal and a partial grant leave the screen in the state its board draws.
4. Tests first for everything in TypeScript (mapping of the platforms' records to `activity_days` and `weigh_ins`, no duplicates, units).
5. Prove it on iOS: build in your worktree and install on the simulator **"iPhone 17e B"** (boot it; it is yours for this package), add steps, a workout and a weight in the simulator's Health app, grant access from board 14, and show the rows in the database (`activity_days`, `weigh_ins` with source health, once only after a second sync). Screenshots beside boards 14 and 74 (`scripts/compare.py`, `DILIM_SIM="iPhone 17e B"`).
6. Android: write the provider and its configuration and make the type check pass, but **do not build or run on the emulator** (`Dilim_AI_Pixel` belongs to f57 now); list exactly what the architect must run there after the merge.

### Machine
- A fresh worktree has no `node_modules`, no `.env` files and no native folders: `npm ci` in `mobile/` (Node from `mobile/.nvmrc`), copy the ignored env files from /Users/hafizullahqasemi/apps/dilim-ai/mobile/ (`ls -a` there; never print their contents, never commit them).
- Metro: your own, from your worktree, on **port 8083** (`RCT_METRO_PORT=8083 npx expo run:ios --device "iPhone 17e B" --port 8083`); stop it by PID at the end. Ports 8081 (f57) and 8082 (the owner's demo) are not yours; the simulators "iPhone 17e", "Dilim AI demo" and "iPhone 17" are not yours.
- The local Supabase stack of the main folder is up and shared: use it as it is (the app's env files point at it); never `supabase start`, `stop`, `db reset` or `functions serve` from your worktree; do not use the app's AI features. Make your test user as STATE.md says ("Test users"), run from the main folder's fixtures path if needed, with an address of your own such as `deniz-h@example.com`.
- No developer account exists: what only a real phone or a signed build can show goes into your report as not verified.

### Files you own (in your worktree)
`mobile/src/lib/health*.ts` and tests, `mobile/app/setup/health-sync.tsx`, `mobile/package.json` and lock file, `mobile/app.config.*` (only your plugins and usage texts: f57 adds its own lines there, keep your change small so the merge is easy), the health texts in `mobile/src/i18n/*.json`, your notes. Do not tick tasks.

### Checks
`bash scripts/check.sh` without `--db`, from your worktree, ends with "all checks passed".

### Report
Files and why, documentation followed (links), commands and real output, screenshot paths (copy the pictures out of the worktree into /Users/hafizullahqasemi/apps/dilim-ai/build-state/f60-shots/), your branch name and commit, what the architect must run on Android, and what was not verified.
