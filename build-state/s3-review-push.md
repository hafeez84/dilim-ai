# s3-review-push (T064, T075, T077)

## Done
- _shared/reviewNotes.ts + test (10 pass): planNotes, storedKey, sheetForModel
- _shared/push.ts + test (5 pass): expoSender (batches 100, Bearer token, DeviceNotRegistered), pushSender (no token: sends nothing, D38), recordingSender
- _shared/prompts/review.ts: REVIEW_TASK, reviewMessage
- push-jobs/handler.ts + index.ts: nudgeDue, nudge job, createHandler({send, now, only})

- 0003 final (architect): push-jobs.test.ts 2 tests/7 steps pass; review.test.ts 10 steps pass (hand-made sheets via sheetOf)
- review/handler.ts + index.ts (sheetOf default = placeholder until stats.ts)
- config.toml: [functions.review], [functions.push-jobs] verify_jwt=false
- push-jobs uses templates.ts nudgeMessage(lang, display_name) (chat builder's)

- stats.ts appeared: reviewNotes/prompt use its Evidence/StatsSheet; review default sheetOf = loadStats
- review.test.ts step "with the real statistics" written (history fixture, loadStats to 2026-12-28)

## Now
- waiting for the architect's word that stats.ts is final, then run that step + full checks

## Left
- run full checks after stats final
- HTTP run (only if a serve process runs; do not start one)

## Decisions
- action notes stored under key `action_<pattern key>` (unique (user_id,key) active)
- retire = hard delete (user deletion keeps the row with deleted_at; that is the 30-day block)
- pattern text: no digits; action text may have digits (board 26: "15 dakika")
- max 8 = pattern+action notes; preferences never touched; model notes first, then old kept newest first
- nudge record = chat_messages template 'nudge' (no new field); since = last meal date or created_at date
- nudge due: >2 days silent; 0 unanswered -> yes; <3 -> last nudge >=2 days ago; >=3 -> >=7 days
- nudge gated by reminders.missed_meal; chat message written also without token (FR-041), push only with token
- nudge text: templates.ts nudgeMessage (chat builder added it)
- review: sheet + context taken at the Monday after the week (board 26: 12 days to 28 Dec)
- review: week ended before first plan start -> 200 ready, no call (buildUserContext needs day_target)
- review insert one by one; 23514 skipped (deleted meanwhile)
- user review call: own id only, last week only; once a week (ai_calls review ok this week -> 200 ready, no call)
- cron review call: {user_id, week_start Monday} required; consent+subscription checked in handler

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/review.test.ts supabase/tests/functions/push-jobs.test.ts
- cd supabase/functions && deno test -A _shared/reviewNotes.test.ts _shared/push.test.ts
- cd supabase/functions && deno check . && deno lint && deno fmt --check
