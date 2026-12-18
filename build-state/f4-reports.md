# f4-reports — a report must outlive the content it is about

Files owned: `supabase/migrations/0010_community.sql` (reports section + `export_user` only),
`supabase/tests/rls.test.ts` (only the groups test).

## Done

- Read AGENTS.md, builder brief, CLAUDE.md, HARNESS.md, decisions.md (D81), the whole migration
  and the groups test.
- Added the new steps to the groups test first, ran them against the old schema, saw all five fail.
- Edited the reports section and `export_user` in `0010_community.sql`.
- Confirmed the Postgres insert order from `REL_17_STABLE/src/backend/executor/nodeModifyTable.c`
  (`ExecInsert`): BEFORE ROW INSERT triggers → RLS `WITH CHECK` → constraints → heap insert.

## BLOCKER — cannot finish verification as written

`supabase db reset` is rejected by this repo's `opencode.json`:

```
{ "action": "shell", "resource": "supabase db reset *", "effect": "deny" }
```

Both literal `supabase db reset` and a piped form were rejected:

```
{"error":{"type":"permission.rejected","message":"Permission denied: shell","content":[]}}
```

The non-interactive run cannot ask for an override (the question tool is unavailable here). I did
not work around the denial (no `psql` DDL, no alternate CLI form, no new migration). The local DB
still has the **old** `reports` schema, so the edited migration has never been applied: the new DB
behaviour is written but **unverified**; the rls test still fails for that reason. The architect
must grant the reset permission (or run `supabase db reset`, the weather refresh and the checks)
before this package can be accepted. The weather refresh was not run because the brief ties it to
that reset.

## Files changed

### `supabase/tests/rls.test.ts` (groups test only)

- Three locals (`reportedPost`, `otherReportedPost`, `reportedComment`) for posts by O reported by
  M, including a comment on the first post.
- New step `reports: the database copies the kind, author and text of what was reported`: inserts
  the two posts and the comment, M reports all three, service-role `admin` reads back
  `kind`, `author_id`, `body` and the target ids.
- New step `reports: deleting the reported content keeps the report and its copy`: O deletes both
  posts; `admin` still finds all three reports with both target ids null, the original bodies and
  no unique collision.
- New step `reports: a session cannot write the database's own columns`: M's inserts naming
  `kind`, `author_id` or `body` all expect `42501`.
- `export_user` step: added M's three reports and an exact key check on every exported report row
  for M and X (`author_id` and `body` absent). Existing `forO` and `forX` reason expectations
  unchanged.
- Account-deletion step: added `reports.author_id` to O's owned columns, asserted the two reports
  about M's content survive O's deletion, then added `reports.reporter_id` and
  `reports.author_id` to the M/X deletion loops. Only the assertion labels changed from `table`
  to `${table}.${column}`; no existing assertion was removed or weakened.
- Formatted with `deno fmt --config supabase/functions/deno.json supabase/tests/rls.test.ts`.

### `supabase/migrations/0010_community.sql` (reports section + `export_user` only)

- Comment block rewritten: report outlives its content, copy written by a caller-rights before
  trigger, target ids nulled on delete, author's account deletion removes reports about them.
- `post_id`/`comment_id`: `on delete set null`. New columns `kind text` (`post`/`comment`),
  `author_id uuid` → `auth.users on delete cascade`, `body text` (1..500). Named check
  `reports_one_target` kept; `reports_once unique nulls not distinct` replaced by two partial
  unique indexes `(reporter_id, post_id) where post_id is not null` and
  `(reporter_id, comment_id) where comment_id is not null`, so null targets do not collide.
- Indexes on `post_id`, `comment_id`, `author_id`.
- `reports_copy_target()` before-insert trigger, `set search_path = ''`, fully qualified names,
  caller's rights (no `security definer`): refuses both/neither target with `check_violation`
  (23514), reads the post or comment as the caller, sets `kind`/`author_id`/`body`, and raises
  `insufficient_privilege` (42501) if the target is not readable.
- Insert policy, `revoke`, and the column grant `insert (reporter_id, post_id, comment_id, reason)`
  left exactly as they were; a session never reads, updates or deletes a report.
- `export_user`: for table `reports` only, each row is `to_jsonb(r) - 'author_id' - 'body'`;
  every other table uses `to_jsonb(r)` as before. Comment above the function updated.

## Existing expectations changed

None. Every existing assertion in the groups test is unchanged. The export and account-deletion
steps gained assertions; the report step, REJECTS list (`23514` for both/neither, `23505` for a
repeated target) and `DENIED` checks (`O reports as X`, `M reports a post of a group M is not in`)
were left as they were.

## Why 42501, not 23502

`ExecInsert` fires the BEFORE trigger before RLS `WITH CHECK` and before `ExecConstraints`. The
trigger reads the target with the caller's rights; an unreadable post/comment therefore returns no
row and the trigger raises `insufficient_privilege` (42501) before any not-null check. If the
target is readable but the reporter is wrong, the unchanged insert policy rejects it with 42501,
also before constraints. Both/neither target is a deliberate `check_violation` (23514) from the
same trigger, so the copy columns can never be null at constraint time.

## Checks (real output)

- `supabase db reset` — denied, see BLOCKER above. `weather-refresh` not run.
- `supabase db lint` (old DB, migration not applied), last lines:

```
No schema errors found
{"results":[],"message":"db lint","target":{"kind":"local","host":"127.0.0.1","port":54322}}
```

- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/rls.test.ts`,
  last lines:

```
FAILED | 1 passed (212 steps) | 1 failed (5 steps) (3s)
error: Test failed
```

  The five failing steps are exactly the new/changed ones; the cause is that the local DB still
  lacks `kind`, `author_id`, `body` and the changed FKs. This is the unchanged tests-first failure,
  not a failure of the edited SQL.
- Tests-first (same command with `--filter "groups:"`, before the SQL edit), last lines:

```
FAILED | 0 passed (34 steps) | 1 failed (5 steps) | 1 filtered out (1s)
error: Test failed
```

- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/account.test.ts supabase/tests/fixtures.test.ts`, last lines:

```
ok | 11 passed (10 steps) | 0 failed (7s)
```

- `deno fmt --check --config supabase/functions/deno.json supabase/tests/rls.test.ts`:

```
Checked 1 file
```

## Unsure / needs review

- Not verified: that `supabase db reset` applies the edited migration cleanly, that the new steps
  pass, and that `supabase db lint` is clean on the **new** schema. No check above proves the SQL.
- `kind` is `text` with a check constraint, matching the existing `reason` style, rather than an
  enum; `body` allows 500 characters (the posts' maximum) although comments are capped at 300.
- Two extra non-unique indexes (`reports_post`, `reports_comment`) were added for the `on delete
  set null` lookups; they are small and match the migration's indexing style, but were not linted
  against the new schema.
