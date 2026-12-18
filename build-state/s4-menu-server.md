# s4-menu-server (T080 T081 T083 T084 T085 T086)

## Done
- menuCheck.ts + menuCheck.test.ts (20 tests pass): normalize, violations, scaleDays, mainDish
- prompts/menu.ts (menuSystem, menuMessage, promptOf, MenuPrompt)
- stub.ts: STUB_WEEKS A/B, cannedMenu, menuStubFor (verified by menuCheck.test)

- menu.test.ts (10 steps, seen failing on a skeleton, now pass); menu/handler.ts + index.ts
- eatenDays in menuCheck (story day: menu answers for the rest of a partly eaten day)
- templates dislikeNote

## Now
- chatTools menuOf/menuBreakfast, chat handler line + test, config.toml block

## Left
- HTTP runs (restart serve with AI_STUB), message to architect, report

## Decisions
- main dish = item with most protein (first on tie); repetition + 70% over main meals (PARAMS.mainMeals)
- day checks on whole days: kept + new vs plan target ±5%, protein >= 90%
- fill targets: dayPlan share; day with kept meals: mealBudget(target, kept, fillSlots); dislike: old kcal
- listed items: list name (user lang), list numbers, label = household label if grams == portion else "N g"
- unlisted items: model numbers, range check, exclusion/pork word lists (tr/en/de, folded, -siz skipped)
- avoid list = active preference notes' effect.menu_avoid (slugs); dislike note key menu_avoid_<slug>
- menu lines in prompt: id|name|portion|kcal|protein|slots|contains|months (more than plate's 4 columns)
- status: preparing while work runs; ready; failed = old meals kept, change not counted
- stale preparing: updated_at older than STALE_MINUTES counts as failed (set updated_at on every write)
- cron generate only for users with an earlier menu (menus_due does the same)

## Commands
- cd supabase/functions && deno test -A _shared/menuCheck.test.ts
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts
