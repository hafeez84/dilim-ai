# s3-database (T065, T062, T069, fixture history D39, D40 meal_times grant)

## Done
- read brief, docs, existing migrations/tests/fixture/rules/context
- rls.test.ts extended (failed first: 2 table steps), 0003_dietitian.sql, D40 grant in 0001; db reset, db lint clean, rls 105 steps pass, all db tests 9/130 pass
- cron push verified: no-op without vault secrets; with temp secrets request sent (secrets removed)
- MIGRATION FINAL message sent to main (do not reset again unless asked)
- stats.test.ts (failed first: no module), stats.ts: 12 tests pass; fixture sheet printed
- deno check/lint/fmt --check/test _shared: 87 passed; db lint clean; my db tests 7 passed/105 steps
- check.sh (no --db, to keep others' users): design/rules/foods/_shared pass, stops at evals/run.ts:542 (context.ts under_eating, chat-server package); chat.test.ts fails (chat handler in progress)
- fixture: createReference(email, { history: true }) -> HISTORY 18..27; insertDay uses fitPlate for over-budget meals (eat_part, ate_as_advised false, eaten whole); fixtures.test 3 pass

## Now
- done; final report sent

## Left
- nothing in this package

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
- low_protein_days: healthScore's zero-point level (protein < 60% of target x min(1, kcal/target))
- history avg 21..27 = 1872 kcal (agent.md example says 2010; not tuned), on_plan 23/28 matches
- fixture history: weekend days 3 meals (no snack) -> weekend_logging_drop 4 (board 26); over dinners 19,22,24,26 (3 in 21..27 = agent.md example)

## Commands
- supabase db reset && supabase db lint
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/
- bash scripts/check.sh --db
