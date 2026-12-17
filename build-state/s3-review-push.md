# s3-review-push (T064, T075, T077)

## Done (all checks green, 17 Dec late evening)
- _shared/reviewNotes.ts + test (11 pass): planNotes, storedKey, sheetForModel; types from stats.ts
- _shared/push.ts + test (5 pass): expoSender, pushSender (no token: sends nothing, D38), recordingSender
- _shared/prompts/review.ts: REVIEW_TASK, reviewMessage
- review/handler.ts + index.ts (sheetOf default loadStats), push-jobs/handler.ts + index.ts
- tests: review.test.ts 11 steps (incl. quickstart US3 step 4 with real stats + history), push-jobs.test.ts 2 tests/7 steps
- config.toml: [functions.review], [functions.push-jobs] verify_jwt=false
- HTTP: both functions served by the running serve; 500 because /tmp/dilim-stub.env lacks CRON_SECRET

## Left
- HTTP run once serve has CRON_SECRET (architect/chat builder restarts serve; not me)

## Decisions
- action notes stored under key `action_<pattern key>` (unique (user_id,key) active)
- retire = delete row; user deletion keeps the row (30-day block, also enforced by DB 23514)
- pattern text: no digits; action text may have digits (board 26: "15 dakika")
- prefers_{protein,grain,bread,dairy,vegetable,fat}: never sent to the model, never a note
- max 8 = pattern+action notes; preferences never touched; model notes first, then old kept newest first
- nudge record = chat_messages template 'nudge' (no new field); since = last meal date or created_at date
- nudge due: >2 days silent; 0 unanswered -> yes; <3 -> last nudge >=2 days ago; >=3 -> >=7 days
- nudge gated by reminders.missed_meal; chat message also without token (FR-041), push only with token
- nudge text: templates.ts nudgeMessage(lang, display_name)
- review: sheet + context at the Monday after the week (board 26: 12 days to 28 Dec)
- review: week ended before first plan start -> 200 ready, no call
- review insert one by one; 23514 skipped
- user review: own id, last week only; once a week (ok review ai_call this week -> 200 ready, no call)
- cron review: {user_id, week_start Monday} required; consent+subscription checked in handler

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/review.test.ts supabase/tests/functions/push-jobs.test.ts
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- HTTP (after CRON_SECRET in serve env): curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:54321/functions/v1/push-jobs -d '{}'
