You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f42-security-rest.md` from the first minute.

## Your work package: the rest of the security review that needs no account (decision D105)

Read `build-state/r2-security-review.md` (findings 7 to 9), `build-state/f40-security-fixes.md` (what was fixed and how: follow its patterns, e.g. `reserve_ai_call` in `supabase/migrations/0013_security.sql`) and decisions D101, D104 and D105 in `specs/001-ai-dietitian-app/decisions.md`. As in f40: each point first as a failing test (extend `supabase/tests/security.test.ts` or the function's own test), then the fix, then the test passes. Database changes go into a new migration `supabase/migrations/0014_security_rest.sql`.

1. **`meals.photo_path` only in the user's own folder**: null, or starting with `<user_id>/` (the row's own `user_id`). A constraint or the insert/update policy, whichever is simpler; existing rows must pass (check the fixtures).
2. **`weigh_ins` written directly** (the app inserts them when health data is imported, `mobile/src/lib/health.ts`, and deletes them in `mobile/app/weight-history.tsx`; it never updates one: check with grep): users may no longer update a weigh-in, and a weigh-in dated more than one day after the server's date is refused (as the `weigh-in` function does since f40). Deleting stays allowed.
3. **Rate limits for `export`, `support` and `barcode`** (no limit today; `export` sends mail, `support` sends mail, `barcode` calls Open Food Facts): per user, a rolling 24 hours, `export` 3, `support` 5, `barcode` 200, refused with the existing `rate_limited` or `daily_limit` code of `specs/001-ai-dietitian-app/contracts/api.md` (read which fits and how the app shows it: `mobile/src/lib/api.ts` and the screens that call these three; the app must show its existing error line, not crash). Take the slot before the work, as `reserve_ai_call` does; reuse that mechanism if it fits without changing its meaning for AI calls, else the smallest separate one. Write the new limits into `contracts/api.md`.
4. **Dead parameter**: since f40 `checkBeforeAi` ignores its `localDate` (`_localDate` in `supabase/functions/_shared/guard.ts`). Remove the parameter and what its callers compute only for it.

### Files you own
`supabase/migrations/0014_security_rest.sql`, `supabase/functions/` (the three functions, `_shared/guard.ts` and its callers for point 4), `supabase/tests/`, `specs/001-ai-dietitian-app/contracts/api.md` (the limits only), your notes. Nothing under `mobile/` unless point 3 shows the app breaks on the code (then say so; do not change it).

### Checks
The stack, the functions and Metro are running; another builder walks the Android emulator meanwhile. You may apply your migration with `supabase migration up`; do not reset the database and do not restart the stack. `bash scripts/check.sh` ends with "all checks passed"; the architect runs it with `--db` afterwards.

### Report
Finish your notes with each point, its test (failed before, passes now), the files changed, the summary lines of the check, and anything left open.
