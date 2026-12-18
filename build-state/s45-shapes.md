# Stories 4 and 5: what the database gives the other packages

Written by the architect from the database builder's "migrations final" report (18 December
2026, about 00:40). The migrations `0004_menu.sql` and `0005_progress.sql` are applied to the
local database and will not change in this wave. Nobody resets the database while builders work.

## Menu (story 4)

`weekly_menus` (users read their own rows; writes only with the service role):
`id`, `created_at`, `user_id`, `week_start` (a Monday), `target_kcal`, `changes_used` (smallint 0
to 3, default 0), `status` (`preparing` | `ready` | `failed`, default `preparing`), `updated_at`
(default now(); **the `menu` function sets it on every change, there is no trigger**).
Unique (`user_id`, `week_start`).

`menu_meals` (users read their own rows; writes only with the service role):
`id`, `created_at`, `user_id`, `menu_id`, `day`, `slot` (meal_slot), `title` (1 to 80 characters,
it becomes `meals.title` when the meal is logged), `items` (jsonb array of `{food_id, name,
portion_label, grams, kcal, protein_g, carbs_g, fat_g}`), `kcal` (integer ≥ 0, the sum of the
items, computed by the function), `note` (nullable, at most 200 characters).
Non-partial unique (`menu_id`, `day`, `slot`): upsert with `onConflict: 'menu_id,day,slot'`.
Foreign key (`menu_id`, `user_id`) to `weekly_menus`, cascade on delete. A trigger refuses a day
outside the menu's week (23514).

`meals.menu_meal_id`: foreign key (`menu_meal_id`, `user_id`) to `menu_meals`, set null on
delete. The app writes it when "Menüdeki gibi yedim" logs a meal; replacing a menu meal only
clears the link, the logged meal stays.

`menus_due(p_now timestamptz default now())` → (`user_id`, `week_start`), service role only:
users with an earlier menu (the first comes from the app, D46), no menu for the week after
`p_now`'s UTC week, health-data consent granted, a trial or subscription active (same test as
`guard.ts`, 72 h grace).

Cron job `menus`: every 10 minutes on Sunday 21:00 to 23:50 UTC; posts `/functions/v1/menu`
`{"action":"generate","user_id","week_start"}` with the cron secret for up to 200 users. **On an
accepted cron `generate` the function writes the `weekly_menus` row with status `preparing` at
once**: the next run picks the next users only if those rows exist. `functions.menu` needs
`verify_jwt = false` in `supabase/config.toml`.

## Weigh-in, review, progress (story 5)

`weekly_reviews` (users read their own rows; writes only with the service role):
`id`, `created_at`, `user_id`, `week_start` (a Monday), `weight_change_kg` numeric(3,1) nullable,
`avg_kcal` integer ≥ 0, `meals_on_plan` and `meals_planned` smallint ≥ 0 with on-plan ≤ planned,
`went_well` and `struggled` text[] (default empty, at most 2 entries each), `goal` (1 to 120
characters, **exactly one sentence**: rejected when a `.`, `!`, `?` or `…` is followed by
whitespace and more text). Unique (`user_id`, `week_start`).

`weigh_in(p_user_id, p_local_date, p_weight_kg, p_plan jsonb)` → `plans` row, service role only:
writes the day's weight (replacing an earlier one of the same day) and, when `p_plan` is not
null, the new plan with the active one set inactive; returns the active plan.

`streak(p_today date default null, p_user_id uuid default auth.uid())` → integer. Follows
`streak` in `rules.ts`; `p_today` defaults to today in `profiles.timezone`; runs with the
caller's rights (another user's id gives 0). The app calls `rpc('streak')`.

View `badges` (security invoker, one row per user): `user_id`, `first_plate`, `streak_7`,
`first_kg`, `streak_30`, `lost_5kg`, `portion_master` (booleans). The streak badges use the
longest run ever; `first_kg` and `lost_5kg` compare the first plan's start weight with the lowest
weigh-in; `portion_master` needs 20 photographed meals with verdict `eat_part` eaten as advised.
With the history fixture Deniz has 3 of 6, as board 37 shows.

Cron job `reviews`: Monday 09:00 UTC; posts `/functions/v1/review` `{user_id, week_start: last
Monday}` for every profile without a review row for that week.

## Fixture (`supabase/tests/fixtures/reference.ts`)

Being finished by the database builder: option `menu` (a ready menu for the week of 28 December
2026, `changes_used` 1, matching boards 32 and 33) and option `review` (the reviewed week of 21
to 27 December, board 36; needs `history`). The history fixture is adjusted so that 21 to 27
December averages 2,010 kcal; its counts stay (streak 11, four dinners over budget, 23 of 28
meals on plan).

Test users (the reset at 00:40 removed all earlier users):

```sh
deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com'); console.log(await signInCode('deniz-a@example.com'));"
```

`deniz-a@example.com` on "iPhone 17e" (menu screens), `deniz-b@example.com` on "iPhone 17e B"
(progress screens; `{ history: true }`, and `storyDayWeighIn: false` to enter 90.9 kg by hand).
