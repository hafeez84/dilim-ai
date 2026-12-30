# Dilim AI Constitution

"Dilim AI" is an AI dietitian app for Turkey ("dilim" is Turkish for a slice). This document sets the rules
every spec, plan, task and line of code in this repository must follow.

## Core Principles

### I. Numbers Come From Rules, Never From the Model (NON-NEGOTIABLE)

- Every number that tells a user how much to eat or how fast to lose weight MUST be computed by
  the deterministic rules module: daily calorie and macro targets, pace options and their dates,
  meal budgets, carry-over after overeating, and every safety limit. The rules module has no
  network access, no clock of its own and no model dependency.
- The AI model MAY recognise food, estimate portions, choose which items to eat fully, halve or
  leave, compose menus and write text. Code MUST recompute every total from the item values and
  MUST repair or reject any model output that breaks a budget or a safety limit before it is
  shown or stored.
- Safety limits (maximum daily deficit, minimum daily intake, minimum healthy target weight,
  restricted mode for health conditions, adults only) are constants in one file. Users, prompts,
  remote configuration and the model MUST NOT be able to override them.

Rationale: a wrong calorie target is the most harmful thing this product can produce, and a
language model cannot be trusted to do arithmetic or to respect a limit every time.

### II. The Design Is the UI Contract

- Every screen, dialog and state that ships MUST correspond to a board in `design/screens/`, as
  listed in `specs/001-ai-dietitian-app/screens.md`. A new or changed screen is drawn there, and
  added to `design/boards.json`, first.
- Each screen keeps one main job. Nothing is added to a screen that is not on its board.
- Colours, type and spacing come from the brand sheet tokens. Turkish copy is taken from the
  boards word for word. Text shown in [BRACKETS] on a board is a placeholder filled from
  configuration, never invented.

Rationale: the owner approved the screens one by one; the build must not drift from them.

### III. Health Data: Consent First, Minimum Kept, User in Control

- No health data (weight, health conditions, meals, photos) leaves the device before the user
  has given explicit consent on the account screen.
- Every table has row-level security: a user can read and write only their own rows. Secret keys
  exist only in server functions, never in the app.
- The AI provider receives only what a task needs. It never receives the user's name, e-mail
  address or device identifiers.
- Plate photos are deleted after analysis unless the user has turned on "keep plate photos".
- From inside the app the user can see and delete everything the dietitian has noted about them,
  export their data, withdraw consent and delete their account.

Rationale: health data is a special category under KVKK, and trust is the product.

### IV. Not a Medical Product

- The app never diagnoses, never proposes treatment and never contradicts a doctor. The
  disclaimers on the boards are always shown where the boards show them.
- A declared health condition switches on restricted mode (Principle I). Pregnancy,
  breastfeeding and a history of eating disorders disable weight-loss plans.
- The AI never gives medication or supplement doses, never recommends fasting, purging or
  skipping main meals, and never uses shaming language. When a user signals an eating disorder
  or a medical emergency it responds with support and points to professional help.
- The persona is a "yapay zekâ beslenme koçu" and is never called "diyetisyen", a protected title
  (D159); its title is a configuration value.

Rationale: user safety, store review rules and Turkish law on protected professional titles.

### V. The Simplest Thing That Works

- One backend platform (Supabase). No additional server, queue, cache or third-party service is
  added until a measured need exists and is recorded in the plan's Complexity Tracking table.
- Platform features come before libraries and code: on-device scheduled notifications for
  fixed-time reminders, database views instead of stored aggregates, database constraints
  instead of application checks.
- Every new dependency needs a one-line justification in `research.md`. No abstraction is
  written for a single implementation.

Rationale: a small team has to be able to run and debug this alone.

### VI. Safety-Critical Paths Are Tested; AI Quality Is Measured

- The rules module has golden tests that reproduce every number shown on the design boards for
  the reference profile, and property tests that prove the safety limits hold for any valid
  profile. A change to the rules module does not merge with a failing test.
- Every model response is parsed against a schema. A response that fails to parse leads to a
  designed error screen, never to a crash or an invented result.
- A fixed evaluation set of Turkish dish photos with weighed portions gates every change of
  prompt or model. Recognition rate and calorie error are recorded before and after the change.
- Every new table ships with a test proving another user cannot read it. UI tests are optional.

Rationale: tests go where a mistake hurts someone; AI behaviour can only be managed if measured.

### VII. Built for Turkey First

- Turkish is the default language. Numbers and dates use Turkish formats (1.600 kcal, 92,0 kg,
  3 Haziran 2027). The default time zone is Europe/Istanbul, the week starts on Monday and
  units are metric by default.
- Food knowledge starts from Turkish home and restaurant dishes with household portions (kase,
  dilim, şiş, adet, yemek kaşığı). The Ramadan eating schedule is supported.
- English and German are translations of the Turkish original, never the other way round. All
  three are complete at launch: screens, the dietitian's messages, food names and portions.

Rationale: knowing Turkish food and habits is what sets this product apart from Cal AI.

### VIII. Honest Money, Quiet App

- The price and the trial terms are stated before the first sign-up question. Before a purchase
  the user sees the full amount, the billing period and the date of the first charge. A yearly
  plan is never presented by a monthly figure.
- Every new user receives real value (the first plate advice) before any payment screen.
- One subscription includes everything. No second level, no paid extras, no advertising, and no
  upgrade offers to people who already pay.
- A money-back promise is made only with conditions the app itself can measure, is shown before
  purchase, and is honoured without argument: if the store does not refund, the publisher does.
- A paying user is never locked out by our own failure: access continues while a subscription
  cannot be verified.
- Nothing interrupts the user after logging: no pop-ups, mascots, pledges or streak screens. The
  store's rating request is shown rarely and only after the app has helped.
- Sign-up asks only what the plan needs. Everything else is asked later, when it is needed.

Rationale: reading 1,186 low-star reviews of the five leading apps showed that these are the
things users punish most (`research/top5-complaints.md`).

## Product & Technology Constraints

- Stack: an Expo (React Native, TypeScript) app for iOS and Android; Supabase (Postgres, Auth,
  Storage, Edge Functions, Cron) in an EU region; Claude models through the official Anthropic
  SDK, called only from server functions.
- Model IDs, prices, trial length, product name and persona title are configuration values.
- Every AI call is logged with route, model, token counts and latency so cost per user is known.
  Logs never contain photos.
- The server enforces a per-user daily cap on AI calls and checks the subscription before every
  AI call.
- Hosting in the EU and AI processing outside Turkey are cross-border transfers of health data.
  The consent and privacy texts MUST be approved by counsel before public launch.

## Development Workflow & Quality Gates

- Work flows spec → plan → tasks → implementation, one user story at a time in priority order.
  Each story must be demonstrable on its own.
- A story is done when: (1) its screens match their boards side by side, (2) the rules tests
  pass, (3) every new AI call validates its output against a schema, (4) every new table has a
  row-level-security policy and its isolation test, (5) the story's quickstart scenario passes.
- Secrets are never committed.
- Launch gates: legal review (KVKK texts, the persona's title, store subscription texts) and a
  review of the safety parameters and the seed food data. Until there are real users these
  reviews are done by the harness, always taking the safer reading (D156); a lawyer and a
  registered dietitian review them once the app grows.

## Governance

- This constitution overrides any other practice document in the repository.
- An amendment is a written change with its reason, a version bump (semantic versioning: major
  for removed or redefined principles, minor for added ones, patch for wording) and an update of
  the specs and plans it affects. The product owner approves amendments.
- Every plan contains a Constitution Check. A violation needs an entry in the plan's Complexity
  Tracking table with the simpler alternative that was rejected, or the plan is not accepted.

**Version**: 1.2.0 | **Ratified**: 2026-12-17 | **Last Amended**: 2026-12-17
