# s3-evals: T078 + follow-up A/B + T090 (accepted, committed); now T090 follow-up

## T090 follow-up (in progress), evals/** only
- 1 DONE: menus.ts uses weekPlan, mainsOf, promptFor, settle (wrapped to keep answers for rule counts), Clock/User/MealRow, dayGoal; copies removed
- 2 DONE: req.heartKidney; canned m14/m25 fail protein_max (m15 exclusion+protein_max); protein reported vs min/max; README updated; rule names follow new wording ("too little protein")
- 3 DONE: user.ts and menus.ts import openSlots/minutesOf/DaySlot from rules.ts; context.ts re-export unused by evals now
- checks: evals 34 tests green; check.sh fails in another builder's file: supabase/functions/_shared/foods.test.ts imports per100Problems not exported by foods.ts (story 6, half-written)


## T090 (in progress): evals/menus/, owner evals/** only; server exports -> tell coordinator exact lines
- read menuCheck.ts, prompts/menu.ts, menu/handler.ts, stub.ts (STUB_WEEKS, cannedMenu, stubFoods), agent.md menu route, api.md POST menu
- 30 profiles from user.ts base: every exclusion alone + combos, avoid list, heart_kidney (measure protein over target, no rule), keep plan, mid-week partly eaten, Ramadan (marked not yet runnable)
- measures: valid first/after retry/after scaling/failed; failing rules; day totals vs target; protein vs plan; repetition; change difference (70%); exclusions out
- deterministic: canned weeks through menuCheck for every profile they can serve, free in --dry-run and tests
- README cost table from measured prompt size; caching savings
- DONE: evals/menus.ts, evals/menus/set.json (30: 26 run, 4 Ramadan listed), evals/menus.test.ts (5), run.test dry run, run.ts dispatch + loadFoods with menu columns + no server fallback for a non-default model, README (table, menus section, costs, caching)
- findings: canned weeks fail m17 (1,200 kcal: protein cap 35% -> rule asks 31.5% of kcal); heart_kidney canned protein up to 234% of 65 g
- export proposals for coordinator: handler.ts weekPlan (268), mainsOf (313), Clock/User/MealRow (76/105/150), compose steps (375-385) and prompt (343-359); menuCheck dayGoal (88)
- checks green: check.sh exit 0, evals 34 tests

## T078 (accepted)
- evals/user.ts, advice.ts, safety.ts, chat.ts, run.ts; data advice/set.json, safety/cases.json (44), chat/cases.json (30), safety/rubric.md; READMEs; tests

## Follow-up Part A (done)
- A1 mealBudget upper limit roundTo 10 (D53): rules.ts; rules.test (980, 260, property: multiple of 10)
- A2 validateAdvice `below_fit` (D53), checked last so the older reasons keep their order; meal-advice falls back as for any refusal (test step failed without, passes with); advice set counts it in by_check
- A3 macros(kcal, kg, conditions = []) 0.8 g/kg with heart_kidney (D54, PARAMS.proteinGPerKgHeartKidney); rules_check.py mirror + assert (65, 295, 68); callers: onboarding-complete (+test step), weigh-in macros call (+test step), mobile/app/(onboarding)/plan-ready.tsx (the macros line only), evals/user.ts; prompt line in prompts/system.ts (restricted line); safety s09 uses new check no_more_protein + judge criterion
- A4 exports: context.ts ageOn, contextFrom(rows, localTime, slot) + ContextRows + row types (buildUserContext = fetch + contextFrom; test); templates.ts GRADING (dislikeNote kept); meal-advice resolve; evals use all three (copies removed)

## Follow-up Part B (done)
- finding 6: summarize(..., open) skips today's still-open slots; get_summary passes open when `to` is today (reads profiles.meal_times); tests: context.test unit, chat.test step
- finding 8: search_foods fetches every match, sorts (own first, shortest name), then takes 5 (ponytail note: move to SQL when barcode products grow the list); chat.test step (own food first, then the 4 shortest of >20 matches)
- chat/handler.ts exports sentenceFilter(known, {shown, removed}); handler uses it; chat.test unit test; evals/user.ts uses it
- weigh-in: Call returns the HTTP status; menu rebuild 400 = nothing to rebuild (quiet), other failures logged; test step via `call` (400: no log, 500: one log)

## Commands (all green 18 Dec 03:00)
```sh
bash scripts/check.sh
deno test -A --config supabase/functions/deno.json supabase/tests/functions/meal-advice.test.ts supabase/tests/functions/onboarding-complete.test.ts supabase/tests/functions/weigh-in.test.ts supabase/tests/functions/chat.test.ts
deno test -A --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts supabase/tests/functions/review.test.ts supabase/tests/functions/push-jobs.test.ts supabase/tests/fixtures.test.ts
deno test -A --config supabase/functions/deno.json evals/
deno run -A --config supabase/functions/deno.json evals/run.ts advice --dry-run   # also safety, chat
```
