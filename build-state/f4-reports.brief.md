You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first, simplest thing that works, no commits). Keep notes in `build-state/f4-reports.md` as you go.

## Your work package: a report must outlive the content it is about

Story 12 (groups). Today a report in `public.reports` is deleted together with the post or comment it is about (`on delete cascade`), so an author can make a report vanish by deleting the reported post. Decision D81 asks for the opposite: the report stays, with a copy of what was reported.

You own exactly two files: `supabase/migrations/0010_community.sql` (only the `reports` section and the function `export_user` at the end) and `supabase/tests/rls.test.ts` (only the test named "groups: members, posts, comments, likes, blocks, reports, public_profiles" near the end of the file). Touch nothing else. The migration is not deployed anywhere, so you edit it in place; do not add a new migration file.

Read first: the whole of `supabase/migrations/0010_community.sql` (its comments explain the style: every table has a comment block, constraints are named, functions have `set search_path = ''` and fully qualified names), and the groups test in `supabase/tests/rls.test.ts` (how users X, O and M are made, the helper that expects an error code, and the existing steps about reports, export and account deletion).

### The behaviour wanted

1. A report keeps three more facts, all set by the database and never by the session: `kind` (`post` or `comment`), `author_id` (who wrote the reported content) and `body` (a copy of the reported text at the moment of the report). A session still inserts only `reporter_id`, `post_id`, `comment_id`, `reason` (keep the column grant exactly as it is); a `before insert` trigger fills the three from the post or the comment. The trigger runs with the caller's rights, so it can only read content the reporter can read.
2. At insert, exactly one of `post_id` and `comment_id` must be given; both or neither is refused with a check violation (SQLSTATE 23514), as the existing steps expect. After that, deleting the post or the comment sets the report's `post_id` or `comment_id` to null (`on delete set null`) and the report stays, with its `kind`, `author_id` and `body`.
3. "Once per reporter and target" must still hold while the target exists, and two reports by the same reporter whose targets were both deleted must not collide. (The current constraint `reports_once unique nulls not distinct (reporter_id, post_id, comment_id)` would collide: replace it with something that does not, for example two partial unique indexes.)
4. When the author of the reported content deletes their account, the reports about their content are deleted (`author_id` references `auth.users` with `on delete cascade`). When the reporter deletes their account, their reports are deleted as today.
5. A session still can never read, update or delete a report, and the insert policy "report what one reads" stays as it is. A report of content the reporter cannot read must still be refused by row-level security (SQLSTATE 42501), not by a not-null error: check the order in which Postgres applies `before` triggers, `with check` policies and constraints, and say in your notes why your design gives 42501.
6. `export_user` puts a user's own reports into their export. The copy of another person's text does not belong there: for the table `reports` only, each exported row leaves out the keys `author_id` and `body`. Every other table is exported as today.
7. Update the comment block above `create table public.reports` so it describes the new behaviour (it currently ends with "A report goes with the content it is about.").

### Tests first

In the groups test of `supabase/tests/rls.test.ts`, add steps and watch them fail before you change the SQL (run the test, note the failures in your notes file):
- a report of a post stores `kind` "post", the author's id and the post's text (read it back with the service-role client `admin`);
- the same for a comment;
- after the author deletes the reported post, the report still exists with `post_id` null and the same `body`;
- a second report by the same reporter, on another post that is then also deleted, does not fail and both reports exist;
- a session cannot set `kind`, `author_id` or `body` itself (an insert that names one of them is refused);
- the export of the reporter contains their reports without the keys `author_id` and `body`;
- after the reported author's account is deleted, the reports about their content are gone.
Keep every existing step passing; change an existing expectation only where this new behaviour requires it, and list each such change in your notes.

### How to run

The local database is running. Apply your migration by resetting the database: `supabase db reset` from the project root (you are the only builder using the database now), then run the weather refresh once: `curl -s -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"`.

Checks, with the real last lines pasted into your notes:
- `supabase db reset` finishes without an error
- `supabase db lint`
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/rls.test.ts`
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/account.test.ts supabase/tests/fixtures.test.ts`
- `deno fmt --check --config supabase/functions/deno.json supabase/tests/rls.test.ts` (format only that file, only with this config; never run a plain `deno fmt` from the project root)

### Report

Finish `build-state/f4-reports.md` with: what you changed in each file, each existing expectation you had to change and why, the output of each check, and anything you were unsure of. If something in this brief cannot be done as written, stop and say exactly why instead of working around it.
