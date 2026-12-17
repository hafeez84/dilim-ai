# Decisions taken during the build

The owner's instruction of 17 December 2026: "build it with a harness; if anything is blocking,
make the best decision possible; code written by Opus, big decisions taken by Fable; use local
Supabase for now." Every decision the architect takes is recorded here before code depends on
it. **Provisional** means the owner, a lawyer, a dietitian or a measurement can still change it,
and the code keeps it in one place so that the change is small.

| # | Date | Decision | Why | Status |
|---|---|---|---|---|
| D1 | 2026-12-17 | The app is built with Expo (current stable SDK, Expo Router, TypeScript); backend Supabase; Claude called only from Edge Functions | The plan proposed it and the owner asked for the best decision: one codebase for both stores, and nothing else in the plan needs a second stack | Final unless the owner objects |
| D2 | 2026-12-17 | Development runs on the local Supabase stack in Docker. No cloud project is created and nothing is deployed | The owner asked for local first; it costs nothing and no health data leaves the machine | Until launch preparation |
| D3 | 2026-12-17 | Models: `claude-haiku-5-5` for plate, text, label and chat; `claude-sonnet-5-5` for menu and review | At 849.99 TL a year a subscriber brings in about $1.17 a month. This setup is estimated at $0.60; Opus everywhere at $5.80. Quality on photos is unproven | Provisional: the evaluation sets decide |
| D4 | 2026-12-17 | Trial length 7 days | The first weekly weigh-in and review, which is what sets the app apart, then falls inside the trial. The stores' product data is what the user is finally shown | Provisional: owner |
| D5 | 2026-12-17 | The persona is called "Diyetisyen" as on the boards, through one configuration value with "Beslenme koçu" ready as the other value | The boards are the contract; the lawyer's answer then changes one value | Provisional: lawyer |
| D6 | 2026-12-17 | Sign-in by e-mail code works now. Apple and Google sign-in are written but switched off in the local configuration until developer accounts and client IDs exist | They cannot be configured or tested without the accounts | Until the accounts exist |
| D7 | 2026-12-17 | No test, check or build step calls a paid service. The model is stubbed in tests; the evaluation runner exists but is run only with the owner's key and approval | No Anthropic key belongs to the project, and spending is the owner's call | Standing |
| D8 | 2026-12-17 | One test runner, Deno, for server code and for the app's pure modules (rules, formats, translation keys). The app has no UI tests; screens are compared with the boards in the simulator | The plan asks for `deno test` on the server; a second runner for three pure files is not worth it | Final |
| D9 | 2026-12-17 | Translations are one small file per area and language, `mobile/src/i18n/<lang>/<area>.json`, loaded together, instead of one file per language | Builders work in parallel; one shared file per language would be edited by all of them at once. The missing-key test still covers every file | Final |
| D10 | 2026-12-17 | Bundle identifier `com.dilimai.app`, URL scheme `dilimai` | Needed to create the app. It cannot change after the first store upload, so it is set in one place | Provisional until the first upload |
| D11 | 2026-12-17 | The native projects (`mobile/ios`, `mobile/android`) are generated and not committed | Expo regenerates them from `app.config.ts`; committing them doubles what has to be kept right | Final |
| D12 | 2026-12-17 | Work is committed to `main`; no feature branches | One owner, one stream of work, and the standing instruction is to push every finished piece | Final |
| D13 | 2026-12-17 | Screens are verified on the iPhone simulator. Android is built later, before launch preparation | An Android emulator is not set up on this machine; the code is shared, the verification is not | Until launch preparation |
| D14 | 2026-12-17 | `rules.ts` contains every function of contracts/rules.md from the start, including `guarantee` | It is one pure file with one test file; splitting it by story would only split its tests | Final |
| D15 | 2026-12-17 | Numbers, dates and units are formatted by our own small tables for Turkish, English and German, not by the engine's `Intl` | The JavaScript engines on phones and in the test runner do not agree on every locale; the same input must give the same text everywhere | Final |
| D16 | 2026-12-17 | Two rules added to contracts/rules.md after the first build of `rules.ts`: a target less than 1 kg away gives a keep-the-weight plan at sign-up (it was in spec.md only), and a recovery reduction is at most 500 kcal a day (the database's limit) | The builder found both gaps. The rules contract must hold every rule, or the screens and the database disagree | Final |
| D17 | 2026-12-17 | A user session may change only the settings columns of its own profile; everything that moves the plan (birth date, height, goal, target) goes through `plan-update`, and a name is optional | Otherwise a user could change the inputs of a plan without the plan being recomputed. No sign-up screen asks for a name | Final |
| D18 | 2026-12-17 | The sign-in e-mail carries the six-digit code in its subject and body, in one mail written in Turkish, English and German | The hosted auth service sends one template for everyone, and the user's language is not known before sign-in | Provisional: wording to be reviewed with the legal texts |
| D19 | 2026-12-17 | The app is built with Node 24, named in `mobile/.nvmrc`; `scripts/check.sh` switches to it through nvm. The machine's default Node is left alone | Expo SDK 58 needs Node 22.13 or newer and this machine defaults to 20; changing the default would touch the owner's other projects | Final |
| D20 | 2026-12-17 | Screens are compared with the boards on the "iPhone 17e" simulator | Its screen is 390×844 points, exactly the size of the boards, so a screenshot and a board can be laid side by side without scaling | Final |
| D21 | 2026-12-17 | `ai_calls` records cache writes in their own column; the first migration is edited in place while nothing is deployed | Cache writes cost more than plain input; adding them to the input count would make the measured cost per user wrong | Final |
| D22 | 2026-12-17 | `onboarding-complete` returns `menu_status: "none"` until story 4 creates the first menu; the fields asked later in context (obstacles, exclusions, meal times) are optional in its request | The menu tables do not exist before story 4, and FR-161 moved those questions out of sign-up | Until story 4 |
| D23 | 2026-12-17 | `onboarding-complete` is idempotent: a second call for a user who already has a profile returns the existing plan | A lost response must not leave a new user stuck between an account and a plan | Final |
| D24 | 2026-12-17 | Each function is two files: `handler.ts` exports the handler, `index.ts` only serves it. Tests call the handler directly with a real session and real rows; each function also gets one run over HTTP through the local edge runtime | Importing a file that starts a server cannot be tested; calling the handler keeps the gate fast and still exercises the database | Final |

## Notes for later packages

- `plan-update` (US8): the database requires `target_kcal = energy_need_kcal − deficit_kcal` with a deficit between −550 and 1,000, so a calorie value typed by the user is stored as that deficit and anything outside the range is refused.
- `cities_tr.json` (US9) must spell the 81 provinces exactly as the `province` type in `0001_core.sql` does.
- `rules.ts` has no water-goal function yet (`PARAMS` holds 2,000 ml, +500 ml from 30 °C); add `waterGoal` with US6.
- `healthScore` needs the count of vegetable and fruit items, which the `day_totals` view of data-model.md does not list; settle it with US6 (board 54).
- The first Edge Function (US1) must settle how functions find the shared import map when deployed (`[functions.<name>]` in `supabase/config.toml`, or a `deno.json` per function), and functions called by cron or a webhook need `verify_jwt = false`.
