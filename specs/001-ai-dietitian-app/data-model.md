# Data Model: Dilim AI

Postgres on Supabase. Unless a table says otherwise:

- it has `id uuid primary key default gen_random_uuid()` and `created_at timestamptz not null
  default now()`;
- it has `user_id uuid not null references auth.users on delete cascade`;
- row-level security is on, with one policy: `user_id = auth.uid()` for select, insert, update and
  delete;
- weights are `numeric(4,1)` kilograms, calories are `integer`, grams are `numeric(6,1)`.

`local_date` is the calendar date in the user's time zone at the moment of the event. It is stored
so that "today" and "this week" never depend on the server's clock.

## Enumerations

| Type | Values |
|---|---|
| `sex` | male, female, unspecified |
| `workouts` | 0-2, 3-5, 6+ |
| `goal` | lose, keep, gain |
| `health_condition` | diabetes, hypertension, heart_kidney, thyroid, pregnancy_breastfeeding, eating_disorder_history |
| `obstacle` | consistency, portions, eating_out, sweets, cooking |
| `exclusion` | meat_poultry, seafood, gluten, lactose, nuts |
| `meal_slot` | breakfast, lunch, snack, dinner, evening_snack, iftar, sahur |
| `meal_source` | photo, menu, barcode, label, search, manual, voice |
| `food_category` | protein, vegetable, fruit, bread, grain, dairy, fat, sweet, sugary_drink, drink, mixed |
| `verdict` | eat_all, eat_part |
| `theme` | auto, spring, summer, autumn, winter |
| `units` | metric, imperial |
| `consent_kind` | terms, health_data, marketing, analytics (the switch on board 64, D157, D160 (4)), renewal (a yearly renewal confirmed on Today's card, board 183, D160 (1)); the last two since migration 0026 |
| `note_kind` | pattern, preference, action |
| `subscription_status` | none, trial, active, expired |
| `weather_condition` | clear, cloudy, rain, snow |
| `tone` | gentle, direct |

## Core tables

### profiles

One row per user; `id uuid primary key references auth.users on delete cascade` (no separate
`user_id`).

| Field | Type | Rules |
|---|---|---|
| display_name | text | 1 to 40 characters |
| sex | sex | required |
| birth_date | date | required; age 18 or over, checked by the function that writes it |
| height_cm | smallint | 120 to 230 |
| workouts | workouts | required |
| goal | goal | required |
| target_weight_kg | numeric(4,1) | null when goal is keep; body mass index 18.5 or over |
| health_conditions | health_condition[] | default empty |
| obstacles | obstacle[] | default empty |
| exclusions | exclusion[] | default empty |
| meal_times | jsonb | `{"breakfast":"08:00","lunch":"13:00","snack":"16:30","dinner":"19:30"}`; four keys, `HH:MM` |
| reminders | jsonb | `{"pre_meal":true,"missed_meal":true,"weigh_in":true,"evening":true,"water":false}` |
| language | text | tr, en or de; default tr |
| units | units | default metric |
| timezone | text | default Europe/Istanbul |
| city | text | null or one of the 81 provinces |
| theme | theme | default auto |
| weather_motion | boolean | default true |
| keep_photos | boolean | default false |
| add_burned | boolean | default false |
| show_health_score | boolean | default true |
| ramadan_mode | boolean | default false |
| tone | tone | default gentle; how the dietitian speaks |
| free_advice_used | boolean | default false; set by the server after the first free plate advice |
| rating_prompted_at | timestamptz | null; last time the store's rating request was shown |
| hide_weight_in_groups | boolean | default true |
| expo_push_token | text | null |
| invite_code | text | unique, 8 characters, generated |
| invited_by | uuid | null; references profiles |

### consents

Append-only; the newest row of each kind is the current state.

| Field | Type | Rules |
|---|---|---|
| kind | consent_kind | required |
| granted | boolean | required |
| text_version | text | required |

Policy: select and insert only. No update, no delete.

### plans

| Field | Type | Rules |
|---|---|---|
| start_date | date | required |
| start_weight_kg | numeric(4,1) | 30.0 to 300.0 |
| target_weight_kg | numeric(4,1) | null when keeping |
| energy_need_kcal | integer | from `energyNeed` |
| deficit_kcal | integer | −550 to 1000; negative is a surplus |
| target_kcal | integer | `energy_need_kcal − deficit_kcal`; not below the minimum intake when `deficit_kcal > 0` |
| protein_g, carbs_g, fat_g | integer | from `macros` |
| target_date | date | null when keeping |
| overridden | boolean | true when the user set targets by hand |
| active | boolean | unique partial index: one active plan per user |

Policy: select only. Plans are written by server functions.

### meals

| Field | Type | Rules |
|---|---|---|
| local_date | date | required |
| eaten_at | timestamptz | required |
| slot | meal_slot | required |
| source | meal_source | required |
| title | text | 1 to 80 characters |
| budget_kcal | integer | null when there was no advice |
| advised_kcal | integer | null when there was no advice |
| verdict | verdict | null when there was no advice |
| advice_text | text | null; at most 300 characters |
| ate_as_advised | boolean | null when there was no advice |
| photo_path | text | null unless `profiles.keep_photos` |
| menu_meal_id | uuid | null; references menu_meals on delete set null |

Index: `(user_id, local_date)`.

### meal_items

| Field | Type | Rules |
|---|---|---|
| meal_id | uuid | references meals on delete cascade |
| food_id | uuid | null; references foods on delete set null |
| name | text | required |
| portion_label | text | for example "1 şiş, yaklaşık 150 g" |
| grams | numeric(6,1) | greater than 0 |
| category | food_category | required |
| kcal | integer | 0 or more; the full portion |
| protein_g, carbs_g, fat_g, fiber_g, sugar_g | numeric(6,1) | 0 or more |
| sodium_mg | integer | 0 or more |
| advised_fraction | numeric(2,1) | null, 0, 0.5 or 1 |
| eaten_fraction | numeric(3,2) | 0 to 3; default 1 |
| estimated | boolean | true when nutrition came from the model, not from `foods` |

### foods

No `user_id`. `owner_id uuid null references auth.users on delete cascade`: null for the shared
list, set for a user's own food.

| Field | Type | Rules |
|---|---|---|
| owner_id | uuid | see above |
| barcode | text | null; unique among rows where `owner_id` is null |
| name_tr | text | required |
| name_en, name_de | text | null |
| category | food_category | required |
| contains | exclusion[] | which exclusions this food breaks |
| portion_label_tr | text | for example "1 kase" |
| portion_label_en, portion_label_de | text | null; "1 bowl", "1 Schale" |
| portion_g | numeric(6,1) | greater than 0 |
| kcal | integer | per portion |
| protein_g, carbs_g, fat_g, fiber_g, sugar_g | numeric(6,1) | per portion |
| sodium_mg | integer | per portion |
| in_season | smallint[] | months 1 to 12; null means all year |
| recognised_as | text | null; on a user's own food, the name the photo analysis gave before the user corrected it |
| menu_slots | meal_slot[] | where the menu may use it; empty for products |

Policy: select where `owner_id is null or owner_id = auth.uid()`; insert, update and delete only
where `owner_id = auth.uid()`. Index: trigram on `name_tr`, `name_en` and `name_de` for search. The shared list is seeded
from `data/foods/foods_tr.csv`.

### saved_meals

| Field | Type | Rules |
|---|---|---|
| name | text | 1 to 60 characters |
| items | jsonb | array of objects shaped like `meal_items` rows |
| kcal | integer | sum of the items |

### weekly_menus

| Field | Type | Rules |
|---|---|---|
| week_start | date | a Monday; unique with `user_id` |
| target_kcal | integer | the plan's target when built |
| changes_used | smallint | 0 to 3 |
| status | text | preparing, ready or failed |
| updated_at | timestamptz | set by the `menu` function whenever it changes the row; a menu left in preparing beyond the function's limit counts as failed |

Policy: select only.

### menu_meals

| Field | Type | Rules |
|---|---|---|
| menu_id | uuid | references weekly_menus on delete cascade |
| day | date | inside the menu's week |
| slot | meal_slot | unique with `menu_id` and `day` |
| title | text | required |
| items | jsonb | array of `{food_id, name, portion_label, grams, kcal, protein_g, carbs_g, fat_g}` |
| kcal | integer | sum of the items |
| note | text | the dietitian's cooking note; at most 200 characters |

Policy: select only.

### weigh_ins

| Field | Type | Rules |
|---|---|---|
| local_date | date | unique with `user_id` |
| weight_kg | numeric(4,1) | 30.0 to 300.0 |
| source | text | manual or health |

### weekly_reviews

| Field | Type | Rules |
|---|---|---|
| week_start | date | a Monday; unique with `user_id` |
| weight_change_kg | numeric(3,1) | null when there are not two weigh-ins |
| avg_kcal | integer | average of the days with a logged meal; null when the week has none (D50) |
| meals_on_plan, meals_planned | smallint | |
| went_well | text[] | at most 2 |
| struggled | text[] | at most 2 |
| goal | text | exactly one sentence; at most 120 characters |

Policy: select only.

### dietitian_notes

| Field | Type | Rules |
|---|---|---|
| kind | note_kind | required |
| key | text | stable identifier of the pattern, for example `dinner_over_budget` |
| text | text | at most 160 characters; emptied when the user deletes the note |
| evidence | jsonb | `{"count":4,"period_days":12}`; required for kind pattern |
| effect | jsonb | null, or what the menu and reminders do with it, for example `{"menu_prefer":["chicken"]}` |
| deleted_at | timestamptz | null while active |

Unique partial index on `(user_id, key)` where `deleted_at is null`. Policy: select (deleted rows
included, so screens filter them); update only of `deleted_at`, from null to a value (the user
deletes; the database sets the time and empties the text). Every insert is a server function's,
also for kind preference (the chat tool `remember_preference`): no screen adds a note. A key the
user deleted cannot be inserted again for 30 days; a note the server retires is removed as a row.

### chat_messages

| Field | Type | Rules |
|---|---|---|
| role | text | user or assistant |
| content | text | 1 to 2,000 characters |
| template | text | null, or which templated message this is (morning, pre_meal, missed_meal, evening, nudge, trial_ending; renewal since 0026: the reminder 30 and 7 days before a yearly renewal, D160 (1)) |
| local_date | date | required |
| slot | meal_slot | null; set for pre_meal and missed_meal |
| action | text | null, open_scan, open_menu or open_weigh_in |

Unique partial index on `(user_id, local_date, template, slot)` where `template is not null`, so
a templated message is written once. Policy: select only; messages are written by the chat
function.

### water_logs, exercise_logs, activity_days, day_adjustments

| Table | Fields |
|---|---|
| water_logs | local_date, ml (50 to 2,000) |
| exercise_logs | local_date, kind (walk, run, weights, other), minutes (1 to 600), intensity (light, moderate, intense), kcal |
| activity_days | local_date (unique with `user_id`), steps, exercise_minutes |
| day_adjustments | local_date, delta_kcal (−500 to 0), source_meal_id (references meals on delete cascade) |

### subscriptions

`user_id` is the primary key.

| Field | Type | Rules |
|---|---|---|
| status | subscription_status | default none |
| product | text | null |
| expires_at | timestamptz | null |
| cancelled | boolean | default false; renewal is off but the period is still running |
| started_at | timestamptz | null; when the trial or first period began: day 1 of the result guarantee |
| first_amount, currency | numeric(8,2), text | null; the first payment as the store reported it |
| verified_at | timestamptz | last time the store confirmed the status; access continues for 72 hours after it |

Policy: select only. Written by the store webhook function.

### purchase_ids

`user_id` is the primary key (one row per user, made at sign-up by a trigger on `auth.users`).
`purchase_id` (uuid, unique, random): the id the app gives the purchases provider as the app user
id, in place of the user id, which other users can see (D107). Policy: select own only; the webhook
maps an event's id back to the user.

### guarantee_claims

`user_id` is unique: one claim per person.

| Field | Type | Rules |
|---|---|---|
| started_on | date | day 1 of the guarantee period |
| amount | numeric(8,2) | the first payment, with its currency in `currency` |
| currency | text | ISO code |
| status | text | requested, refunded_by_store, paid_directly or rejected |
| resolved_at | timestamptz | null until refunded or rejected |

Policy: select own row. Written by the `account` function after it has recomputed `guarantee`.

### scan_cache

| Field | Type | Rules |
|---|---|---|
| photo_hash | text | SHA-256 of the photo as sent; unique with `user_id` |
| result | jsonb | the validated `PlateAnalysis` |

No policy for users. Rows older than 30 days are deleted by a scheduled job.

### support_messages

| Field | Type | Rules |
|---|---|---|
| body | text | 1 to 2,000 characters |
| answered_at | timestamptz | null |

Policy: insert and select own rows. Deleted 2 years after `created_at` by `retention_sweep` (D160 (5)).

### ai_calls

| Field | Type | Rules |
|---|---|---|
| route | text | plate, text, label, menu, chat or review |
| model | text | |
| input_tokens, output_tokens, cache_read_tokens, cache_write_tokens | integer | default 0; the four are priced differently, so they are kept apart |
| latency_ms | integer | |
| ok | boolean | |
| local_date | date | for the daily cap |

Deleted 1 year after `created_at` by `retention_sweep` (D160 (5)).

No policy for users (not readable from the app). Index: `(user_id, route, local_date)`.

### ai_models

| Field | Type | Rules |
|---|---|---|
| route | text | primary key; plate, text, label, chat, menu or review |
| model | text | not empty; an OpenRouter id (`provider/model`, `:free` in the free tier) or a bare `claude-...` id |
| model_unpaid | text | null, or not empty; the model for users without access (D122); null is Claude Haiku 5.5 in the paid tier, the free model in the free tier |
| updated_at | timestamptz | default now() |

The model of each route (D120; `model` is for users with access, D122), seeded with `nvidia/nemotron-3.5-super-vl:free`. Row-level security
without a policy and no privilege for the app's roles: only the server (service role) reads it, on
every model call. No row, or a failed read, means the code's default for the tier.

## Community tables (User Story 12)

| Table | Fields | Policy |
|---|---|---|
| groups | name, description, is_private, owner_id (null for the public groups), invite_token | select public groups and groups the user is a member of |
| group_members | group_id, user_id; unique together | select within the user's groups; insert and delete own row |
| posts | group_id, user_id, body (1 to 500 characters) | select within the user's groups, except authors the user blocked; insert own; delete own |
| comments | post_id, user_id, body (1 to 300 characters) | as posts |
| post_likes | post_id, user_id; unique together | select within the user's groups; insert and delete own |
| reports | reporter_id, post_id or comment_id, reason | insert only |
| blocks | blocker_id, blocked_id; unique together | all on own rows |

`public_profiles` is a view exposing, for members of a shared group only: display name, streak,
and weight lost when `hide_weight_in_groups` is false.

## Reference tables (no user data)

| Table | Fields | Policy |
|---|---|---|
| weather_cache | city (primary key), fetched_at, temp_c, high_c, condition | select for signed-in users |
| ramadan_times | city, day; unique together; imsak, iftar | select for signed-in users |

## Views and functions

| Name | Returns |
|---|---|
| `day_totals` (view) | per user and `local_date`: kcal, protein, carbs, fat, fibre, sugar and sodium, each the sum of item value × `eaten_fraction`, and the number of meals |
| `day_target(date)` | the active plan's `target_kcal` plus the sum of that day's `day_adjustments.delta_kcal` |
| `streak()` | the number described by `streak` in the rules contract |
| `badges` (view) | six booleans from meals, weigh-ins and the streak |
| `frequent_foods()` | the user's ten most logged foods in the last 30 days |
| `food_search(query, language, limit)` | foods whose name matches the query with Turkish letters folded (D65): the user's own first, then names that start with the query, then the shortest |
| `frequent_meals(slot)` | up to three meals of that slot the user ate twice or more under the same title in the last 30 days, each with its items, for the add sheet (board 39, FR-173) |
| `ai_calls_today(route)` | count used by the daily cap |
| `retention_sweep(p_now)` (0026, service role only) | deletes support messages older than 2 years, `ai_calls` older than 1 year and `dietitian_lists` replaced more than 12 months before `p_now` (their swaps cascade; the list photo is never stored); returns the three counts. Run every day at 03:30 UTC by the cron job `retention` (D160 (5)) |

## State changes

- **Sign-up**: profile, consents, first weigh-in and plan are written in one transaction; a
  `weekly_menus` row is created with status preparing.
- **Plan change** (weigh-in choice, profile edit, override, new health condition): the active
  plan is set inactive and a new active plan is inserted; menu meals from the next unlogged meal
  onward are rebuilt; `changes_used` is not touched.
- **Menu change**: `changes_used` is incremented only if it is under 3; unlogged menu meals from
  the next meal onward are deleted and replaced.
- **First plate advice**: allowed without a subscription while `profiles.free_advice_used` is
  false; the server sets it to true when that advice is returned.
- **Correction**: when the user corrects a recognised dish and logs the meal, the corrected item
  is saved as the user's own food with `recognised_as`; the user's own foods are part of the
  context of later analyses.
- **Dish disliked on the menu**: a preference note with `effect.menu_avoid` is written and that
  one menu meal is replaced; `changes_used` is not touched.
- **Guarantee claim**: the server recomputes `guarantee`; only the status `claimable` creates a
  claim. The store is asked to refund first; if it has not done so within 14 days the publisher
  pays directly and the status becomes `paid_directly`.
- **Note deleted by the user**: `deleted_at` is set and `text` emptied; the key is not written
  again for 30 days.
- **Consent withdrawn**: a new `consents` row with `granted = false`; server functions refuse AI
  calls for a user whose newest health_data consent is not granted.
- **Account deleted**: stored photos and exports are removed, then the auth user; every table
  cascades.

## Added on 22 December 2026 (migration 0019, D136)

- `meal_proposals`: a meal the dietitian proposed in the chat and the user has not yet confirmed.
  `user_id`, `local_date`, `slot`, `title`, `items` (1 to 6, shaped like `meal_items`, values from
  the food list), `kcal`, `state` (`open`, `logged`, `replaced`), `meal_id`. One open proposal per
  user. The user reads their own rows and writes none; the chat function writes with the service
  role. Deleted with the user. It is the user's data: the export includes it.
- `chat_messages.proposal_id` and `chat_messages.water_glasses` (1 to 4): what an answer did, so
  the app draws the card and the chip from the history. `action` also allows `open_plan`, `open_add`.
- `meal_source` gains `chat`.
- Function `log_meal_proposal(p_proposal, p_local_date, p_eaten_at)`: the tap on "Kaydet". Claims
  the caller's open proposal of that day and writes the meal and its items in one transaction;
  returns `logged`, `used`, `replaced`, `lapsed` or `not_found`. A second tap logs nothing.
- Function `close_meal_proposal(p_proposal)` (migration 0020): the tap on "Düzelt"; the caller's open
  proposal becomes `replaced`. Returns `replaced`, `used` or `not_found`.
