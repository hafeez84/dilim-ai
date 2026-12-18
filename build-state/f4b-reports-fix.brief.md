You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. This is a follow-up to the package whose notes are in `build-state/f4-reports.md` (read them): the reports of story 12 must outlive the content they are about. Append to that notes file; do not start a new one.

## What the architect found when running your work

You could not reset the database (that permission is denied to builders on purpose), so the architect did: `supabase db reset` passes, and then your own new step fails:

```
reports: deleting the reported content keeps the report and its copy ... FAILED
  supabase/tests/rls.test.ts:2356  AssertionError: Values are not equal: the reported post
```

and five later steps of the groups test fail because of it (they count posts and comments that should have been deleted by then).

The cause is in `supabase/migrations/0010_community.sql`, in the `reports` table: the foreign keys now say `on delete set null`, but the table still carries the check `reports_one_target check (num_nonnulls(post_id, comment_id) = 1)`. When a reported post is deleted, Postgres sets the report's `post_id` to null, the check then sees no target, and the whole delete of the post is refused. So today a reported post cannot be deleted at all.

## The change

1. In `supabase/migrations/0010_community.sql`, `reports` section only: the table-level rule must allow a report whose target is gone, while a row can still never point at a post and a comment at once. "Exactly one target at insert" is already enforced by your trigger `reports_copy_target`; keep that. Adjust the constraint and the comment block above the table so both say what is true now.
2. Read the six failing steps in `supabase/tests/rls.test.ts` (the groups test) and decide for each whether the SQL change alone repairs it. Do not weaken or remove an assertion. If one of your own new steps asserts something that cannot be true (for example it expects a deleted row to be readable), correct that step and say so in the notes.
3. Nothing else: no other file, no other section of the migration.

## You cannot run the database tests yourself

`supabase db reset` is denied to you and the running database still has the old `reports` table, so `rls.test.ts` cannot pass on your side. Do not try another way to change the running database. Do these instead and paste the real last lines into the notes:
- `deno check --config supabase/functions/deno.json supabase/tests/rls.test.ts`
- `deno fmt --check --config supabase/functions/deno.json supabase/tests/rls.test.ts`
- read your SQL once more from top to bottom of the `reports` section and write down, in the notes, what happens step by step when (a) a reported post is deleted, (b) the same reporter reports two posts and both are deleted, (c) a session inserts a report with both ids, (d) with neither.

The architect resets the database and runs the tests after you stop.
