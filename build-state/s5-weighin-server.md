# s5-weighin-server: weigh-in and written review on the server (T092, T094, T095)

## Done
- T092/T094: weigh-in.test.ts (6 steps green), weigh-in/handler.ts, index.ts, config.toml block
- `weigh_in` SQL: in 0005_progress.sql (db builder) and created in the running db (coordinator's
  yes). If a reset drops it before 0005 is applied: run
  /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/weigh_in.sql
  with `docker exec -i supabase_db_dilim-ai psql -U postgres -d postgres -v ON_ERROR_STOP=1 < file`
- HTTP run of weigh-in through the serve process (port 54321): 200, faster 1850 kcal, plan row
  written; background calls reached menu (404, not built yet) and review (403: script had
  already deleted the user)
- T095 code: review/handler.ts (figuresOf, reviewed, weekly_reviews upsert, refine with
  usableReview), reviewNotes.ts (WeekFigures, allowedNumbers, usableReview), prompts/review.ts
  (<week> figures, numbers rule); review.test.ts extended (forget() between repeated weeks, new
  quickstart US5 step, invalid texts in the refusal step). Type check + lint + fmt clean.

## Now
- waiting for "migrations final" before running review.test.ts (needs weekly_reviews)

## Left
- run review.test.ts, full suite, checks; report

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
  texts checked by a refine on WeekReview (ai_calls ok=false when they fail); avg_kcal stored 0
  for a week without a logged day (column not null)

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/weigh-in.test.ts
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/review.test.ts
- deno run -A --config supabase/functions/deno.json /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/http-weigh-in.ts
