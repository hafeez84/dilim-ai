You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first and seen failing, a screen reproduces its board exactly, all copy through the translation files with the same keys in tr, en, de, strict TypeScript without `any` or casts, tokens instead of raw numbers and colours, the simplest thing that works, no commits, install nothing). Keep notes in `build-state/f16-widget-screen.md` from the first minute.

Two other builders work at the same time: one on health data (`mobile/src/lib/health*.ts`, `mobile/app/setup/health-sync.tsx`), one on a test under `mobile/src/i18n/`. An error in their files is not yours: wait a minute and run the check again; never edit their files.

## Your work package: the home-screen widget's screen and data (story 13, board 66, requirement FR-140)

The native widget itself (a target for iOS and Android) is not part of this package: it needs the owner's developer account. You build what feeds it and the screen that explains it.

### Files you own (touch nothing else)
- new `mobile/src/lib/widgetData.ts` with `widgetData.test.ts`
- new `mobile/app/profile/widgets.tsx` (board 66)
- `mobile/src/i18n/{tr,en,de}/profile.json`: your keys
- `mobile/app/_layout.tsx`: only to register `profile/widgets` beside the other profile routes
- `mobile/app/profile/index.tsx`: only the `onPress` of two rows: "Ana ekran araçları" opens `/profile/widgets`; the health row (`rows.health`) opens `/setup/health-sync` (that screen is being written by the other builder: write the path as a plain string; if `npx tsc --noEmit` complains only that this route does not exist yet, leave it and say so in your notes)

### Read first
- The board `design/screens/Widget.html` with its picture `design/png/66-Widget.png`: the source of truth.
- `specs/001-ai-dietitian-app/spec.md`, FR-140; `mobile/src/lib/day.ts` and `mobile/app/(tabs)/index.tsx` (Today): where "kcal kaldı", the next meal, its time and its budget already come from. `mobile/src/lib/format.ts` for numbers and times.
- Finished profile screens for the structure: `mobile/app/profile/invite.tsx`, `mobile/app/profile/support.tsx`.

### What to build
- `widgetData.ts` (pure, tests first): one function that takes what Today already has (the day's summary as `day.ts` gives it, and the clock) and returns what the widget shows: the calories left, and the next meal with its slot, time and budget, or no next meal when the day's meals are all logged or passed. It must reuse `day.ts`'s own results and compute no calorie number itself (every number comes from the rules module). Test with the boards' story day: Deniz, 2,050 kcal, 770 left, next meal dinner at 19:30 with a budget of 650 kcal; and the case with no next meal.
- `profile/widgets.tsx`: board 66. The title; the widget's preview drawn exactly as the board draws it but with the user's real numbers from `widgetData` (calories left, the next meal's name and time, its budget; when there is no next meal the preview shows only the calories left and the shortcut); "Tabağı çek" inside the preview is part of the picture of the widget, not a button; "Nasıl eklenir?" with the three steps. The data is loaded the way Today loads its day; while loading show only the frame, on a failed load the error line the profile screens show.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`. From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish your notes with: the files, what you copied from where, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
