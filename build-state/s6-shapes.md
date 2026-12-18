# Story 6: what the database gives the app

Written by the architect from the server builder's "migration final" message (18 December 2026).
`supabase/migrations/0006_logging.sql` is applied to the local database (with `supabase migration
up`, no reset: every user and row was kept). Later changes are applied without a reset.

- `water_logs` (`id`, `created_at`, `user_id`, `local_date` date, `ml` integer 50 to 2000): own
  rows, select, insert, update, delete. One row per glass (250) or bottle (500); the day's water
  is the sum of `ml` of its rows.
- `exercise_logs` (`id`, `created_at`, `user_id`, `local_date`, `kind` `walk` | `run` | `weights`
  | `other`, `minutes` 1 to 600, `intensity` `light` | `moderate` | `intense`, `kcal` integer ≥ 0,
  which is `exerciseKcal` of `rules.ts`): own rows, all four operations.
- `activity_days` (`id`, `created_at`, `user_id`, `local_date` unique per user, `steps` integer ≥
  0 default 0, `exercise_minutes` 0 to 1440 default 0): own rows, all four; upsert with
  `onConflict: 'user_id,local_date'`.
- `foods.brand` text, nullable, 1 to 60 characters: the brand of a barcode product (board 46);
  null for the food list.
- `rpc('frequent_foods', { p_today? })` (board 47): at most 10 rows `{ food_id | null, name,
  portion_label, grams, category, kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg,
  estimated, times }`: the user's most eaten foods of the last 30 days, grouped by `food_id` (else
  by name), with the values of the latest eaten item at its full portion. `p_today` defaults to
  today in the profile's time zone.
- `rpc('frequent_meals', { p_slot, p_today? })` (board 39, FR-173): at most 3 rows `{ title, slot,
  kcal, times, items }` for meals of that slot eaten twice or more under the same title in 30
  days; `kcal` is the eaten calories of the latest one; `items` is an array shaped like
  `meal_items` (`food_id`, `name`, `portion_label`, `grams`, `category`, `kcal`, `protein_g`,
  `carbs_g`, `fat_g`, `fiber_g`, `sugar_g`, `sodium_mg`, `eaten_fraction`, `estimated`). One tap
  inserts a `meals` row (title, slot) and these items.
- The health score needs nothing new: `day_totals` already has `veg_fruit_items` next to `kcal`,
  `protein_g`, `fiber_g`, `sugar_g`, `sodium_mg`; `day_target(p_date)` gives `target_kcal` and
  `protein_g`.
