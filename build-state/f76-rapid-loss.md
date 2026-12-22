# f76 rapid-loss (D137)
## Decisions
- weighInOptions(plan, profile, weight, onDate, history=[], dietStart=plan.startDate)
- dietStart = min start_date of plans with deficit_kcal>0 (old plan rows survive: weigh_in rpc only sets active=false)
- callers with history: weigh-in/handler.ts (new query), mobile/src/lib/progress.ts weighInChoices (j.plans.find deficit>0)
- keep plan (deficit 0) returns early in weighInOptions: rate-0 path unreachable; test with deficit 275 (1.5x < 1%)
## Done
- (nothing yet)
## Next: tests in rules.test.ts -> rules.ts -> callers -> weigh-in tests -> boards grep -> check.sh
## Commands
- deno test -A --quiet --config supabase/functions/deno.json supabase/functions/_shared/rules.test.ts
- bash scripts/check.sh
- rules.ts, rules.test.ts, weigh-in handler, mobile progress.ts edited; rules tests green (verify)
- handler change reverted (server ignores recommended: no effect). Only mobile progress.ts passes dietStart. Next: check.sh, db tests
- DONE: check.sh all checks passed; supabase/tests 53 passed (408 steps). Report sent.
