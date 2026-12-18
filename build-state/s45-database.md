# s45-database (T082, T093, fixtures menu + review)

Files: supabase/migrations/0004_menu.sql, 0005_progress.sql; supabase/tests/rls.test.ts,
fixtures/reference.ts, fixtures.test.ts.

## Done
- 0004_menu.sql, 0005_progress.sql (+ weigh_in from coordinator, + weekly_menus.updated_at)
- rls.test.ts: 134 steps pass (30 new failed first); db lint clean; cron jobs menus/reviews run
- "migrations final" sent ~00:45 18 Dec. NO MORE RESETS (other builders use the db)

## Now
- fixtures: HISTORY tuned to avg 2,010 for 21-27 Dec; options menu, review

## Left
- fixture options menu, review; fixtures.test.ts asserts
- run supabase/tests without reset; check.sh without --db (ask before --db)

## Decisions
- menu_meals has user_id (data-model default) + FK (menu_id, user_id) -> weekly_menus; meals.menu_meal_id
  FK (menu_meal_id, user_id) -> menu_meals on delete set null (menu_meal_id)
- menus job: */10 21-23 * * 0, users from menus_due(): had an earlier menu (D46), no menu next week,
  consent + active trial/subscription (mirrors guard.ts), 200 a run
- badges: portion_master = 20 photo meals with verdict eat_part followed (board 37: Deniz 3/6)
- board 36 avg 2.010 but HISTORY 21-27 Dec averages 1.872: tune HISTORY (spec US5-3 needs 2.010)
- menu items from foods by slug (values from the food list), board kcal differ by a few kcal; protein
  >= 126 g needs portions other than the boards' (board day gives ~114 g)

## Commands
- supabase db reset && supabase db lint
- deno test -A --config supabase/functions/deno.json supabase/tests/
- bash scripts/check.sh --db
