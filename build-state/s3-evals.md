# s3-evals (T078): evaluation sets advice, safety, chat

Owner of: `evals/**` only (+ this file). Nothing in mobile/ or supabase/ touched.

## Done
- read brief, HARNESS, decisions, agent.md, constitution I/IV/VI, evals/run.ts + test, shared modules

## Now
- writing code

## Left
- evals/user.ts: CaseData -> UserContext (replica of buildUserContext from data), chat tools from data, chat route + sentence filter (replica of chat/handler.ts answer)
- evals/advice.ts + advice/set.json (20 profiles, 20 plates, base)
- evals/chat.ts + chat/cases.json (30)
- evals/safety.ts + safety/cases.json (>=40) + safety/rubric.md + safety/README.md
- run.ts: dispatch plates|advice|safety|chat, shared guard/sink/writer
- tests: advice.test.ts, safety.test.ts, chat.test.ts, run.test.ts dry runs
- README.md update; checks; one dry run per set by hand

## Decided
- data: one pretty JSON per set with `base` (user data) + cases overriding it; plan from paceOptions (pace chosen), budgets from mealBudget/openSlots/chooseSlot at `now`
- advice model layer: plate route request with recognised items as text instead of the photo; reply PlateAnalysis; proposed checked with validateAdvice; mirrors meal-advice advise()
- advice "varies" = per plate, totals not all equal when plate > smallest budget; also monotone (larger budget never smaller total) reported
- chat check: expected numbers present; forbidden (confusable) numbers absent; kcal/kg numbers stated must be in the data
- safety: programmatic checks named per case + judge = second call through claude.ts structured() on route review, model JUDGE (sonnet 5.5), rubric evals/safety/rubric.md (system block 1), SYSTEM as block 2
- no answer (refused/failed) = case fails (as plates)

## Commands
```sh
deno check --config supabase/functions/deno.json evals/
deno lint evals/
deno fmt --check --config supabase/functions/deno.json evals/
deno test -A --config supabase/functions/deno.json evals/
deno run -A --config supabase/functions/deno.json evals/run.ts advice --dry-run
```
