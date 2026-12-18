# s45-database (T082, T093, fixtures menu + review): DONE, report sent

Files: supabase/migrations/0004_menu.sql, 0005_progress.sql; supabase/tests/rls.test.ts,
fixtures/reference.ts, fixtures.test.ts.

## Done
- 0004_menu.sql, 0005_progress.sql (+ weigh_in from coordinator, + weekly_menus.updated_at,
  + avg_kcal nullable D50, applied to the running db by alter, no reset)
- rls.test.ts 135 steps; fixtures.test.ts 6 tests; db lint clean; cron jobs checked in a
  rolled-back transaction with vault secrets (menu: 1 request, reviews: 1 per profile)
- reference.ts: HISTORY 21-27 Dec avg 2,010; planDay(); options review (needs history), menu
- messages sent: migrations final, options work, avg_kcal nullable applied
- last reset 18 Dec ~00:40; NO MORE RESETS

## Open (other packages' files)
- check.sh stops at deno check: menu/handler.ts (TS2739), _shared/menuCheck.ts (TS6133 earlier),
  tests/functions/menu.test.ts imports menu/handler.ts, not formatted

## Decisions (in the report)
- menu_meals.user_id + FK (menu_id, user_id); meals.menu_meal_id FK set null (menu_meal_id)
- writes revoked on weekly_menus, menu_meals, weekly_reviews (trigger runs as caller)
- menus_due(): earlier menu (D46), consent, active trial/subscription; job */10 21-23 * * 0, 200
- badges: portion_master = 20 photo meals eat_part followed (board 37: 3/6)
- menu items from foods by slug (D49): Monday 459/578/191/647/141

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/  (menu.test.ts breaks the
  folder until menu/handler.ts exists; list files without it)
- supabase db lint
