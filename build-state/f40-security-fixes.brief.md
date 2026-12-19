You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f40-security-fixes.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: close the holes the security review found (decision D101)

Read `build-state/r2-security-review.md` (every finding with its proof; the review's scratch scripts were in `/tmp/r2/` and may be gone) and decision D101 in `specs/001-ai-dietitian-app/decisions.md`, which lists the seven fixes in order and what is kept as it is. Do them in D101's order; each one: **first reproduce the attack as a failing database or function test** (`supabase/tests/`, in the style of `rls.test.ts` and `supabase/tests/functions/*.test.ts`), then fix, then see the test pass. Database changes go into a new migration `supabase/migrations/0013_security.sql` (never edit an applied migration); function changes in `supabase/functions/`; the auth setting in `supabase/config.toml`. Look up Supabase's current documentation for the auth part (Context7 or the web): how to refuse password sign-up while e-mail code sign-in keeps creating users (a setting, or a "before user created" auth hook), and prove on the local stack that the attack of finding 1 no longer gives a session or a password into a later code user. Ask nothing back: where D101 leaves a detail open, take the simplest choice that closes the hole and write it in your notes.

### Files you own
`supabase/config.toml` (auth and the plates bucket only), `supabase/migrations/0013_security.sql`, `supabase/functions/account/`, `meal-advice/`, `weigh-in/`, `review/`, `_shared/guard.ts` and what the cap needs in `_shared/`, their tests, `supabase/tests/`, your notes. No app code under `mobile/` unless a test proves the app breaks (then say so and stop).

### Checks
`bash scripts/check.sh --db` ends with "all checks passed" (it resets the local database: after it, refresh the weather with `curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"`, and restart the functions if `config.toml` changed). The app still signs in by e-mail code on the simulator "iPhone 17e" (`e2e/README.md`).

### Report
Finish your notes with: each fix, the test that failed before and passes now, the summary lines of the check, and anything left open.

### Running beside another builder (added by the architect)
Package f41 uses the same local stack, Metro and an Android emulator at the same time. Therefore: **do not reset the database and do not stop, start or restart the stack or the functions.** Apply your migration with `supabase migration up` (it applies new migrations without a reset). For `config.toml`'s auth change, which needs a restart of the stack to take effect: write the change and its test, run every other test, and write in your notes exactly which test proves the auth fix; the architect restarts the stack, runs `bash scripts/check.sh --db` and that test after f41 has finished. Run `bash scripts/check.sh` without `--db`. Create test users with unique e-mails (`f40-…@example.com`) and leave the existing users alone.
