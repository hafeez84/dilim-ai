# s6-server: story 6, database and server

Tasks: T103 to T107, waterGoal, healthScore inputs. Messages go to the coordinator with
SendMessage to "main".

## Done
- read documents (builder.md, decisions D1-D59, spec US6, data-model, api.md, agent.md, research 6)

- T105 done: 0006 applied with `supabase migration up` (no reset); rls.test.ts 156 steps pass
- "migration final" sent to main

- rules.ts: healthChecks, waterGoal, chooseSlot/openSlots/minutesOf moved (context.ts re-exports
  for evals only); callers menu/chat/chatTools updated; rules_check.py water line; main told

- foods.ts foodList skips slug-null rows; seed.test.ts + meal-advice.test.ts count seeded foods only
- barcode: handler.ts/index.ts, config.toml block, stub productStubFetch + STUB_BARCODES; barcode.test.ts 10 steps pass

- meal-advice text + label: handler (respond() split from advise, textMessage fence, labelItem),
  prompts/text.ts, label.ts, schemas TextAnalysis = {items, slot}, foods.ts per100Problems (shared
  with barcode), stub TEXT_VOICE/TEXT_KUMRU/LABEL_GOFRET + stubFor(req, route); meal-advice.test 26 steps pass
- context.ts re-export removed (evals switched); deno check . and evals green

- fixture: story day water 5x250, walk 35 min 200 kcal, 6,240 steps (STORY_ACTIVITY); fixtures.test 6 pass
- full suite supabase/tests/: 21 tests, 259 steps pass
- serve restarted (scratchpad serve.log); HTTP walk ok (test user s6-server@example.com); main told

- final checks green (deno check/lint/fmt, 122 shared tests, 21 tests/259 steps, rules_check, db lint, evals check)

- follow-up: today.water_ml in context (waterOf in context.ts, ContextRows.waterMl optional, default 0),
  get_day water_ml, text over_budget_minimum false; tests first (context, chat, meal-advice)
- evals/run.ts:540 builds a UserContext literal: needs `water_ml: 0,` in `today` (not mine; reported)

- D65 food search: search_name(text) immutable + 3 trigram expression indexes + food_search(p_query,
  p_lang='tr', p_limit=30, p_user_id=auth.uid()) returns setof foods; appended to 0006 and applied
  live with psql in the db container (create, then create or replace), notify pgrst; food_search.test.ts
  8 steps; chat search_foods now rpc food_search (test: own, then Pişi, Piyaz, Pirinç pilavı)
- all checks green: 22 tests / 267 steps, 122 shared, evals 34, db lint clean

## Now
- D65 reported

## Left
- nothing; open points are in the report (water_ml in context.ts/get_day, add_burned, OFF contact + rate limit)

## Decisions (report all)
- 0006 adds foods.brand (board 46 shows the brand; data-model silent), 1-60 chars
- frequent_foods(p_today, p_user_id) items by food_id else lower(name), eaten_fraction > 0, last 30 days, 10
- frequent_meals(p_slot, p_today, p_user_id) added for board 39 (meals, not foods): same title in slot, >= 2 times, 3 rows, items jsonb
- activity_days: steps >= 0, exercise_minutes 0..1440 (data-model gives no range)
- exercise_logs.kcal >= 0, written by the app from exerciseKcal; day_target unchanged (add_burned is story 8)
- healthScore inputs: day_totals.veg_fruit_items already exists since 0002; day_target gives target and protein
- healthScore cause: board 54 is the day before dinner (1,280 of 2,050 kcal); rule scales fibre goal by share eaten -> 18 g on track -> 8; board counts fibre unscaled (1 pt) but protein scaled -> 7; old rules.test case assumed kcal 2050/protein 140
- D60 (coordinator): text never asks; slot = body ?? model ?? clock; no advice: fractions 1, verdict eat_all, headline/explanation ""; no food -> unreadable
- label: one item, estimated true (data-model: nutrition from the model), no_label -> not_food, failing ranges -> unreadable
- barcode: OFF failure (network/5xx/429) -> not_found + console.error; OFF limit 15 req/min per IP (server IP!) -> report
- text/label need consent + subscription + cap (api.md common rules); free first advice is plate only

## Commands
- from supabase/functions: deno check . ; deno lint ; deno fmt --check ; deno test -A _shared/
- root: deno test -A --config supabase/functions/deno.json supabase/tests/
- python3 specs/001-ai-dietitian-app/contracts/rules_check.py ; supabase db lint
- NEVER scripts/check.sh --db after "migration final"
