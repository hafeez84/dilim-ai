# f31 blocked-private (D93)

## Status
- done (code/tests written; db reset + db tests NOT run per instructions)

## What I did
- Read: AGENTS.md, .claude/agents/builder.md, 0010_community.sql, 0011_health.sql (style), 0008_privacy.sql (style), config.toml (API exposes only public+graphql_public), rls.test.ts (blocked_between + blocks/group anon sections).
- Searched for `blocked_between` across `supabase/` and `mobile/`.
- Added migration `supabase/migrations/0012_private.sql` (move function to private schema).
- Updated `supabase/tests/rls.test.ts`: removed blocked_between from the anon "permission denied for function X" list, added anon rpc check (error + no data); added M/O rpc assertions in the blocks step right after "M does not see the block".
- Confirmed original rls.test.ts was deno-fmt clean before edits (`git show HEAD:... | deno fmt --check ...` passed). After edits, fmt --check still passes.
- Ran deno check and deno lint (both pass).

## Files changed
- `supabase/migrations/0012_private.sql` (new)
- `supabase/tests/rls.test.ts` (modified)
- `build-state/f31-blocked-private.md` (this file)

## Full text of the migration (`supabase/migrations/0012_private.sql`)
```sql
-- 0012_private: move blocked_between out of the API-exposed public schema (D93). The function
-- tells the caller whether they blocked a user or were blocked by them; the posts/comments RLS
-- policies call it, so authenticated must be able to execute it, but it must not be callable as an
-- RPC (a blocked person could learn they are blocked, which board 97 forbids). The API serves only
-- public and graphql_public (config.toml), so a private schema is invisible to it. The policies
-- reference the function by OID, not by name, so they keep working after the move.

create schema private;

revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated;
grant usage on schema private to service_role;

alter function public.blocked_between(uuid) set schema private;
```

## Search for other uses of `blocked_between` (supabase/ and mobile/)
Command: `grep -rn "blocked_between" supabase/ mobile/`

Hits (only these):
- `supabase/migrations/0010_community.sql:17` — comment mentioning it (not executable).
- `supabase/migrations/0010_community.sql:176` — `create function public.blocked_between(p_user uuid)` (definition; migration already ran, not edited).
- `supabase/migrations/0010_community.sql:190` — `revoke execute on function public.blocked_between from public, anon;` (already ran).
- `supabase/migrations/0010_community.sql:191` — `grant execute on function public.blocked_between to authenticated, service_role;` (already ran).
- `supabase/migrations/0010_community.sql:209` — posts RLS policy uses `public.blocked_between(user_id)` (qualified name in policy body).
- `supabase/migrations/0010_community.sql:239` — comments RLS policy uses `public.blocked_between(user_id)` (qualified name in policy body).
- `supabase/tests/rls.test.ts:2805` — anon denial list (updated by this change).

No hits in `mobile/`. No other SQL function body, view, or trigger references `blocked_between` by name outside 0010 and the test. In particular there is no other function whose body calls `public.blocked_between(...)` that would break when the name moves; the only name-based call sites are the two RLS policies in 0010, which (per D93 / task) bind to the function OID at creation time so `ALTER FUNCTION ... SET SCHEMA private` keeps them working. I did not edit 0010_community.sql.

## Why the new M/O assertions would fail against the old (pre-migration) function
Location: `rls.test.ts`, step "blocks: hide the blocked person's posts and comments, and the blocker's from them", right after `"M does not see the block"`.

At that point in the test, O has just blocked M (`block(o.db, o.id, m.id)` succeeded) and the test has confirmed "M does not see the block" (M cannot read the blocks row). Against the OLD database the function `public.blocked_between(uuid)` still exists in the API-exposed `public` schema, is executable by `authenticated`, and its body returns `true` when either `(blocker_id = caller AND blocked_id = p_user)` or the reverse holds.

So:
- `m.db.rpc("blocked_between", { p_user: o.id })` (M is the blocked person asking about O) resolves to the public function, executes as M, finds the row (O blocked M), and returns `{ data: true, error: null }`.
- The new assertion `assert(mSeesBlock.error, "M blocked_between: expected an error (not exposed)")` fails because `error` is null.
- Even if it didn't, `assert(mSeesBlock.data !== true, ...)` would also fail because `data` is `true` — i.e. the old function reveals the block.
- Symmetrically `o.db.rpc("blocked_between", { p_user: m.id })` returns `{ data: true, error: null }` today and fails the same assertion.

After the migration moves the function to schema `private` (not in config.toml `schemas`), PostgREST no longer exposes it; the RPC call returns an error and no data, so both assertions pass and the blocked person cannot learn of the block.

Note (anon case): the anon assertion added in place of the old "permission denied for function blocked_between" message check (`assert(blockedRpc.error)` + `assertEquals(blockedRpc.data, null)`) would PASS against the old DB too, because anon already got a permission-denied error with null data. The change is required because the error *message* differs once the function is no longer in the exposed schema; the instruction only required the M/O assertions to be written to fail today.

## Command outputs

### `deno check --config supabase/functions/deno.json supabase/tests/rls.test.ts`
```
Check supabase/tests/rls.test.ts
```
(exit 0)

### `deno lint --config supabase/functions/deno.json supabase/tests/rls.test.ts`
```
Checked 1 file
```
(exit 0)

### `deno fmt --check --config supabase/functions/deno.json supabase/tests/rls.test.ts` (after edits)
```
Checked 1 file
```
(exit 0)

## Not done / cannot verify (by instruction)
- Did NOT run `supabase db reset` (denied).
- Did NOT run database tests (`bash scripts/check.sh --db` / rls tests) — they require reset to load migration 0012. Architect will run them.
- Did not touch 0010_community.sql, no app code, no other migration, no documents, no design/, no mobile/.

## Risk / watchout for architect
- Policies in 0010 call `public.blocked_between(...)` by name in source but bind by OID in DB; after `ALTER FUNCTION ... SET SCHEMA private` the OID is unchanged so policies remain valid. This is the intended D93 mechanism.
- If any other environment has a SQL object (view/function) outside these two migrations that names `public.blocked_between` literally and is re-created from source, it would break — search found none in this repo.
