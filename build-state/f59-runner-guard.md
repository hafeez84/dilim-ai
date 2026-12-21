# f59 notes
Plan: tierOf throws on bad value (TIER const at load stays safe); routeConfig exported with db param + tests in claude.test.ts; run.ts guard (non-:free refused unless AI_TIER=paid, bad tier error) + usageSink(rows, paying) answers subscription_access; fix tautologies in meal-advice/review tests; README + agent.md Tiers.
Status: tests first (step 1)
Run: deno test -A --config supabase/functions/deno.json supabase/functions/_shared/models.test.ts evals/
- done: models.ts tierOf throws + test; claude.ts routeConfig exported (db param) + 3 tests; tautologies replaced with FREE_MODEL (meal-advice/review tests running). next: run.ts guard + tests, README, agent.md
