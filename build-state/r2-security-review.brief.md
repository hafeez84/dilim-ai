You are a security reviewer in the Dilim AI build harness. Project root: this folder. **You change no file** except your notes, `build-state/r2-security-review.md`. Other builders work in the same folder at the same time.

## Your work package: who can read and write what (the database's policies and the server functions)

Dilim AI keeps health data (weight, meals, health conditions, plate photos, chats with the AI dietitian) in Supabase: Postgres with row-level security, Storage, and Deno Edge Functions under `supabase/functions/`. The app talks to the database directly with the user's session for most reads and simple writes, and to the functions for anything that costs money or needs the rules. Read first: `CLAUDE.md`, `.specify/memory/constitution.md`, `specs/001-ai-dietitian-app/data-model.md`, `contracts/api.md`, and decisions D81, D90 to D99 in `specs/001-ai-dietitian-app/decisions.md`.

Read every migration in `supabase/migrations/` and every function in `supabase/functions/` (with `_shared/`). Look for:
- a table without row-level security, or a policy that lets a signed-in user read or change another user's rows (check `using` and `with check` separately; update policies that let a user move a row to another user or change a column that should be the server's: plan numbers, subscription state, usage counters, the AI call log, `changes_used`, trial dates);
- columns the client can write that the rules or the server must own (compare the grants: `grant update (…)` versus a whole-table grant);
- `security definer` functions without `set search_path`, or that trust a parameter they should take from `auth.uid()`; functions exposed through the API (`public` schema) that should not be (D93 moved one to `private`);
- Storage buckets and their policies (plate photos: who can read another user's photo, guessable paths);
- functions that take a user id from the body instead of the token, skip the subscription or consent check, or let one user spend another's daily AI limit; the cron or service-role paths (`local-dev-cron-secret` is the local value of a secret: check that the code reads it from the environment and compares it safely); CORS; error messages that leak other users' data;
- the development switches `AI_STUB`, `DEV_PURCHASES`, `WEATHER_STUB`: whether anything would make them active on a deployed project by default (they must never be set there), and whether a request can turn them on;
- account deletion: does it remove everything of the user, in every table and in Storage.

For every finding: file and line, what an attacker (another signed-in user, a signed-out caller, a blocked group member) can do, the exact request or SQL that shows it, and how sure you are. **Prove what you can** on the local stack, read-only or with throwaway users you create yourself: the database tests in `supabase/tests/` show how to make users and call the API (`supabase/tests/rls.test.ts`); you may write a scratch test outside the repository (in `/tmp`) and run it with `deno test -A --config supabase/functions/deno.json /tmp/…`. Do not change the data of existing users, do not reset the database, do not call anything outside this machine. Ignore findings that only matter for a hosted deployment's dashboard settings unless the repository's `supabase/config.toml` sets them wrongly.

### Report
End `build-state/r2-security-review.md` with the findings ranked most serious first (proved / traced / suspicion), then one line per migration and function read.
