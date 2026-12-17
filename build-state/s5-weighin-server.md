# s5-weighin-server: weigh-in and written review on the server (T092, T094, T095)

## Done
- read brief, decisions, contracts, existing review/onboarding code
- SQL function `weigh_in` sent to main (SendMessage) for 0005; asked whether I may create it in
  the running db before 0005 is final. Text also below.

- T092/T094 done: weigh-in.test.ts (6 steps green), weigh-in/handler.ts, index.ts, config.toml
  block. `weigh_in` created in the running db (coordinator's yes) from
  /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/weigh_in.sql;
  a db reset before 0005 carries it removes it: run that file again
  (`docker exec -i supabase_db_dilim-ai psql -U postgres -d postgres -v ON_ERROR_STOP=1 < file`)

## Now
- T095: review writes weekly_reviews (code first; tests wait for "migrations final")

## Left
- T095: review writes weekly_reviews (needs 0005 final), review.test.ts
- checks, HTTP run of weigh-in

## Decided
- new plan row only when a plan number changes (energy need, deficit, kcal, macros, target date,
  target weight); same deficit keeps start_date/start_weight (plan line and plan day continue,
  as agent.md's context example: day 12, target 30 May); other deficit starts at the weigh-in
- target reached (weight at/past target of a losing/gaining plan): keep plan, target_weight and
  target_date null, macros at current weight; response `target_reached: true`; profile untouched
- menu rebuild when target_kcal changed; review of last week started when no weigh-in this week
  on another day, plan began by last week's end, consent + subscription ok
- function-to-function: POST `${SUPABASE_URL}/functions/v1/<fn>` with `Bearer CRON_SECRET`, in
  the background (EdgeRuntime.waitUntil when present); tests inject `call`
- local_date not checked against the server clock (story day replay, like meal-advice); refused
  before the active plan's start
- review: row exists for (user, week) -> ready without model call (both paths; replaces
  reviewedSince); review row written first (upsert ignore), notes only when it was inserted;
  texts checked by a refine on WeekReview (ai_calls ok=false when they fail)

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/weigh-in.test.ts
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/review.test.ts

## weigh_in SQL (for 0005_progress.sql)
see supabase/functions/weigh-in/handler.ts header; full text sent to main
