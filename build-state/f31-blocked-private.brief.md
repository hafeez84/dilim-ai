You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f31-blocked-private.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: a blocked person can no longer learn of the block (decision D93)

`public.blocked_between(p_user uuid)` (in `supabase/migrations/0010_community.sql`, read its comments and the function) tells the caller whether they blocked `p_user` or `p_user` blocked them. The row-level security policies of `posts` and `comments` call it, which is why `authenticated` may execute it. But because it is in the schema `public`, the API serves it: a signed-in user who was blocked can call `rpc('blocked_between', { p_user: <the blocker> })` and read `true`. Board 97 promises the block is not shown to the blocked person (the `blocks` table already hides the row from them).

The fix (decision D93): move the function into a new schema `private`, which the API does not serve (`supabase/config.toml` serves `public` and `graphql_public` only). The policies refer to the function itself, not to its name, so they keep working unchanged.

### What to write
1. `supabase/migrations/0012_private.sql`, in the style of the other migrations (a header comment saying what and why in a few lines, then the statements):
   - create the schema `private`; revoke everything on it from `public` and `anon`; grant `usage` on it to `authenticated` and `service_role` (the policies run with the caller's rights and need it);
   - `alter function public.blocked_between(uuid) set schema private;`
   - nothing else. Do not rewrite the policies, do not touch `0010_community.sql` (a migration that has run is never edited).
   - Then search the whole `supabase/` folder and `mobile/` for any other use of `blocked_between` by name (a SQL function body, a view, app code) and say in your notes what you found. A SQL function whose body names `public.blocked_between` would break: if there is one, stop and report instead of fixing it.
2. `supabase/tests/rls.test.ts`, the test `groups: members, posts, comments, likes, blocks, reports, public_profiles`:
   - In the step that checks what `anon` may not do, `blocked_between` is in the list of calls expected to answer `permission denied for function blocked_between`. Take it out of that list (the API no longer knows the function, so the message is different) and add instead, in the same step or a new small one, that `anon.rpc("blocked_between", …)` returns an error and no data.
   - In the step `blocks: hide the blocked person's posts and comments, and the blocker's from them`, right after the line `"M does not see the block"`: assert that M (the blocked person), calling `m.db.rpc("blocked_between", { p_user: o.id })`, gets an error and no `true`; and the same for O calling it about M. Write the assertion so that it fails today: run the test once **before** you write the migration file is not possible for you (see below), so instead reason it out and write in your notes why the assertion would fail against the old database (the old function answered `true`).
   - Keep the test file's formatting: `deno fmt --config supabase/functions/deno.json supabase/tests/rls.test.ts` only if the file was formatted that way before (check with `--check` first; if `--check` already fails on the untouched file, do not format it).
3. Nothing else: no app code, no other migration, no documents.

### What you may not do
You may not reset the database (`supabase db reset` is denied to you) and you may not run the database tests (they need a reset to load your migration). The architect resets the database and runs `bash scripts/check.sh --db` on your work. What you can run: `deno check --config supabase/functions/deno.json supabase/tests/rls.test.ts` (it must pass) and `deno lint --config supabase/functions/deno.json supabase/tests/rls.test.ts`.

Other builders are working at the same time on files under `design/` and `mobile/`: touch none of them.

### Report
Finish your notes with: the files you changed, the full text of the migration, what the search for other uses found, the output of `deno check` and `deno lint`, and why the new assertions would fail against the old function.
