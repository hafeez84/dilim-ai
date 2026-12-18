# s4-menu-server (T080 T081 T083 T084 T085 T086) — finished, reported

## Done
- _shared/menuCheck.ts + menuCheck.test.ts (22 tests): normalize, violations, scaleDays, mainDish, eatenDays
- _shared/prompts/menu.ts: menuSystem (8-column food lines), menuMessage, promptOf, MenuPrompt
- _shared/stub.ts: STUB_WEEKS A/B, cannedMenu (skips avoided/replaced/excluded), menuStubFor (D48)
- menu/handler.ts + index.ts: generate (app D46, cron), change, rebuild, dislike; 202 + EdgeRuntime.waitUntil
- supabase/tests/functions/menu.test.ts (10 steps; seen failing on a skeleton first)
- chatTools: get_menu from rows, menuBreakfast; get_summary from first plan start (D51); tests
- chat/handler.ts greeting line (architect allowed); chat.test.ts 2 steps
- templates.ts dislikeNote; config.toml [functions.menu] verify_jwt=false
- serve process restarted (AI_STUB=1, CRON_SECRET) and serving menu; HTTP walk done

## Fix after the screen walk (18 December)
- cause: not nuts; days already partly eaten (history fixture logs 18-27 Dec = real Fri-Sun) left
  only snacks with small budgets the fixed canned portions could not meet
- stub `aimed`: each canned meal sized to the kcal asked (main dish kept whole when shrinking),
  calories per gram read from the food list lines (`stubFoods`); handler writes no meal whose budget is 0
- tests first: menu.test "a first menu on days already partly eaten" + 2 menuCheck tests (failed, now pass)
- Stub (D48) gives a ready menu for exclusions: none, seafood, nuts, seafood+nuts (any weekday,
  any partly eaten day, also a 1,850 kcal plan); gluten, lactose or meat_poultry: failed, expected

## Follow-up (D62 and exports for the menus evaluation set)
- menuCheck: MENU_RULES.maxProteinPercentHeartKidney = 130 beside minProteinPercent 90;
  MenuRequest.heartKidney; dayGoal exported, returns maxProtein (null without the condition);
  violations say the direction ("too much/too little protein", "too many/too few kcal")
- prompt: `protein_max_g` in <menu_request> only for heart_kidney; task text explains the range
- handler: User gets health_conditions; forUser() builds the user's part of every request;
  exported weekPlan, mainsOf, promptFor, settle (step first|retry|scaled|failed, problems),
  types Clock, User, MealRow; compose = promptFor + settle
- scaling does not touch a day whose calories fit and whose protein is over: such a menu fails
- tests first (seen failing): menuCheck D62 test; menu.test heart_kidney step; settle step

## Decisions (details in the report)
- main dish = item with most protein; repetition and 70% over PARAMS.mainMeals
- whole-day checks vs plan target (+-5% of target), protein >= 90%; eatenDays for days partly eaten outside the menu
- AI checks (consent, subscription, cap) run in each action just before work, not on every request
- STALE_MINUTES = 10 (menu/handler.ts): preparing older than that counts as failed

## State on the machine
- serve: `supabase functions serve --env-file /tmp/dilim-stub.env` from project root (background)
- HTTP test users: menu-http@example.com, menu-http2@example.com (removable)
- HTTP walk script: scratchpad http-run.ts (not in the repo)

## Commands
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/
- deno test -A --config supabase/functions/deno.json evals/   (1 failure: evals builder's A2, not menu)
