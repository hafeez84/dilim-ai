# s3-review-push (T064, T075, T077)

## Done
- _shared/reviewNotes.ts + test (10 pass): planNotes, storedKey, sheetForModel
- _shared/push.ts + test (5 pass): expoSender (batches 100, Bearer token, DeviceNotRegistered), pushSender (no token: sends nothing, D38), recordingSender
- _shared/prompts/review.ts: REVIEW_TASK, reviewMessage
- push-jobs/handler.ts + index.ts: nudgeDue, nudge job, createHandler({send, now, only})

## Now
- waiting for 0003 (chat_messages, dietitian_notes) and stats.ts (architect says when)
- next: review/handler.ts (needs stats.ts import), push-jobs.test.ts, review.test.ts, config.toml blocks

## Left
- review/handler.ts + index.ts
- supabase/tests/functions/push-jobs.test.ts, review.test.ts
- config.toml: [functions.review], [functions.push-jobs] verify_jwt=false
- HTTP run (only if a serve process runs; do not start one)

## Decisions
- action notes stored under key `action_<pattern key>` (unique (user_id,key) active)
- retire = hard delete (user deletion keeps the row with deleted_at; that is the 30-day block)
- pattern text: no digits; action text may have digits (board 26: "15 dakika")
- max 8 = pattern+action notes; preferences never touched; model notes first, then old kept newest first
- nudge record = chat_messages template 'nudge' (no new field); since = last meal date or created_at date
- nudge due: >2 days silent; 0 unanswered -> yes; <3 -> last nudge >=2 days ago; >=3 -> >=7 days
- nudge gated by reminders.missed_meal; chat message written also without token (FR-041), push only with token
- nudge text kept in push-jobs/handler.ts (templates.ts has none yet)
- user review call: own id only, last week only; once a week (ai_calls review ok this week -> 200 ready, no call)
- cron review call: {user_id, week_start Monday} required; consent+subscription checked in handler

## Commands
- cd supabase/functions && deno test -A _shared/reviewNotes.test.ts _shared/push.test.ts
- cd supabase/functions && deno check . && deno lint && deno fmt --check
