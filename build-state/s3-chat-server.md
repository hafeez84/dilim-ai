# s3-chat-server (T063, T070-T073, chat stub D37)

## Done
- read brief, HARNESS, constitution, decisions, agent.md, api.md, data-model, spec US3, boards 25/26, existing _shared code
- templates.ts: morning/preMeal/missedMeal/evening(+underEating)/nudge messages tr/en/de; usableExplanation per sentence (14 tests pass)
- prompts/chat.ts (CHAT_SYSTEM), system.ts wording (tone, repeat rule, under_eating, numbers from context+tools, notes)
- chatTools.ts (7 tools + numbersIn/kcalIn/knownKcal) + chatTools.test.ts (5 pass)
- context.ts: notes, last_7_days.under_eating, exported summarize/dayLogs/mealKcal/MEAL_COLUMNS (context test 3 pass)
- claude.ts: space between tool rounds (claude.test 8 steps pass)
- 0003 is final (coordinator): DO NOT reset db

- stub.ts: fakeClient answers SSE when stream:true + full replies; chatStubFor plain/tool/refuse (CHAT_PLAIN = board 25 answer)
- chat.test.ts (15 steps) written first (all failed on empty handler), then chat/handler.ts + index.ts: all pass
- config.toml [functions.chat]
- checks green: deno check/lint/fmt; _shared 87 passed; supabase/tests 14 passed (163 steps)

- evals/run.ts neutral context: under_eating false, notes [] (coordinator asked; evals 9 pass)
- serving all functions with stub (background; log in scratchpad serve.log); curl -N plain/tool/refuse OK; sync 19:15/20:05 OK; message sent to architect
- fixture user for the app: chat-demo@example.com (story day)

## Now (follow-ups from review, accepted as built)
1. guard.ts: missing/empty CRON_SECRET -> no request is cron; user_or_cron checks user; cron/webhook 401. guard.test.ts first.
2. /tmp/dilim-stub.env + CRON_SECRET=local-dev-cron-secret, restart serve; HTTP: push-jobs no/wrong/right secret 401/401/200; review history user -> notes; again -> ready no model call; remove users
3. move canned WeekReview from review/handler.ts into _shared/stub.ts (same switch); review.test.ts green
4. context.notes -> {kind, key, text}; context.test, prompts/review.ts, evals/run.ts

## Decided (assumptions to report)
- sync windows (local_time): morning 05:00-11:59; pre_meal T-15..T+30 unlogged ("N dakika var" / "vakti"); missed_meal T+30..T+120 unlogged; evening from 21:30. Past windows not backfilled (numbers would be stale). Reminder switches only govern notifications, chat always gets them.
- sync: consent check only (no model call, like D34); no subscription/cap.
- cap: guard.checkDailyCap unchanged = 100 model calls/day in ai_calls (agent.md "counted in ai_calls", api.md "every model call"); conflict with "100 messages" reported.
- user + assistant message stored together only on success (explicit created_at), so a failed answer stores nothing.
- stream: deltas are whole sentences; a sentence with a kcal number not in context/history/message/tool results is dropped (FR-048 in code); >2000 chars cut at a sentence. Error before first sentence: JSON error; after: `event: error` (addition to api.md).
- history: last 20, leading assistant turns dropped, consecutive same-role merged (API requires user first + alternation).
- remember_preference: key chat_<sha256(text)[:12]>, no kcal/kg numbers, not recreated within 30 days of deletion, max 20 active preferences.
- get_menu: {"menu": null} until story 4 (one function menuOf).

## Commands
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/chat.test.ts
