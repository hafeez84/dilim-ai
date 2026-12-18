# s12-database: story 12 (groups) database, task T151

Owner of: supabase/migrations/0010_community.sql, supabase/tests/rls.test.ts (story 12 steps,
own Deno.test "groups ..."), supabase/tests/fixtures/reference.ts (option `groups`),
supabase/tests/fixtures.test.ts (its test), this file.

## Done
- read brief, decisions, data-model, spec US12, boards 67 68 69 82 95-98, migrations, rls.test.ts

## Now
- writing the groups steps in rls.test.ts (tests first), then 0010_community.sql

## Left
- tests first (rls.test.ts steps) -> see them fail -> 0010_community.sql -> green
- mutation checks (weaken a policy in the running db with docker exec psql, see its step fail)
- "migration final" message to architect (SendMessage) with shapes + needed change in
  supabase/tests/functions/account.test.ts (ownerOf: groups owner_id, reports reporter_id,
  blocks blocker_id)
- fixture option `groups` + test
- checks: supabase db reset (+ weather refresh curl); supabase db lint;
  deno test -A --config supabase/functions/deno.json supabase/tests/; (cd supabase/functions && deno check .)

## Decisions (where the documents are silent)
- tables as data-model; insert column grants only (no client id/created_at: no future-dated
  posts pinned on top); no update on posts, comments, likes, members, blocks, reports
- groups: is_private default true; public = not is_private and owner_id null (4 rows from board
  67, created by the migration); invite_token = 32 hex from gen_random_uuid (122 random bits),
  only on private groups, readable by members and owner (RLS), never set by a session
- owner may rename (name, description) and delete; renewing the token: not built (no board)
- owner becomes a member by trigger; a private group is joined only through join_group(token)
  (security definer: inserts the caller's membership, returns group id or null)
- limits: 10 private groups owned per user; name 1-40, description null or 1-100; report reason
  from board 96's five (harmful_advice, harassment, spam, inappropriate, other); one report per
  user and post/comment (unique nulls not distinct)
- visibility: a group's posts, comments, likes are seen while the viewer AND the author are
  current members (a member who leaves takes their content out of view; it comes back if they
  rejoin; nothing is deleted), minus blocks in either direction (board 97: mutual)
- blocks: only of someone who shares a group with the blocker; the blocked never sees the row
- public_profiles: name, streak, lost_kg for people sharing a group (lost_kg only when
  hide_weight_in_groups is false) = first plan's start weight - latest weigh-in (badges' start);
  names also for people the caller blocked (board 98), without stats
- account deletion: posts, comments, likes, memberships, blocks, reports cascade; a private group
  the user owned stays for its members with owner_id null (nobody can rename or delete it)
- export: groups (owner_id) and user_id tables automatic; export_user replaced to also take
  reporter_id and blocker_id (reports and blocks)

## Conflicts to report
- board 68 draws a picture in Elif's post; data-model posts have no photo and the composer has
  no photo button: the fixture has text only
- supabase/tests/functions/account.test.ts ownerOf() maps every exported table but profiles and
  foods to user_id: groups/reports/blocks make its export step fail until it is extended
