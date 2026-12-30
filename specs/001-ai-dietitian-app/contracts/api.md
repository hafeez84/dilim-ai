# Contract: server functions

Supabase Edge Functions under `/functions/v1/`. Simple reads and writes (meals, items, water,
exercise, weigh-in history, saved meals, own foods, settings, community) go straight to the
tables through the Supabase client and row-level security; they have no function.

## Common rules

- Functions called by the app require the user's session token. Functions called by cron or by a
  webhook require a secret and are marked so.
- Before any AI call a function checks, in this order: health-data consent is granted (403
  `consent_required`), a trial or subscription is active (402 `subscription_required`), the
  daily cap for the route is not reached (429 `daily_limit`).
- A subscription counts as active until `expires_at`, also when it was cancelled, and for
  72 hours after `verified_at` when the store cannot be reached.
- The first plate advice of an account skips the subscription check: `meal-advice` accepts a
  `plate` request while `profiles.free_advice_used` is false and then sets it to true.
- The user's local date is worked out on the server from its own clock and `profiles.timezone`
  (Europe/Istanbul when unknown), so a client cannot move its daily cap to another day.
- The daily cap counts requests, not model calls: every accepted check is one request, kept for
  24 hours (`ai_reservations`, `reserve_ai_call`), whether it then makes none (a cache hit), one or
  several model calls (a chat message with tools), and whether it fails. `ai_calls` is the cost log
  and is not counted (D109). The caps of `config.dailyCaps` are numbers of requests.
- Three actions that are not model calls have a limit per user in a rolling 24 hours, counted from
  the moment the request is accepted (also when the work then fails): `account` `export` 3,
  `account` `support` 5, `barcode` 200. Over the limit: 429 `daily_limit` with `limit` set to that
  number (D105; `config.rateLimits`, `take_rate_slot`).
- Errors are `{ "error": { "code": string, "message": string } }`. Messages are for logs; the app
  maps codes to the designed screens.
- Numbers in responses come from `rules.ts` or are recomputed by it. See
  [rules.md](./rules.md).

| Code | HTTP | Screen |
|---|---|---|
| `not_food`, `unreadable` | 422 | 41 Scan failed |
| `ai_unavailable` | 503 | 41 Scan failed, with the typing option |
| `daily_limit` | 429 | 90 Daily limit reached; the error carries `limit`, the route's daily cap, which the screen shows |
| `subscription_required` | 402 | 20 Free trial; Today shows board 102 |
| `consent_required` | 403 | 64 Privacy and data |
| `no_changes_left` | 409 | 32 Weekly menu, change button unavailable |
| `invalid` | 400 | inline message on the screen that sent the request |
| `unauthorized` | 401 | 70 Sign in (the session is missing or no longer valid) |
| `not_found` | 404 | the screen's own empty state (a barcode that is not known) |
| `internal` | 500 | the general retry message; the response carries no detail |

## `POST onboarding-complete`

Since D87 the body may carry `invite_code` (optional string). After trimming and upper-casing, a code of 8 characters from 0-9 and A-Z that belongs to another profile sets the caller's `profiles.invited_by`, once: a value already set is never overwritten. A malformed, unknown or own code is ignored and the call succeeds as without it. The answer carries `invited` (boolean): whether this call made the link. No reward is granted (the reward is not decided).

Writes the profile, consents, first weigh-in and plan, and starts the first menu.

```json
{
  "display_name": "Deniz",
  "sex": "male", "birth_date": "1996-03-14", "height_cm": 178, "workouts": "0-2",
  "weight_kg": 92.0, "goal": "lose", "target_weight_kg": 80.0,
  "health_conditions": [], "obstacles": ["portions"], "exclusions": ["seafood"],
  "meal_times": {"breakfast": "08:00", "lunch": "13:00", "snack": "16:30", "dinner": "19:30"},
  "pace": "slow",
  "consents": {"terms": "2026-12-17", "health_data": "2026-12-17", "marketing": false},
  "local_date": "2026-12-17", "timezone": "Europe/Istanbul", "language": "tr"
}
```

Response 200:

```json
{
  "plan": {"target_kcal": 2050, "protein_g": 140, "carbs_g": 220, "fat_g": 68,
           "deficit_kcal": 550, "target_date": "2027-06-03", "days": 168},
  "menu_status": "preparing"
}
```

`invalid` when the user is under 18, the target weight is below the minimum, a required consent
is missing, or `pace` is not among the options `paceOptions` returns for this profile.

## `POST meal-advice`

Turns a plate photo, a sentence, a label photo or a corrected item list into a draft meal with
advice. It stores nothing except the photo when `keep_photos` is on. The app writes the meal when
the user confirms.

Request, exactly one of `image`, `text`, `items`:

```json
{
  "kind": "plate",
  "image": {"media_type": "image/jpeg", "data": "<base64>"},
  "slot": null,
  "local_time": "2026-12-28T19:34:00+03:00"
}
```

- `kind`: `plate` (photo of food), `label` (photo of a nutrition label), `text` (typed or spoken
  sentence), `items` (the user corrected the estimate; send the edited `items` and an optional
  `note`).
- `slot`: null lets the server choose by `local_time` (FR-030): the open slot whose time is
  within 120 minutes; with none near, the afternoon snack while it is empty and dinner time has
  not come, otherwise the evening snack.
- `local_time` is the phone's wall-clock time and decides the day and the slot; it is not
  checked against the server's date (the daily cap is, see the common rules), so a day can be
  replayed in tests.
- The app resizes photos to at most 1,568 pixels on the long edge, JPEG, before sending.

Response 200:

```json
{
  "slot": "dinner", "title": "Akşam yemeği",
  "budget_kcal": 650, "plate_kcal": 850, "advised_kcal": 585, "left_after_kcal": 185,
  "verdict": "eat_part", "headline": "Hepsini bitirme",
  "explanation": "Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.",
  "over_budget_minimum": false,
  "macros_advised": {"protein_g": 38, "carbs_g": 36, "fat_g": 32},
  "items": [
    {"name": "Adana kebap", "portion_label": "1 şiş, yaklaşık 150 g", "grams": 150,
     "category": "protein", "kcal": 380, "protein_g": 30, "carbs_g": 2, "fat_g": 28,
     "fiber_g": 0, "sugar_g": 0, "sodium_mg": 620,
     "advised_fraction": 1, "food_id": "…", "estimated": false}
  ],
  "photo_path": null
}
```

When an item of the analysis fails the range checks it is left out and the response also
carries `"dropped_items": [names]`; the app then opens the correction screen (board 42).

Kind `items` makes no model call, so only the consent check applies to it: it is the
correction of an advice the user already has.

For `kind: "label"` the response is `{ "slot": …, "items": [one item] }` with the label's values
(`food_id` null, `estimated` true) and no advice fields. The portion is the package when it is
500 g or less, otherwise the printed amount. 422 `unreadable` (dark, blurry, values that cannot be
right) or `not_food` (no label). The label photo is neither cached nor kept.

For `kind: "text"` (`"text"`: 1 to 500 characters) the response has the photo answer's shape and
no advice: every `advised_fraction` is 1, `advised_kcal` equals `plate_kcal`, `verdict` is
`eat_all`, `headline` and `explanation` are empty and `over_budget_minimum` is false. `slot` is the
request's, else the meal the words name, else the clock's, with that slot's `budget_kcal`. Items
matched to the food list carry its values (`estimated` false); the others are the model's
estimate (`estimated` true). 422 `unreadable` when the text names no food. This kind never
returns questions. A meal logged from it (voice, the search screen's estimate) stores null in
its advice columns.

`text` and `label` make a model call: they need consent and a trial or subscription and have
their own daily caps (30 and 20). The free first advice is a plate's only.

**Questions.** When the analysis returns questions and the request has no `answers`, the
response is `{ "questions": [{"key": "rice_fat", "text": "Pilav neyle pişti?", "options":
["Tereyağı", "Sıvı yağ", "Yağsız", "Bilmiyorum"]}] }` (at most two) and no advice. The app shows
board 100 and sends the same request again with `"answers": {"rice_fat": "Tereyağı"}`, or with
`"answers": {}` when the user skips; the second response always contains advice.

**Same photo, same result.** The function hashes the photo; a hit in `scan_cache` for this user
is returned without a model call (answers, if any, are part of the key; skipped questions
reuse the first analysis). The cache holds the analysis; the advice is computed again with the
current budget.

The explanation comes from the model when its proposed fractions pass `validateAdvice`;
otherwise the fractions come from `fitPlate` and the explanation from a template.

## `POST chat`

Request `{ "message": "Akşam dışarıdayım, kebapçıya gidiyoruz.", "local_time": "…" }`.
Response: a server-sent event stream.

```text
event: delta   data: {"text": "Sorun değil. "}
event: done    data: {"message_id": "…", "action": "open_scan"}
```

Each `delta` is a whole sentence; a delta after the first starts with its own space, so the
app appends them. The user message and the final assistant message are stored in
`chat_messages` together, only when the answer completes. A failure before the first sentence is
an ordinary JSON error; a failure after it ends the stream with
`event: error   data: {"error": {"code": "ai_unavailable", "message": "…"}}` and no `done`, and
nothing is stored. An answer is cut at the last whole sentence that fits 2,000 characters, and a
sentence with a calorie number that is not in the context, the conversation or a tool result is
left out.

Request `{ "sync": true, "local_time": "…" }` makes no model call: it writes the templated
messages that are due today and not yet written (morning greeting, pre-meal, missed meal, evening
summary) and returns 204. The app sends it when the chat opens and when a reminder is tapped.
Windows by `local_time`: the morning greeting from 05:00 to 11:59; the pre-meal message from
15 minutes before a meal until 30 minutes after it while the meal is not logged; the missed-meal
question from 30 to 120 minutes after the meal time while it is not logged; the evening summary
from 21:30. A message whose window has passed is not written later. `sync` needs consent only.

## `POST menu`

Request `{ "action": "change" }` or `{ "action": "dislike", "menu_meal_id": "…" }` from the app, or `{ "action": "generate", "user_id": "…",
"week_start": "2027-01-04" }` and `{ "action": "rebuild", "user_id": "…" }` from cron and other
functions (secret).

The app may also send `{ "action": "generate", "exclusions": ["seafood"] }` (or without
`exclusions`) for a signed-in user who has no menu for the current week: the first menu, asked for
when the exclusions question is answered or skipped. The function writes the exclusions to the
profile first. With a menu already there it returns `invalid`.

`dislike` replaces that one meal at the same calories, writes a preference note that keeps the
dish out of later menus, and does not count as a change.

Response 202 `{ "status": "preparing", "changes_left": 1 }`. The work continues in the
background; the app polls `weekly_menus.status`. `no_changes_left` (409) carries
`{ "renews_on": "2027-01-04" }`.

The status of a menu: `preparing` is written before the 202 answer (for a cron `generate` the row
is inserted then); a second request on a menu that is preparing answers `invalid`. `ready`: the
new meals replace the old ones in one upsert, a change counts one, `updated_at` is set. `failed`:
the reply stayed invalid after one retry and scaling, or the work broke; the old meals are
untouched and nothing is counted. A failed menu with meals is shown as it was and a change may
start again; a failed menu without meals lets the app send `generate` again. A menu `preparing`
for more than 10 minutes (`updated_at`) counts as failed, for the server and for the app's
polling alike.

A change or rebuild replaces only meals whose day has not passed and that have nothing logged;
`rebuild` for a user without a menu this week answers 400 `invalid` (nothing to rebuild), and a
change with nothing left to replace answers `invalid` and is not counted. The preference note of
a dislike has the key `menu_avoid_<food slug>` and the effect `{ "menu_avoid": ["<slug>"] }`.

## `POST weigh-in`

Request `{ "weight_kg": 90.9, "local_date": "2026-12-28", "choice": "same" }` with `choice` one
of `same`, `faster`, `slower`. The app shows the options from its own copy of `rules.ts`; the
server recomputes them and rejects a choice that is not offered.

Response 200 `{ "plan": { "target_kcal", "protein_g", "carbs_g", "fat_g", "deficit_kcal",
"target_date", "days" }, "review_status": "preparing" | "none", "target_reached": false }`.
`days` are the days left from the weigh-in date (null with no target date); `review_status` is
`preparing` when this call started last week's review; `target_reached` true sends the app to
board 93, and the stored plan then keeps the weight (no deficit, no target date). A changed
target rebuilds the menu; a first weigh-in of the week starts the weekly review. A choice that is
not offered answers `invalid` and nothing is written.

## `POST plan-update`

Request: any subset of the profile fields that affect the plan (`height_cm`, `workouts`, `sex`,
`birth_date`, `goal`, `target_weight_kg`, `health_conditions`, `exclusions`, `ramadan_mode`;
meal times are a setting the app writes straight to `profiles.meal_times`), or `{ "override": {"target_kcal": 1900, "protein_g": 140, "carbs_g": 190,
"fat_g": 64} }`, or `{ "override": null }` to return to the calculated plan.

Response 200 `{ "plan": { … } }`. `invalid` when an override is below the minimum intake.

## `POST review` (secret, or the user for their own last week)

Request `{ "user_id": "…", "week_start": "2026-12-21" }`. Computes the week's statistics, asks
the model for the review and the notes, validates them and writes `weekly_reviews` and
`dietitian_notes`. Response 200 `{ "status": "ready" }`.

## `GET barcode?code=8690000000000`

Returns `{ "food": { … } }` (a `foods` row, with `brand`): the caller's own food with that code
first, then a stored product; otherwise the code (8 to 14 digits, else 400 `invalid`) is looked
up once in Open Food Facts, checked, stored as a shared food and returned. 404 `not_found` leads
to the label photo or manual entry; it is also the answer when the product database cannot be
reached or refuses, with the error logged. The lookup needs a session and no subscription, and
makes no model call.

Before a product is stored it must have a name, energy of at most 900 kcal per 100 g that agrees
with its macros (a value in kJ is refused), no macro above 100 g per 100 g and no more sugar than
carbohydrate; missing fibre, sugar or salt count as 0. The same check applies to a label reading.

## `POST account`

`{ "action": "export" }`: builds one JSON file of all the user's rows, stores it privately for
7 days and e-mails a link to the account's address. Response 202.

`{ "action": "delete" }`: removes the user's stored files, then the auth user. Response 204.
It does not touch the store subscription; the app warns about that first (board 79).

`{ "action": "guarantee-claim" }`: recomputes `guarantee` from the user's records. When the
status is `claimable` it writes `guarantee_claims`, asks the store for the refund and notifies
the publisher, and access to the paid features ends; any other status returns `invalid` with
that status. A second claim returns the first. Response 202.

`{ "action": "support", "message": "…" }`: stores the message in `support_messages` and e-mails
it to the support address with the user's id. Response 202.

## `POST store-webhook` (secret)

Receives subscription events from the purchases provider and upserts `subscriptions`. The event's
`app_user_id` (or one of its `aliases`) is the user's secret `purchase_id` (`purchase_ids`), never
the user id; an event whose id matches no `purchase_id` is answered 200 and ignored (D107).

## Scheduled jobs

Cron lives in the database (`pg_cron` calling functions through `pg_net`, secrets in Vault). Each
job is created by the migration of the story it belongs to.

| Job | When | Does |
|---|---|---|
| menus | Sunday 21:00 UTC, then every 10 minutes until done | calls `menu` (generate) for each user without next week's menu, 200 users a run |
| reviews | Monday 09:00 UTC | calls `review` for each user without a review of last week |
| push | every day 07:00 UTC | calls `push-jobs`: inactivity nudges, trial-ending reminders, yearly renewal reminders 30 and 7 days before (D160 (1)), old export files removed. Answers `{ nudges, trial_reminders, renewal_reminders, exports_removed }`, each reminder count as `{ reminded, pushed, cleared }` |
| retention | every day 03:30 UTC | SQL only: `retention_sweep(now())` (migration 0026, D160 (5)) |
| weather | every 3 hours | calls `weather-refresh` for the cities in use |

`push-jobs` and `weather-refresh` take no request body and require the secret.

## Added on 22 December 2026 (D136)

The app confirms a meal proposed in the chat with the database function
`log_meal_proposal(p_proposal, p_local_date, p_eaten_at)` (data-model.md), not with an Edge
Function. The chat function's stored messages carry `proposal_id` and `water_glasses`.

The chat stream's `done` event carries, beside `message_id` and `action`, `proposal` (the stored
proposal of this answer: id, local_date, slot, state, items with name, portion_label and kcal; or
null) and `water_glasses` (1 to 4, or null), so the card and the chip are drawn with the answer.
"Düzelt" calls the database function `close_meal_proposal(p_proposal)` (migration 0020): it sets
the caller's open proposal to `replaced` and returns `replaced`, `used` or `not_found`. When an
answer fails, the water `log_water` added during it is deleted again.

## Added on 29 December 2026: the dietitian's list (D143, D152, D153)

`POST list-read` (user session). Consent and a daily cap of 5 (`ai_reservations`, route `list`)
are checked; no subscription, as the list is read during the onboarding.

- `{ kind: "photo", image: { media_type: "image/jpeg", data } }`: the model (route `list`)
  transcribes the list; code matches every line to a food and its exchange group and counts its
  calories (`_shared/dietitianList.ts`). The list is stored in `dietitian_lists` with status
  `read`; the photo is not kept. Response: `{ id, week, notes, slots, day_kcal: { min, max },
  to_check }`. Each slot is `{ title, kind, start, end, options }`, each option `{ days_min,
  days_max, items, kcal }`, each item the line as read (`text, amount, unit, name, fixed, note,
  confidence`) with `status` (`ok`, `unread`, `no_food`, `no_amount`; only `ok` lines count),
  `food_id, group, multiple, grams, kcal`. `to_check` counts the lines that are not `ok`.
  Errors: `unreadable` (dark, blurry, not a list), `ai_unavailable`, `daily_limit`,
  `consent_required`.
- `{ kind: "line", text }`: one line the user corrected (board 173), parsed and counted without a
  model call. Response: `{ item }`.

The app confirms a list by setting its row to `confirmed` with `confirmed_at` (at most one per
user; the previous one is set to `replaced` with `replaced_at` first), through row-level security.

`POST list-swap` (user session), `{ list_id, slot, option, item }` (indexes into the stored
slots): `{ item: { food_id, group, kcal }, swaps: [{ food_id, name, multiple, portion_label,
grams, kcal, delta_kcal, in_list }] }`, at most five foods of the same exchange group served in
that slot, none of the user's exclusions, one or half a portion within 10 % of the line's
calories, foods on the list first, then the closest. Empty for group `none` (board 176). No model
call. The app stores the chosen swap in `list_swaps` for the day.
