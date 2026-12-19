# f19-health-wiring (story 11, finish after review)

## Status
- done: code, tests and notes. DB migration + DB tests written but not run (no database reset here).

## The migration (`supabase/migrations/0011_health.sql`)
`create or replace function public.day_target(p_date date, p_user_id uuid default auth.uid())` with
the same return columns (target_kcal, plan_kcal, adjustment_kcal, protein_g, carbs_g, fat_g), the
same language sql / stable / search_path='' attributes and the same grants as 0002_meals. Only
target_kcal changes: it is still the plan in force plus the day's adjustments, plus - only when
`profiles.add_burned` is true - the sum of `exercise_logs.kcal` of that user and that local date.
plan_kcal and adjustment_kcal keep their meaning, so nothing is counted twice; `activity_days`
(steps, health exercise minutes) is not read. A missing profile row reads as false, and no
exercises sum to 0.

## Tests added (not run: the architect resets the database)
In the `day_target` step of `supabase/tests/rls.test.ts` (the file that covers it):
- add_burned off (default), with a logged exercise and an activity_days row: target unchanged (1950).
- add_burned on: target 2380 = 1950 + 170 + 260, the two exercises of that day.
- add_burned on, another day: 2170 = 2050 + the 120 kcal exercise of 29 December (not 30's).
- activity_days row present in both cases and changing nothing; the day's adjustment stays -100.
- rows are deleted at the end. Could not be seen failing: no database reset is allowed here.

## Per point
1. day_target as above. day.ts is back to HEAD (no diff): add_burned removed from the select and
   ProfileRow, `goal = target.data.target_kcal`. targetWithBurned and its two tests removed from
   healthSync.ts / healthSync.test.ts; no reference left.
2. health.ts: `getLastSyncDate` returns `isoDate(await AsyncStorage.getItem(...))`; the weigh_ins
   select uses `.overrideTypes<{ local_date: IsoDate }[], { merge: false }>()` and its callback is
   untyped. `isoDate` is a new pure guard in healthSync.ts (tested): regex plus a real calendar check,
   the same check as format.ts's private throwing `parseDate` - no exported date guard existed in
   mobile/src/lib, and a non-date counts as never synced.
3. _layout.tsx: `<Stack.Screen name="setup/health-sync" />` beside the other setup screens in the
   protected group; `useHealthSync(ready && planSaved);` next to `useReminders(ready && planSaved);`
   (import from '@/lib/health').
4. setup/health-sync.tsx read (not edited): connect -> provider permission -> mark connected ->
   first sync -> back; denied stays with its line and the connect button; release build (no
   provider) shows the unavailable line and only "Şimdi değil". A second visit when already
   connected does not break: it asks again (the dev provider grants), sets "connected" again
   (idempotent), syncs from the last sync and goes back. Board 14 (design/screens/Saglik.html):
   connect -> IzinSaglik (board 74), not-now -> Profil; goBack matches. No health.ts change needed.

## Decisions where the documents were silent
- No exported IsoDate parser exists; I put the non-throwing guard in the pure, Deno-tested
  healthSync.ts instead of duplicating a regex check inline in health.ts.

## Check results (real last lines)
- mobile, Node 24 (`nvm use`): `npx tsc --noEmit` -> no output, exit 0.
- mobile: `npx expo lint` -> only "env: load .env / env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL", exit 0 (no problems).
- root: `deno test -A --quiet mobile/src/` -> `ok | 155 passed | 0 failed (785ms)`.
- root: `deno check --config supabase/functions/deno.json supabase/tests/rls.test.ts` -> `Check supabase/tests/rls.test.ts`.
- healthSync tests first: `deno test -A --quiet mobile/src/lib/healthSync.test.ts` failed with
  "TS2305 ... has no exported member 'isoDate'" before the guard, then `ok | 12 passed | 0 failed`.

## Could not do as written / outside my files
- Cannot apply the migration or run the DB tests: resetting the database is denied for this
  package (the architect runs `scripts/check.sh --db`). The SQL was checked by reading for
  PostgreSQL 15.
- evals/user.ts simulates get_day without add_burned (outside my files): with the preference on and
  exercises logged, its target would differ from the real day_target. Not changed.
