You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first and seen failing, a screen reproduces its board exactly, all copy through the translation files with the same keys in tr, en, de, strict TypeScript without `any` or casts, tokens instead of raw numbers and colours, the simplest thing that works, no commits, install nothing). Keep notes in `build-state/f17-health.md` from the first minute: if you are cut off, another builder continues from them.

Two other builders work at the same time: one on `mobile/app/profile/widgets.tsx`, `mobile/src/lib/widgetData.ts`, `mobile/app/_layout.tsx` and `mobile/app/profile/index.tsx` (it also wires the profile's health row to your screen), one on a test under `mobile/src/i18n/`. An error in their files is not yours: wait a minute and run the check again; never edit their files.

## Your work package: health data (story 11, boards 14 and 74, tasks T148 and T149)

Read the story in `specs/001-ai-dietitian-app/spec.md` (user story 11 and its requirements, FR-120 onward), tasks T148 to T150 in `tasks.md`, the tables `activity_days`, `weigh_ins` and the column `profiles.add_burned` in `data-model.md` and in the migrations, and what `contracts/rules.md` says about burned calories.

**Decision taken by the architect (D89): the phone's health store sits behind a provider, and this package ships only a development provider.** The real providers (HealthKit on iOS, Health Connect on Android) need native modules, an entitlement from the owner's developer account and real phones; they are not part of this package and you install nothing. This is how weather and purchases are already built here: read `mobile/src/lib/purchases.ts` (the development mode of D66) and how the weather provider is chosen on the server (D72 in `specs/001-ai-dietitian-app/decisions.md`) and follow the same shape.

### Files you own (touch nothing else)
- new `mobile/src/lib/health.ts` (the provider's interface, the development provider, the choice between them) and `mobile/src/lib/healthSync.ts` with `healthSync.test.ts` (the pure part)
- new `mobile/app/setup/health-sync.tsx` (board 14), and the layout file of `mobile/app/setup/` only if a route must be registered there
- `mobile/src/lib/day.ts` with its test file: only for `add_burned` (below)
- the one place where the app does work when it opens for a signed-in user (find where reminders or the theme are refreshed on open) to start the sync there
- `mobile/src/i18n/{tr,en,de}/setup.json`: your keys
- `mobile/src/lib/config.ts`: one flag for the development provider if the pattern needs it

### What to build
1. **`health.ts`**: an interface with exactly what the story needs: is health data available on this phone; ask for permission (board 74 is the phone's own sheet: with the development provider the answer is "granted" at once); read, for a range of days, steps and exercise minutes per day and weight readings. The development provider returns the board's sample for today (6,240 steps, 35 minutes of walking) and no weight; it is used only in development builds (`__DEV__`). In a release build no provider is available yet: the screen then says so with one line (new copy: "Bu telefonda sağlık verisi henüz bağlanamıyor.") and offers only "Şimdi değil". Whether the user has connected health data is remembered where the app keeps such switches (look for an existing profile column first; if none exists, keep it on the phone the way another per-phone switch is kept, and say which).
2. **`healthSync.ts`** (pure, tests first): from what the provider read and what the database already holds, the rows to write: one `activity_days` row per day (steps, exercise minutes), and `weigh_ins` rows with the source the data model names for health, never a second row for a day that already has one from the user's own hand, and never a duplicate of a reading already written. Follow the unique keys in the migrations exactly.
3. **Sync on app open**: when connected and the provider is available, read the days since the last sync (at most the last 7 days) and write the rows with the user's own session. A failure is silent and tried again at the next open.
4. **`day.ts`, `add_burned`** (tests first): what the rules say happens to the day's target when `profiles.add_burned` is true; nothing changes when it is false (board 14: "Yaktığın kaloriyi günlük hedefine geri eklemeyiz."). Every number comes from the rules module (`mobile/src/lib/rules.ts`): if the rules have no function for it, stop this point and say so in your notes instead of writing a formula.
5. **Board 14 → `setup/health-sync.tsx`**: read `design/screens/Saglik.html` with `design/png/14-Saglik.png` and reproduce it exactly, with the sample day's card as drawn. "Sağlık verisini bağla" asks the provider for permission; when granted, mark health data as connected, run the first sync and go back; when denied, stay and show one line (new copy: "İzin verilmedi. Ayarlar'dan Sağlık iznini açabilirsin."). "Şimdi değil" goes back. Opened from the profile's health row (the other builder wires that row) and from wherever `specs/001-ai-dietitian-app/screens.md` says board 14 is reached.

Where the specification is silent, take the simplest reading, write it down in your notes as a decision, and go on.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`. From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish your notes with: the files, the provider's interface, where "connected" is kept, each decision where this brief or the specification was silent, the outputs of the checks, and anything you could not do as written.
