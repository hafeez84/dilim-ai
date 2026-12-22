# Research: Dilim AI

Decisions taken for the plan, each with its reason and the alternatives rejected. Facts marked
**checked** were read in the provider's current documentation on 2026-12-17. Items marked
**to verify** must be looked up in current documentation by the task that uses them; library
versions are pinned then, not here.

## 1. Backend: Supabase

**Decision**: the whole backend runs on one Supabase project in `eu-central-1` (Frankfurt):
Postgres with row-level security, Auth, Storage, Edge Functions (TypeScript on Deno) and Cron.

**Rationale**: it covers every backend need of the spec with one platform and one bill, and the
app talks to the database directly for simple reads and writes, so only AI and privileged work
needs functions.

Checked facts:

- Edge Function limits: 256 MB memory; 2 seconds of CPU time per request (waiting for the AI
  provider is not CPU time); a request must start responding within 150 seconds; a worker lives
  up to 150 seconds on the Free plan and 400 seconds on Pro. Work can continue after the response
  with `EdgeRuntime.waitUntil`.
- Scheduled jobs: `pg_cron` runs SQL that calls a function through `pg_net`; the function URL and
  key are read from Vault.
- Push: an Edge Function can send through the Expo push service using an access token stored as
  a function secret.
- Sign-in: Apple through the native Apple sheet and `signInWithIdToken`; Google through the
  native Google sheet and `signInWithIdToken`; e-mail through `signInWithOtp`.
- Regions: there is no region in Turkey. European regions are Frankfurt, Ireland, London, Paris,
  Zurich and Stockholm.

Consequences:

- A plate analysis is one request that returns in seconds: well inside the limits.
- A weekly menu is long output: the function answers 202 at once and finishes in the background;
  the Pro plan's 400 seconds is the ceiling for one menu.
- Sunday-night menus fan out as one function call per user from `pg_cron`, 200 users per run, so
  no queue service is needed.
- Health data is stored in the EU and processed by the AI provider outside Turkey. Both are
  cross-border transfers under KVKK and need counsel-approved consent wording before launch.

To verify: e-mail code sign-in needs the e-mail template to show the six-digit token; production
needs a custom SMTP sender because the built-in mailer is rate-limited; current Pro plan price.

**Alternatives considered**: a custom Node server on a cloud host (more to run, no benefit yet);
Firebase (no relational model for the plan and menu data, weaker row-level rules for this
shape); a Turkish host (no managed platform with the same scope; would mean running Postgres,
auth and functions ourselves).

## 2. App: Expo (React Native, TypeScript)

**Decision**: one Expo app for iOS and Android with file-based routing; development builds, not
Expo Go, because sign-in, purchases, health data and widgets need native modules.

**Rationale**: one codebase for both stores; the Supabase and purchases SDKs support it; the
boards map one to one onto route files.

**Alternatives considered**: Flutter (equally capable; weaker fit with the TypeScript rules
module that must be shared with the server); two native apps (double the work).

To verify at task time: current Expo SDK version; camera and barcode module; notification
scheduling API; the health-data libraries for HealthKit and Health Connect; widget support
(needs native targets: WidgetKit on iOS, an app widget on Android).

## 3. AI: Claude through the Anthropic API

**Decision**: six routes (plate, text, label, menu, chat, review) called from Edge Functions with
the official TypeScript SDK. Fixed-shape answers use structured outputs; chat uses tools. The
contract is [contracts/agent.md](./contracts/agent.md).

**Rationale**: one model family handles Turkish text, food photos, structured output and tool
use; each route is a single call or a short tool loop, which fits Edge Function limits. A hosted
agent platform is not needed because nothing here needs a sandbox or long-running sessions.

Checked facts (Claude API reference, 2026-12-17): model IDs and prices below; structured outputs
are supported on all three current models; the minimum cacheable prompt is 512 tokens; forced
tool choice is rejected and thinking cannot be disabled on `claude-opus-5-5`; high-resolution
images cost up to about 4,800 tokens, images at 1,568 pixels about 1,600.

### Cost per active user

Assumptions per user per day: 3 plate photos (1,600 image tokens and 1,200 context tokens each,
700 tokens out), 6 chat messages (1,000 new tokens in, 350 out), 1 typed or spoken log, a weekly
menu plus one change a week (2,500 in, 4,000 out each), one weekly review (3,000 in, 800 out);
about 60,000 tokens a day read from cache. Cache writes are ignored. These are estimates from
assumed token counts, to be replaced by the real numbers in `ai_calls`.

| Model for every route | Price per million tokens (in / out) | Estimated cost per active user per month |
|---|---|---|
| `claude-opus-5-5` | $4 / $20 | about $5.80 |
| `claude-sonnet-5-5` | $2 / $10 | about $3.10 |
| `claude-haiku-5-5` | $0.10 / $0.50 | about $0.15 |
| Haiku for plate, text, label and chat; Opus for menu and review | | about $1.00 |

**Decision** (changed 17 December 2026, decisions.md D3): the defaults in `models.ts` are
`claude-haiku-5-5` for plate, text, label and chat and `claude-sonnet-5-5` for menu and review,
about $0.60 per active user per month by the estimate above. Opus on every route cannot be paid
for at the decided price. The defaults are provisional: the evaluation sets, run on all three
models with the owner's approval of the cost, decide what each route finally uses.

**What the decided price leaves** (17 December 2026; 1 USD = 51.31 TL that day; the stores keep
15% from small publishers, 30% otherwise):

| Plan | Price | In dollars | After a 15% store share, per month |
|---|---|---|---|
| Yearly | 849.99 TL | about $16.57 | about $1.17 |
| Monthly | 149.99 TL | about $2.92 | about $2.48 |

Cal AI charges 999.99 TL a year. At the yearly price a subscriber brings in about $1.17 a month,
so only the Haiku setup (about $0.15) or the mixed setup (about $1.00) covers its own AI cost;
Sonnet or Opus on every route would cost three to five times what the subscriber pays. The
model choice is therefore also a price decision, and the estimates above must be replaced by
measured numbers before launch. Taxes and refunds under the result guarantee come on top.

Later saving, not built now: weekly menus and reviews are not urgent and could run through the
Batches API at half price.

**Photo size**: the app sends photos at 1,568 pixels on the long edge. The `plates` evaluation
set is also run at 2,576 pixels once; the larger size is adopted only if it clearly improves
calorie error.

## 4. Where the numbers come from

**Decision**: one pure TypeScript file, `rules.ts`, with no imports, used by the server functions
and by the app. Its contract and an executable check are in `contracts/`.

**Rationale**: the pace screen is shown before the account exists, and no health data may leave
the phone before consent (Constitution III), so the calculation must run on the phone; the
server must be able to recompute it (Constitution I). A single file without imports can be loaded
by both runtimes.

**Alternatives considered**: a public function that calculates the plan (sends health data
before consent); anonymous accounts during sign-up (linking them to Apple or Google identities
adds failure cases); two implementations (they would drift).

To verify: the app importing a file from `supabase/functions/_shared/` through the bundler's
watch folders. Fallback: a copied file with a check that fails the build when the two differ.

## 5. Food knowledge

**Decision**: a `foods` table seeded with 305 Turkish dishes and staples (household portion,
grams, calories, macros, fibre, sugar, sodium, category, exclusions, season, menu slots; names
and portion labels in Turkish, English and German). The list is given to the model as
reference; where the model matches a dish, nutrition comes from the table and only the portion
size is estimated.

**Rationale**: the model is good at recognising dishes and worse at consistent nutrition values;
anchoring to a reviewed table removes most of the variance and makes search, menus and advice
agree with each other.

**Source** (decided 17 December 2026, built in `data/foods/`): every food is a recipe of raw
ingredients in grams per portion, and its nutrients are the sum of its ingredients. Ingredient
values come from USDA FoodData Central, SR Legacy (public domain, CC0; USDA asks to be cited).
The recipes were written for this project. `data/foods/README.md` lists the method, the
stand-ins used where USDA has no Turkish product, and the limits. Sixteen dishes that appear
on the boards were compared with the boards' values: fifteen are within 3%, white cheese is 11%
lower.

**Alternatives considered**: TürKomp, the national food composition database, would be the
better source for Turkish products, but its site could not be reached on 17 December 2026 and
its terms of use are unverified; the same holds for the Ministry of Health's guideline (TÜBER).
Typing in finished calorie values from web pages was rejected: no licence and no way to check.

**Open**: a registered dietitian reviews `data/foods/dishes/` before launch.

## 6. Barcodes

**Decision**: look the code up in Open Food Facts from a function, store the product in `foods`,
and fall back to a label photo read by the `label` route, then to manual entry.

**Rationale**: free and open; coverage of Turkish products is partial, which is why the label
photo exists.

Checked on 17 December 2026 (openfoodfacts.org): the data is under the Open Database License.
Commercial use is allowed with attribution ("Open Food Facts" named in the app); a changed copy
of the database must be shared under the same licence; the API asks for one call per real scan
by a user and a User-Agent that names the app. Storing looked-up products next to our own foods
makes that part of the table a derived database, so product rows are kept apart by their
`barcode` and can be published on request.

To verify: its coverage of Turkish barcodes on a sample of 50 products.

## 7. Reminders

**Decision**: fixed-time reminders (before meals, missed meal, weigh-in, evening summary, water)
are scheduled on the phone as local notifications and rescheduled whenever meal times, settings
or a logged meal change. Server pushes are used only for events that start on the server:
inactivity nudges, trial ending, replies in groups.

**Rationale**: local notifications are on time, work without a connection and need no server
(Constitution V). The missed-meal reminder is a local notification that is cancelled when the
meal is logged.

## 8. Subscriptions

**Decision**: RevenueCat handles purchases on both stores; its webhook updates `subscriptions`;
functions read that table before every AI call.

**Rationale**: one SDK instead of two store integrations plus receipt validation.

To verify: current SDK setup for Expo, webhook authentication, trial and promotional
entitlement handling (for the invite reward), and pricing.

**Result guarantee** (decided 17 December 2026; rule in contracts/rules.md, `guarantee`): the
publisher cannot make Apple refund a purchase; only the buyer can ask, and Apple decides. On
Google Play the publisher can refund from the console. So a claim works like this: the app
records it, the store is asked (on iOS through the system's refund request, on Android by the
publisher), and if the money has not come back within 14 days the publisher pays it by bank
transfer and keeps the record. A refund the publisher pays itself costs the full price, because
the store keeps its share. To verify before building: that the purchase SDK can open Apple's
refund request from inside the app, and what the stores' rules say about promising refunds.

## 9. Weather, location and Ramadan times

**Decision**: weather is fetched on the server per city every three hours into `weather_cache`;
the app only reads its city's row. Location is used once to pick the city; coordinates are never
stored. Ramadan times come from a table loaded once a year per city.

**Decided on 22 December 2026**: MET Norway for the weather (D130) and Diyanet's own table for the times (D129). Before that, open: the weather provider (candidates: Apple WeatherKit REST, OpenWeather, Open-Meteo's
commercial plan; requirement: commercial use allowed) and the source of imsak and iftar times
(must be the official Diyanet times; a calculated time may differ by a minute or two).

## 10. Other decisions

| Topic | Decision | Reason |
|---|---|---|
| Daily totals | a database view over `meal_items` | no stored aggregates to keep in sync |
| Streak and badges | computed from meals and weigh-ins | no tables to maintain |
| Voice | on-device speech to text, then the `text` route | no audio leaves the phone |
| Offline | photos queued in app storage, sent when online | board 83 promises it |
| Photos | sent in the request body; stored only when `keep_photos` is on | Constitution III |
| Menu readiness | the app polls `weekly_menus.status` | simpler than a live connection |
| Languages | Turkish, English and German at launch; Turkish is written first and the other two are translations, checked by a test for missing keys | Constitution VII, owner's decision of 17 December 2026 |
| E-mail | one transactional provider for sign-in codes and the export link | required for production sign-in |
| Analytics | only `ai_calls` plus the stores' own statistics | nothing else is needed yet |
| Community moderation | reports table read by the owner's team in the dashboard | no admin app yet |
| Android | Apple sign-in is not offered on Android | not required there |

## 11. Changes that came from the competitor study

**Decision**: sign-up asks nine questions; the first plate advice is free; the trial screen shows
full amounts and dates; tracking by hand stays free without a subscription; a subscription that
cannot be verified keeps access for 72 hours; identical photos return a cached result; the model
may ask up to two questions before advising.

**Rationale**: these answer the most frequent complaints in 1,186 low-star reviews of the five
leading apps (`research/top5-complaints.md`). Two have a cost side: the free first advice is one
model call per new account, and free tracking uses no model calls at all.

**Alternatives considered**: a hard paywall after sign-up, as Cal AI and Mealbird do (earns, but
is the most punished pattern in reviews); a free trial without a payment method (more trials,
fewer conversions, and model cost with no card on file).

## 12. Accounts and things the owner must provide

Apple Developer account; Google Play developer account; Supabase project (Pro for production);
Anthropic API key; RevenueCat account; Expo account for builds and push; an e-mail sender; Google
Cloud OAuth client for Google sign-in; legal texts; a registered dietitian for the sign-off.

**The publisher is the owner as a person** (decided 17 December 2026). What follows from it:
both store accounts are individual accounts, so the owner's legal name is shown as the seller;
the owner personally is the data controller named in the KVKK texts (the notice on board 65
has the placeholders for name, address and contact e-mail); income from the stores is the
owner's personal income. To ask the accountant and the lawyer, not checked by me: tax
registration for that income, whether a data controller must register with VERBİS, and personal
liability for a product that gives dietary advice. Moving to a company later means
transferring the app between store accounts, which both stores allow.

## 13. Name

**Decision** (17 December 2026): Dilim AI. "Dilim" is a slice: it is what the logo shows (a
plate with a wedge), it says "portion" without saying "diet", and it is written without
Turkish letters, so it reads the same in English and German.

Checked with `research/namecheck.py` on the App Store (Turkey and United States) and Google
Play: no app is called Dilim AI; the only apps with "Dilim" in the name are education apps.
The first working name (Fit AI) and three other candidates (Diyet AI, Tabak AI, Porsi) are in
use. Results are in `research/data/namecheck-2026-12-17*.txt`.

Not checked: the trademark register (TÜRKPATENT). The addresses dilim.app, dilim.ai and
dilimai.com are registered by others; dilimapp.com and getdilim.com had no DNS record on that
day, which is a hint and not proof that they are free.

## 14. Dependencies, one line each

The constitution asks for a reason for every dependency. Anything not listed here must not be
added without a line.

App (`mobile/package.json`):

| Package | Why it is there |
|---|---|
| `expo`, `react`, `react-native`, `react-dom` | The platform (section 2) |
| `expo-router`, `react-native-screens`, `react-native-safe-area-context`, `expo-linking`, `expo-constants` | Navigation by files and the pieces Expo Router requires |
| `expo-font`, `@expo-google-fonts/inter`, `expo-splash-screen`, `expo-system-ui` | Inter, the brand font, loaded before the first screen on the dark canvas |
| `@supabase/supabase-js` | The client for sign-in, tables and functions |
| `expo-secure-store`, `@react-native-async-storage/async-storage` | The session and the sign-up answers in the keychain (D27); the offline queue and small settings |
| `expo-apple-authentication` | Sign in with Apple, required by the store once another provider is offered (off until D26 is lifted) |
| `expo-camera`, `expo-image-manipulator` | The plate photo, and shrinking it before upload |
| `expo-notifications` | Reminders scheduled on the phone, and later push (section 7) |
| `expo-localization`, `i18next`, `react-i18next` | The phone's language and the three languages of the copy |
| `react-native-svg` | The calorie ring and the weight chart, drawn without a chart library |
| `expo-store-review` | The store's own rating request (board 108, FR-177); there is no other way to show it |
| `expo-location` | The weather city from one location reading while the app is in use, matched to the nearest province on the phone (D72); coordinates are not kept or sent |
| `expo-clipboard` | "Kodu kopyala" on the invite screen (board 63): writes the user's own invite code to the clipboard; nothing is read from it |
| `react-native-purchases` | Subscriptions on both stores through RevenueCat (section 8, D66): offerings, purchase, restore, the store's subscription page; pinned to 11.x because 12.x installs only through Swift Package Manager and the app's other native modules use CocoaPods |
| `expo-speech-recognition` | Voice logging with the phone's own on-device recogniser (D58); Expo has no speech-to-text module, and only the transcript leaves the phone |

Server (`supabase/functions/deno.json`): `@supabase/supabase-js` (database and storage with the
service role), `@anthropic-ai/sdk` (the model calls, section 3) and `zod` (the shape of every
request and of every model reply).

