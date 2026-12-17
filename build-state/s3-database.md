# s3-database (T065, T062, T069, fixture history D39, D40 meal_times grant)

## Done
- read brief, docs, existing migrations/tests/fixture/rules/context

## Now
- rls.test.ts extended first (must fail), then 0003_dietitian.sql, then D40 grant in 0001

## Left
- 0003_dietitian.sql + rls.test.ts pass -> report "migration final" (in final report)
- fixture history option + fixtures.test.ts
- stats.test.ts first, then stats.ts

## Decisions (report them)
- notes written by service role only (brief) although data-model says "insert only for kind preference"
- user deletes a note: update deleted_at only (column grant); trigger sets deleted_at=now(), empties text; RLS forbids undelete
- trigger rejects insert of a key deleted < 30 days ago (check_violation); retire = delete row, not deleted_at
- key nullable for preference, required for pattern/action, ^[a-z][a-z0-9_]{0,59}$
- evidence: object with numeric count>=1, period_days>=1; required for pattern
- chat: template/action only on role assistant; slot set exactly for pre_meal/missed_meal
- chat unique index NULLS NOT DISTINCT (morning/evening/nudge have slot null); partial -> no PostgREST on_conflict
- cron push: vault secrets project_url + cron_secret; header Authorization: Bearer <cron_secret>; no-op when missing
- stats: sheet entries count>=1 only; period = max(to-27, first plan start)..to
- fixture history: weekend days 3 meals (no snack) -> weekend_logging_drop 4 (board 26); over dinners 19,22,24,26 (3 in 21..27 = agent.md example)

## Commands
- supabase db reset && supabase db lint
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/
- bash scripts/check.sh --db
