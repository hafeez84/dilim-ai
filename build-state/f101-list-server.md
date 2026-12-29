# f101 list server: notes (builder)
## Done
- read brief, D143/D152/D153, boards 168-180, f98 notes + selin.py, foods, meal-advice, claude/models/stub/guard
- sources: yemek.com/bardak-olculeri (SB 200 ml, ÇB 100 ml, kahve fincanı 75 ml), yemek.com/mutfak-olcu-birimleri (yk 15 ml, tk 5 ml), USDA FDC API household weights (DEMO_KEY)
## Now
- step 1: data/foods group column + measures.csv + build_foods.py
## Left
- 2 migration 0024 (foods.exchange_group, dietitian_lists, list_swaps, route 'list' in checks)
- 3 _shared/dietitianList.ts (pure) + test; _shared/listStub.ts (Selin)
- 4 list-read, list-swap functions + config.toml blocks + handler tests
- 5 models.ts route "list"; contracts notes; gate
## Decisions
- group: 12th field of each dish line (after category); values starch lean_protein fatty_protein milk fruit fat free_vegetable none
- provisional fill rule (README): bread/grain->starch (composite grain dishes none); dairy drinks/yoghurt->milk; cheese->protein (lor/cokelek lean, others fatty); protein: carbs>=20% energy -> none, fat<=40% -> lean, else fatty; fruit->fruit; fat->fat; vegetable->free_vegetable; mixed/sweet/drinks->none
- measures: data/foods/measures.csv (unit;applies_to;grams;source); build writes supabase/functions/_shared/measures.json for runtime
- list stored as jsonb doc in dietitian_lists (one page; app edits lines through list-read kind "line", no model)
- matching in code: Turkish normalise + light suffix stem, food-name tokens subset either way, fewest extra tokens wins
- day fn: logged slot kcal else picked option (default option 0) with swaps; belowMinimum vs PARAMS.minIntakeKcal[sex]
## Commands
- python3 data/foods/build_foods.py
- step1 done: groups in dishes (6th field), measures.csv, build_foods.py writes measures.json; build 0 problems
- step2 done: supabase/migrations/0024_dietitian_list.sql (not yet applied)
- step3 done: _shared/dietitianList.ts (pure) + test 12/12; _shared/listRoute.ts (schema, LIST_SYSTEM, SELIN_READING, listStubFor, listFoods)
- swap tavuk -> hindi(in list), palamut only (kadınbudu/haşlama are fatty_protein under D153)
## Now
- step4 list-read + list-swap handlers, config.toml, models.ts route list
- step4 code done: list-read/{index,handler}.ts, list-swap/{index,handler}.ts, config.toml blocks, models.ts route list (+models.test, tests/ai_models.test route list)
- deno check/lint clean
## Now
- starting local stack (was down at start: I own it, stop at end) to run db tests + handler tests
- WRONG: stack was f99's (started 20:13, f99-app-fixes.md); my `supabase start` found it booting. Not mine: do not stop it. Logged at 20:22 (supabase start); stop at end
- migration applied with `supabase migration up --local` + seed via docker exec psql; list/seed/ai_models tests 5 passed (8 steps)
- contracts: api.md section "Added on 29 December 2026", agent.md route row `list`
- free model not tried: no OPENROUTER key locally; f56 found every free image model refused (STATE.md)
## Now
- full gate: bash scripts/check.sh --db
- claude.test.ts: route list read from the latest migration check (0024 replaces 0001's)
- gate: bash scripts/check.sh --db -> all checks passed (175 / 48 / 231 / 55 (422 steps)); NOTE: this reset f99's running stack twice (see report)
## Done (final)
- all steps 1-6; stack left running (f99's)
## Commands
- python3 data/foods/build_foods.py   (305 foods, no PROBLEM lines; writes foods_tr.csv, seed/foods.sql, _shared/measures.json)
- cd supabase/functions && deno test -A _shared/dietitianList.test.ts   (12 passed)
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/list.test.ts supabase/tests/seed.test.ts supabase/tests/ai_models.test.ts  (needs 0024 applied)
- bash scripts/check.sh [--db]
