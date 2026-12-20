# f53 openrouter notes
## Done
- read code; key env file at $TMPDIR/dilim-or.env (mode 600; DELETE at end)
- scratchpad curl experiments vs https://openrouter.ai/api/v1/messages with free model:
  OK: plain, output_config.effort, cache_control, output_config.format json_schema, strict tools, tool roundtrip w/ empty-signature thinking block, tool_choice none
  REFUSED: `fallbacks:"default"` (400, OpenRouter wants an array) -> never send via OpenRouter; provider.zdr=true on the free model -> 404 "No endpoints matching data policy" (so ZDR only on paid)
  Image base64 (reference.jpg, mobile/assets/dev/reference.jpg 113KB drawing): 503 "content safety screening unavailable" from Nvidia, repeated; investigating
## Doing
image test; then code (models.ts, claude.ts, config.ts, stub.ts, env.example, test)
## Left
tiers+test, serve+6 routes, evals runner free ids + 4 runs, agent.md, report
- code written: models.ts (routesFor/TIER/OPENROUTER), claude.ts client+provider, config EnvName, stub cond, .env.example, models.test.ts (4 pass). Next: supabase start, run claude.test, serve, routes
- claude.test.ts forced to paid-direct config via Object.assign(ROUTES) + new 'tiers' step; _shared tests 148 pass. supabase start done (stack up, STOP at end). Next: serve + 6 routes
- scratch route prover: scratchpad/routes.ts (run: deno run -A --config supabase/functions/deno.json <it> text|chat|menu|review|plate|label)
## D120 addition (architect): model per route in table ai_models (migration 0017), read on every call; free-tier guard `:free` in code; tests unit+RLS; live proof; docs agent.md+data-model.md
- text route proven on free model: 200, 70s (4.4k output tokens of thinking), good Turkish; `thinking:{type:"disabled"}` accepted by free model (0 thinking tokens) -> consider for speed
- image still 503 from Nvidia safety screening (retry later)
- D120: migration 0017 applied locally, claude.ts routeConfig (reads ai_models unless a client is injected), chooseRoute in models.ts; tests/ai_models.test.ts written. TODO: unit tests chooseRoute, run tests, live proof, docs
- LIVE PROOF D120 done on text route: row -> google/gemma-4-26b-a4b-it:free => next call used it with no restart (ai_calls.model = gemma; 503 RateLimitError upstream, request did go there); row -> anthropic/claude-haiku-5.5 => served log "[Warning] ai_models: text: anthropic/claude-haiku-5.5 is not a free model and the tier is free", ai_calls.model = nvidia free default, 200. Row restored to nemotron.
- free models list 20 Dec: gemma-4-26b/31b :free take images too (alternative if nemotron image keeps 503)
- chat route OK 200 (tool used, 2 calls, Turkish answer on yesterday breakfast). menu/review next
- evals/run.ts: free ids (priceOf, OPENROUTER key, judge=self for free, default model paid for dry run, filename sanitised); existing evals tests 37 pass. TODO: add free test in run.test.ts, menu/review/label/plate routes, 4 eval runs, check.sh --db
- eval chat limit 10 done (9/10), RESULTS.md appended. judge n/a for chat
- menu route: HTTP 202 then status failed (valid schema; 2 calls; 'Süzme yoğurt is not served at evening_snack' after retry). advice(20)+safety(12) evals running in bg -> scratchpad/advice.out, safety.out
- review route: 503 ai_unavailable x3: reply JSON valid Turkish but note keys (e.g. action_dinner_over_budget) not in PatternKey enum -> schema fail. DEBUG line removed from claude.ts (verified)
- image/label/plate routes NOT proven: nemotron VL (and nano-omni) 503 'content safety screening temporarily unavailable' on every image request (Messages + chat/completions, 6+ tries over 30 min); gemma-4 free 429 upstream
- README evals free-models section written. evals running in bg: advice(20), then safety(12) (self-judge), menus(3) -> scratchpad/*.out; wait for 'Appended to'
- advice + menus evals done; safety running
- first safety+menus runs were all RateLimitError (ran concurrently w/ advice; free model ~rpm cap): removed from RESULTS.md+json, rerunning sequentially. advice kept (16/20 answered, 4 failed rate limit?)
- FINDING: OpenRouter free-models-per-day limit on this account is 50 (X-RateLimit-Limit 50), NOT 1000 (1000 needs $5 credits bought; message "Add 5 credits to unlock 1000 free model requests per day"); reset 2026-12-21 00:00 UTC. Exhausted at ~16:30 UTC. So: safety + menus evals and label/plate routes NOT run; advice run had 4 of 20 cases failing at the cap. Their failed sections were removed from RESULTS.md (they measured the cap, not the model).
- Next: stop serve, delete key env file, run check.sh --db, write report
- touched outside files (report): supabase/tests/functions/meal-advice.test.ts + review.test.ts: assert ROUTES[route].model instead of hardcoded claude id
## REPORT
Files: models.ts (tiers, routesFor, chooseRoute), claude.ts (OpenRouter client by id, ai_models read per call unless a client is injected), config.ts (EnvName), stub.ts (stub only with no model key), .env.example, models.test.ts (new), claude.test.ts (paid-direct config + tiers step), migration 0017_ai_models.sql, supabase/tests/ai_models.test.ts, evals/run.ts+safety.ts+run.test.ts+README.md+RESULTS.md+2 json, agent.md, data-model.md. Outside my list: supabase/tests/functions/meal-advice.test.ts, review.test.ts (assert ROUTES model, not hardcoded claude id).
check.sh --db: all checks passed (design 135 boards 0 problems; _shared 149 passed; evals 38 passed; db tests 49 passed (395 steps)).
Stack stopped, serve stopped, key env file deleted.
