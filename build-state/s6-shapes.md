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

## The functions (from the server builder, served with the stub on port 54321)

- `GET /functions/v1/barcode?code=<8 to 14 digits>` with the user's session → 200 `{ food }` (a
  `foods` row including `brand`), 404 `not_found`, 400 `invalid`. Stub codes: `8690000000012`
  (Ayran, brand placeholder, 300 ml bottle, 112 kcal, protein 5, carbohydrate 8, fat 7) and
  `8690000000029` (unknown → 404).
- `POST meal-advice` `{ kind: "text", text (1 to 500 characters), slot: null | slot, local_time }`
  → the photo answer's shape with every `advised_fraction` 1, verdict `eat_all`, empty `headline`
  and `explanation`; `slot` is the request's, else the meal the words name, else the clock's, with
  that slot's `budget_kcal`; items matched to the food list (`estimated` false) or the model's
  estimate (`estimated` true). 422 `unreadable` when the text names no food. It never asks a
  question. Stub cases (header `x-stub-case`): `voice` (default: mercimek çorbası 149 and yarım
  ekmek 332, 481 kcal, lunch), `kumru` (an estimate of 580 kcal), `not_food`.
- `POST meal-advice` `{ kind: "label", image: { media_type: "image/jpeg", data }, slot,
  local_time }` → `{ slot, items: [one item, no advised_fraction, food_id null, estimated true] }`;
  422 `unreadable` (dark, blurry, values that fail the checks) or `not_food` (no label). Stub
  cases: `label` (default: Fındıklı gofret 50 g, 270 kcal), `no_label`.
- Both kinds need consent and a trial or subscription (402 otherwise; the free first advice is a
  plate's) and have daily caps: text 30, label 20.

## Food search (D65; applied without a reset, answering)

`rpc('food_search', { p_query, p_lang?: 'tr' | 'en' | 'de' (default 'tr'), p_limit?: int (default
30) })` returns `foods` rows with every column (`id`, `created_at`, `owner_id`, `slug`,
`barcode`, `name_tr`, `name_en`, `name_de`, `category`, `contains`, `portion_label_tr`,
`portion_label_en`, `portion_label_de`, `portion_g`, `kcal`, `protein_g`, `carbs_g`, `fat_g`,
`fiber_g`, `sugar_g`, `sodium_mg`, `in_season`, `recognised_as`, `menu_slots`, `brand`). It
matches the folded query (İ, I, ı, i alike; ş ç ğ ö ü; â î û; case and spaces) in `name_tr` and in
the language's column; own foods first, then names starting with the query, then the shortest;
under 2 folded characters it returns nothing. The chat tool `search_foods` uses it.
