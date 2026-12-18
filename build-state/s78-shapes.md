# Stories 7 and 8: what the database gives the app

Written by the architect from the server builder's "migrations final" message (18 December
2026). `0007_guarantee.sql` and `0008_privacy.sql` are applied to the local database with
`supabase migration up` (no reset). Later changes are applied without a reset.

## Tables and functions

- `subscriptions`: `status` `none` | `trial` | `active` | `expired`, `product`, `expires_at`,
  `cancelled`, `verified_at`, and new: `started_at`, `first_amount` numeric(8,2), `currency`.
  Product ids (provisional, `_shared/config.ts`): `dilim_ai_yearly` 849.99 and `dilim_ai_monthly`
  149.99, currency TRY. A session reads its own row.
- `rpc('subscription_access')` (no arguments from the app) → text: `active` (the period runs, also
  with renewal off), `grace` (renewal on, the period ended, the store has not confirmed yet: 72
  hours after the later of `expires_at` and `verified_at` → board 106), `claimed` (a guarantee
  claim that is not rejected ended the paid features → board 113, locked), `none` (locked: board
  102 and the paywall). `guard.ts` and `menus_due` use the same function.
- `guarantee_claims`: `id`, `created_at`, `user_id` (unique), `started_on` date, `amount`
  numeric(8,2), `currency`, `status` `requested` | `refunded_by_store` | `paid_directly` |
  `rejected` (default `requested`), `resolved_at` (null while requested). A session reads its own
  row only.
- `chat_messages.template` also allows `trial_ending` (the trial reminder written to the chat).
- `support_messages`: `id`, `created_at`, `user_id`, `body` (1 to 2000 characters), `answered_at`.
  The app sends through `account` `{ action: "support" }`.
- Bucket `exports`: private, reached only through signed links from `account`.
- `plan_update`, `export_user`, `expired_exports`: service role only.

## Fixture options (`supabase/tests/fixtures/reference.ts`)

Also from the command line: `deno run -A --config supabase/functions/deno.json
supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --subscription=grace`.

- `subscription`: `trial` (default: 7 days by the real clock, product `dilim_ai_yearly`),
  `active` (paid 849.99 TRY, a year left), `cancelled` (paid, renewal off, 20 days left: board
  104), `expired` (trial ended, renewal off), `grace` (paid, renewal on, the period ended an hour
  ago: board 106), `none` (no row: board 102).
- `guarantee`: `claimable` (board 112: 26 of 24 days, 4 of 4 weeks, 0.4 kg), `claimed` (the same
  with a requested claim: board 113), `met` (board 114: 27 days, 2.3 kg), `not_eligible` (board
  115: 19 days, 3 weeks, 0.6 kg). Day 30 is today by the real Istanbul clock, so a claim also
  works on the server; not combinable with `history`, `review` or `menu`. Board 110 (running, day
  12) is the default fixture with `--history` and the app's development clock `?now=2026-12-28`.

## `plan-update` (answers on the shared serve process)

`POST plan-update` with the session; send only the fields that change:
- personal details: `{ height_cm | sex | birth_date | workouts }` (the weight goes through
  `weigh-in` with the choice `same`);
- target, goal, pace: `{ target_weight_kg }`, `{ goal, target_weight_kg }` or `{ pace }`; board
  93's "Yeni bir hedef belirle": `{ target_weight_kg[, pace] }`;
- health conditions: `{ health_conditions: [...] }`; the exclusions screen: `{ exclusions: [...] }`;
  Ramadan: `{ ramadan_mode }`;
- board 57: `{ override: { target_kcal, protein_g, carbs_g, fat_g } }`, and "Diyetisyenin
  önerisine dön": `{ override: null }`.

Response: `{ plan: { target_kcal, protein_g, carbs_g, fat_g, deficit_kcal, target_date, days,
overridden } }`.

## `account` and the store (answer on the shared serve process, which runs with `DEV_PURCHASES=1`)

All `POST account` with the user's session; none of these actions needs consent or a subscription;
an unknown action answers 404 `not_found`.

- `{ action: "dev-purchase", product: "yearly" | "monthly" (default yearly), kind: "trial" |
  "purchase" | "cancel" | "expire" | "restore" }` → 200 `{ subscription: { status, product,
  expires_at, cancelled, started_at, first_amount, currency, verified_at } | null }`. `restore`
  changes nothing and returns the row (null if none); `cancel` or `expire` without a row → 400
  `invalid`; without `DEV_PURCHASES=1` on the server → 404 `not_found` (D66).
- `{ action: "guarantee-claim" }` → 202 `{ claim: { id, created_at, started_on, amount, currency,
  status, resolved_at } }`; a second call returns the same claim; not claimable → 400 `{ error: {
  code: "invalid", status: "running" | "met" | "not_eligible" | "closed" | null } }`; claimable
  but never paid → 400 with status `claimable` and reason `no_payment`.
- `{ action: "export" }` → 202 `{ expires_at }`; the link is e-mailed (no mail provider yet, so
  nothing arrives on this machine).
- `{ action: "delete" }` → 204: files, rows and the auth user are gone; the app then signs out and
  clears its local data.
- `{ action: "support", message: "1 to 2000 characters" }` → 202 `{ id }`.
- `store-webhook` (RevenueCat only; `Authorization: Bearer <STORE_WEBHOOK_SECRET>`): `{
  api_version, event: { type, app_user_id, product_id, period_type, expiration_at_ms,
  event_timestamp_ms, price_in_purchased_currency, currency, … } }` → 200 `{ result: "applied" }`
  or `{ result: "ignored", reason }`. The app must call `Purchases.logIn(<our user id>)` so that
  `app_user_id` is the Supabase user id.
