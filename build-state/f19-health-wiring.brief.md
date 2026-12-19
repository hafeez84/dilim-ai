You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first and seen failing, strict TypeScript without `any` or casts, the simplest thing that works, format server and test files only with `deno fmt --config supabase/functions/deno.json <files>`, no commits, install nothing). Keep notes in `build-state/f19-health-wiring.md` from the first minute.

## Your work package: finish the health-data package (story 11) after the architect's review

Another builder wrote the package described in `build-state/f17-health.brief.md`; its notes are `build-state/f17-health.md` (read both). The provider, the pure sync functions and the screen of board 14 are there. Four things are left; they are the architect's review findings and decisions.

### Files you own (touch nothing else)
- new `supabase/migrations/0011_health.sql`, and the database test file that already tests `day_target` (search `supabase/tests/` for it)
- `mobile/src/lib/healthSync.ts` with `healthSync.test.ts`, `mobile/src/lib/day.ts`, `mobile/src/lib/health.ts`
- `mobile/app/_layout.tsx`: two additions only (point 3)

### 1. Burned calories are added to the day's target in one place: the database function `day_target` (decision D89)
The earlier builder left a stand-in, `targetWithBurned` in `healthSync.ts`, that returns the target unchanged in both cases, and wired it into `day.ts`. Remove that function, its tests and its use; `day.ts` goes back to taking the day's target exactly as `day_target` returns it (and no longer selects `add_burned`, unless something else there needs it).

The rule (specification: burned calories "are not added to the daily target unless the user turns that preference on"): the day's target is what `day_target` gives today, plus, **only when `profiles.add_burned` is true**, the sum of `exercise_logs.kcal` of that user and that local date. Steps and the health store's exercise minutes (`activity_days`) never count: only exercises the user logged have calories, computed by the rules module when they were logged.
- Read the current definition of `public.day_target` in the migrations and everything that calls it (the app's `day.ts`, the server's `supabase/functions/_shared/context.ts` and `chatTools.ts`), so that you know what its columns mean.
- In `0011_health.sql` write `create or replace function` with the same name, arguments, return columns and attributes (security, search path, grants) as the current one, changing only what the rule needs. The file starts with a comment in the style of the other migrations saying what it changes and why.
- Tests first, in the database test file that covers `day_target`: `add_burned` false with a logged exercise leaves the target unchanged; true adds exactly the kcal of that day's exercises (two exercises, and one on another day that must not count); a row in `activity_days` changes nothing in either case.
- You may not reset the database (it is denied), so you cannot apply the migration or run these tests: the architect does. Say so in your notes, and make sure by reading that the SQL is valid for PostgreSQL 15 and that `supabase db lint` would accept it.

### 2. A cast in `health.ts`
`getLastSyncDate` returns `(await AsyncStorage.getItem(...)) as IsoDate | null`. This project allows no casts: a stored string is checked before it is trusted. Find how the project turns an unknown string into an `IsoDate` (search `mobile/src/lib` for a guard or parser of calendar dates) and use it; a value that is not a date counts as "never synced". Also replace the typed callback parameter in the `weigh_ins` query with the way other files in `mobile/src/lib` type a Supabase answer (`overrideTypes`).

### 3. Wiring in `mobile/app/_layout.tsx`
- Register `setup/health-sync` beside the other `setup/…` screens, in the same protected group.
- Start the sync where the app does its work on opening for a signed-in user with a saved plan: `useHealthSync(...)` (exported from `mobile/src/lib/health.ts`) next to `useReminders(...)`, with the same condition.

### 4. Check the screen's own behaviour by reading
In `mobile/app/setup/health-sync.tsx` confirm, and correct in `health.ts` only if wrong: "Sağlık verisini bağla" → permission → marks connected → first sync → back; a second visit when already connected does not break anything. Report what you found; do not edit the screen file (if it needs a change, describe it in your notes).

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`. From the project root: `deno test -A --quiet mobile/src/` and `deno check --config supabase/functions/deno.json <the test file you changed>`.

### Report
Finish your notes with: the migration's change in one paragraph, the tests you added (not run: the architect resets the database), what you changed per point, the outputs of the checks, and anything you could not do as written.
