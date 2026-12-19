# r3: review of the security changes of f40 and f42 (D101, D104, D105)

Read: `git diff 7231f41 HEAD -- supabase/`. Ran (read-only, tests clean up): security.test.ts (8 steps ok, so the
password hook is live), guard.test.ts, guarantee.test.ts, weigh-in.test.ts (all ok). Nothing was written or committed.

## Findings, most serious first

1. mobile/src/lib/purchases.ts:355-360 vs supabase/functions/account/handler.ts:184-190 and 232-258 (certain).
   The app's guarantee screen computes the standing from `local_date` alone ("exactly as the server's claim computes
   it, D70"); the server now drops meals and weigh-ins not written within [day-1, day+2) UTC. The two can disagree.
   Case: a user on a flight or abroad without data for 3 days: a queued plate (mobile/src/lib/offlineQueue.ts,
   scanFlow.ts:293 takes local_date from takenAt, created_at is the flush time) is flushed on D+3, or a health-import
   weigh-in of Monday arrives on Thursday (health.ts:102, created_at = sync time). The screen shows "claimable"; the
   claim returns 400 `invalid`. The honest user loses logged days or the week's weigh-in, and no screen says why.
   Fix direction: apply the same filter in the app (select created_at) and widen or drop the window for queue/health
   rows (e.g. a `source` check), or take the real time of the record from `eaten_at`.

2. supabase/functions/account/handler.ts:187-190 (likely) with health import (mobile/src/lib/health.ts:83-102).
   Health weigh-ins of earlier days are inserted when the app is opened, with created_at = now. After 2 UTC days
   without opening the app the week's only weigh-in no longer counts, so "a weigh-in every week" fails for a user who
   did weigh. Same mechanism as 1, for the real HealthKit/Health Connect provider (still dev only).

3. supabase/migrations/0013_security.sql:44-55 (group_profile, `not exists blocks where blocker = p.id and blocked = auth.uid()`)
   (likely, low). If A blocks B and B then blocks A, B's `blocked_users` row for A (view 0010:511, left join lateral
   group_profile) has a null display_name, and A's row for B too: neither can tell whom they blocked, so cannot unblock
   by name. The hidden rule should not apply to the caller's own blocked list (check `p.id` against the caller's blocks
   first). Not verified in the app how a null name is drawn on board 98.

4. mobile/app/scan/limit.tsx:25 and mobile/src/lib/foods.ts:258 (certain, text only).
   `daily_limit` now also comes from barcode (200) and the free-plate cap (3). A barcode scan over 200 opens the plate
   screen "Günde en fazla 200 tabak inceleyebiliyoruz"; the text also says "yarın" while the window is a rolling 24 h.
   Support and export show the generic failure instead (profile/support.tsx:35, privacy.tsx:71): not wrong, not helpful.

5. supabase/functions/_shared/claude.ts:94-96 with 0013_security.sql:98-107 (release_ai_reservation) (likely, small).
   (a) A reservation that no call replaces (scan_cache hit in meal-advice/handler.ts:255, menu `change`/`rebuild` that
   fails `claim`, an error after checkBeforeAi) counts for 5 minutes; release then deletes the OLDEST reservation, so a
   stale one is removed and the live one stays and counts next to its ai_calls row for up to 5 more minutes. Worst case
   a user near the cap is refused up to 5 minutes early. (b) Chat writes up to 6 rows per message but reserves once: the
   extra rows release other in-flight reservations of the same user and route, so two parallel chats can exceed the cap
   by one. Neither is a real hole.

6. supabase/functions/_shared/config.ts:21-23 and menu/handler.ts:650-806 (likely, behaviour not new).
   The cap counts rows, not requests: menu cap 5 per rolling 24 h, one generation is 1 to 2 rows (settle asks twice
   when invalid), a weigh-in that changes the plan starts `rebuild` (weigh-in/handler.ts, `call("menu", rebuild)`),
   a dislike with a new dish and each change are one to two more. Case: weekly weigh-in with new target (2) + first
   menu (1-2) + two changes (2-4) hits 5 and the third of the three weekly changes answers `daily_limit`. The same for
   chat: 100 rows is about 17 messages when each uses tools (MAX_TOOL_ROUNDS 5 gives 6 rows). `review` now has cap 5
   for users (config.ts:23); a review that fails the usableReview check five times (each failure is a row) blocks the
   user's own retries for 24 h. Cron reviews do not check the cap.

7. supabase/functions/weigh-in/handler.ts:127-129 and 0014_security_rest.sql:20 (likely for the story-day walks only).
   Dates later than server today +1 are refused by handler and RLS. The harness replays "story day 28 December 2026",
   today is 19 December 2026: app walks (f43, app-eval) that weigh in or sync health on the story day now get 400 /
   an RLS error (health sync fails silently and retries at every start) until 27 December. The function tests inject
   `now`; the app walks cannot. A phone whose clock is a week ahead cannot weigh in either (generic `invalid`).

8. supabase/functions/account/handler.ts:187-190 (suspicion, design). The window is three UTC days wide, so a user who
   wants to fake 24 days of logs needs one fake session every 3 days instead of one in the end. It raises the cost
   only; manual entries are free text anyway.

9. supabase/functions/account/handler.ts:124-142 removeFolder (suspicion, low). After 20 rounds it returns without
   error even if files remain, so account deletion can report success with files left (needs more than 20x1000 entries
   or a listing that never empties).

10. config.toml:229 (suspicion). The real flow "new address -> signInWithOtp -> confirmation mail -> verifyOtp type
    email" with enable_confirmations = true is not covered: tests create users with generateLink/createUser. GoTrue
    accepts type email for confirmation tokens as far as I know; one manual run of the app's sendEmailCode and
    verifyEmailCode for a fresh address would settle it. Also the attacker's sign-up now sends the victim an unwanted
    code mail (limited by email_sent).

## Checked and found fine
- Advisory-lock keys: hashtextextended(uuid || route/action); routes and actions are different words, uuids fixed
  length, no other advisory locks in the code. Both functions: security definer + search_path '' (rate/reserve), grants
  to service_role only, revoked from public/anon/authenticated; tables RLS on without policy.
- Password: nothing in mobile/, scripts/, supabase/tests uses signInWithPassword or signUp except security.test.ts
  step 1; tests use createUser(email_confirm) + generateLink + verifyOtp type email. The reject hook works locally.
- Weigh-ins: onboarding_complete and the weigh_in function run as service role (no RLS, upsert keeps created_at); the
  app updates weigh_ins nowhere; only health.ts inserts directly. exercise_logs check: the app offers 15 to 60 minutes,
  max factor 11.5 x 300 kg x 60 / 60 = 3450 kcal < 5000 and under 60 per minute: fine. The existing app inserts pass.
- Guarantee window for late-night users and other time zones: the window is [D-1 00:00Z, D+2 00:00Z), enough for
  UTC-12 to UTC+14 logging on the day itself.

## Files read
supabase/config.toml (diff and 215-310), supabase/templates/magic_link.html, migrations 0001 (weigh_ins, onboarding),
0005 (weigh_in, first stays), 0006 (exercise_logs), 0010 (group_profile and views), 0013, 0014, functions/_shared/
claude.ts, config.ts, guard.ts, rules.ts (exerciseKcal, factors), functions/account/handler.ts, barcode, menu,
weigh-in, review, meal-advice handlers (relevant parts), tests security.test.ts, rls.test.ts diff, guarantee,
weigh-in, account, reference.ts diffs; mobile src/lib/offlineQueue.ts, scanFlow.ts, logging.ts, foods.ts, health.ts,
auth.ts, purchases.ts, api.ts, app/scan/limit.tsx, app/scan/barcode.tsx, app/profile/support.tsx, privacy.tsx,
app/exercise.tsx, i18n/tr/scan.json.
