# s3-chat-server (T063, T070-T073, chat stub D37)

## Done
- read brief, HARNESS, constitution, decisions, agent.md, api.md, data-model, spec US3, boards 25/26, existing _shared code

## Now
- T071/T072 templates (+ tests first), then prompts/chat.ts, chatTools.ts pure parts (+ test)

## Left
- context.ts: notes (active dietitian_notes), last_7_days.under_eating, export summarize()/toDayLogs() for get_summary + evening
- system.ts wording (numbers rule for chat, sentence repeat within 3 days, under_eating), usableExplanation per sentence
- claude.ts: separator between tool rounds (text "a." + "B" would glue)
- stub.ts: fakeClient answers SSE when stream:true, full replies {content, stop_reason}; chatStubFor plain/tool/refuse
- chat/handler.ts + index.ts; config.toml [functions.chat]
- supabase/tests/functions/chat.test.ts (needs 0003 from s3-database: WAIT, do not reset db)
- serve all functions with stub, curl -N the three cases, message architect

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
