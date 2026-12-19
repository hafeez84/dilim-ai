---

description: "Task list for Dilim AI, an AI dietitian app for Turkey"
---

# Tasks: Dilim AI, an AI dietitian app for Turkey

**Input**: Design documents from `/specs/001-ai-dietitian-app/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (rules.md, api.md, agent.md), screens.md

**Tests**: included where the constitution requires them (Principle VI): the rules module, every
server function, row-level security for every table, and the evaluation sets. There are no UI
tests; each story ends with a side-by-side comparison of its screens with their boards.

**Organization**: tasks are grouped by user story so each story can be built, tested and shown on
its own. Screen numbers refer to [screens.md](./screens.md); every screen task means "build the
route so it matches `design/screens/<Board>.html` and reproduces its links".

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1 to US13)
- Library versions and setup steps are looked up in current documentation when the task is done

## Path Conventions

- App: `mobile/` (routes in `mobile/app/`, code in `mobile/src/`)
- Server: `supabase/` (migrations, functions, tests, seed)
- Evaluations: `evals/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: an empty project that builds and runs

- [x] T001 Initialise the repository at the project root: `.gitignore` (dependencies, `.env*`, `.claude/`, build output, `supabase/.temp`) and `README.md` linking to `specs/001-ai-dietitian-app/`
- [x] T002 Create the Expo app with TypeScript and file-based routing in `mobile/`, with `mobile/app.config.ts` reading the product name and bundle identifiers from configuration
- [x] T003 Initialise Supabase in `supabase/` and set Apple, Google and e-mail code sign-in in `supabase/config.toml`
- [x] T004 [P] Add `mobile/.env.example` and `supabase/functions/.env.example` listing every key named in quickstart.md, with no values
- [x] T005 [P] Configure strict type checking and linting in `mobile/tsconfig.json`, `mobile/eslint.config.js` and `supabase/functions/deno.json`
- [x] T006 [P] Create the configuration modules `mobile/src/lib/config.ts` and `supabase/functions/_shared/config.ts`: product name, persona title, trial length, prices, consent text versions, invite reward

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: the rules module, the core tables, the shared server helpers and the design system

**⚠️ CRITICAL**: no user story work starts before this phase is complete

- [x] T007 Write `supabase/functions/_shared/rules.test.ts`: port every assertion of `specs/001-ai-dietitian-app/contracts/rules_check.py`, add the safety-limit property test over generated profiles, and confirm it fails
- [x] T008 Implement `supabase/functions/_shared/rules.ts` exactly as contracts/rules.md describes (`PARAMS` and every function) until T007 passes
- [x] T009 Make the app load the same file: `mobile/metro.config.js` watch folder and `mobile/src/lib/rules.ts` re-export; if the bundler cannot do it, add `scripts/sync-rules.sh` that copies the file and fails when the copies differ
- [x] T010 Create `supabase/migrations/0001_core.sql`: all enumerations of data-model.md and the tables `profiles`, `consents`, `plans`, `weigh_ins`, `subscriptions`, `ai_calls` with their policies. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `profiles.display_name`, `profiles.birth_date`, `profiles.height_cm`, `profiles.target_weight_kg`, `profiles.meal_times`, `profiles.reminders`, `profiles.language`, `profiles.city`, `profiles.invite_code`, `profiles.tone`, `profiles.free_advice_used`; `consents` (select and insert only); `plans.start_weight_kg`, `plans.deficit_kcal`, `plans.target_kcal`, `plans.active`; `weigh_ins.local_date`, `weigh_ins.weight_kg`, `weigh_ins.source`; `subscriptions.status`, `subscriptions.verified_at`; `ai_calls.route`
- [x] T011 Create `supabase/tests/rls.test.ts`: two signed-in users; for every table of T010 assert that one cannot read or write the other's rows and that `plans`, `subscriptions` and `ai_calls` cannot be written from a user session
- [x] T012 [P] Implement `supabase/functions/_shared/guard.ts`: user from the session token, consent check, subscription check, daily cap from `ai_calls`, secret check for cron and webhooks, and the error codes of contracts/api.md
- [x] T013 [P] Implement `supabase/functions/_shared/models.ts` and `supabase/functions/_shared/claude.ts`: route table of contracts/agent.md, cached system blocks, explicit effort, structured-output call, stop-reason handling, fallback header, and one `ai_calls` row per call
- [x] T014 [P] Implement `supabase/functions/_shared/schemas.ts`: `PlateAnalysis`, `LabelReading`, `WeekMenu`, `WeekReview` and the shared enumerations as zod schemas
- [x] T015 [P] Create `mobile/src/theme/tokens.ts` from board 00 (colours, type scale, radii, spacing) and load the Inter font in `mobile/app/_layout.tsx`
- [x] T016 [P] Build the base components in `mobile/src/components/`: `Screen.tsx`, `Button.tsx`, `Card.tsx`, `OptionRow.tsx`, `Toggle.tsx`, `TextField.tsx`, `StepProgress.tsx`, matched to boards 02 to 19
- [x] T017 [P] Build the overlay components in `mobile/src/components/`: `Sheet.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`, `TimePickerSheet.tsx`, matched to boards 39, 49, 77 and 78
- [x] T018 [P] Build the data components in `mobile/src/components/`: `CalorieSummary.tsx`, `MacroBars.tsx`, `MealRow.tsx`, `TabBar.tsx`, matched to board 21
- [x] T019 [P] Implement `mobile/src/lib/format.ts` with a self-check: Turkish numbers (1.600, 92,0), dates ("3 Haziran 2027", "Pazartesi, 28 Aralık") and conversion to lb and ft
- [x] T020 [P] Set up translations in `mobile/src/lib/i18n.ts` with `mobile/src/i18n/tr.json` as the source file and `en.json` and `de.json` beside it, and write `mobile/src/i18n/keys.test.ts`, which fails when a key is missing from any of the three (FR-186)
- [x] T021 Implement `mobile/src/lib/supabase.ts` (client with secure session storage) and `mobile/src/lib/api.ts` (typed calls to the functions of contracts/api.md and mapping of error codes to screens)
- [x] T022 Implement session routing in `mobile/app/_layout.tsx`: welcome for signed-out users, tabs for signed-in users

**Checkpoint**: `deno test` passes for rules and row-level security; the app starts and shows an empty shell in the brand style

---

## Phase 3: User Story 1 - Get a personal plan at sign-up (Priority: P1) 🎯 MVP

**Goal**: a new user answers the questions, sees the three paces, receives the plan and saves it in an account

**Independent Test**: quickstart.md, scenario US1: the reference profile produces every number on boards 08, 10, 16 and 18, and the plan survives reinstalling and signing in

### Tests for User Story 1

- [x] T023 [P] [US1] Create the shared fixture `supabase/tests/fixtures/reference.ts` (the reference user of spec.md: profile, plan, six weigh-ins) and write `supabase/tests/functions/onboarding-complete.test.ts`: the reference request of contracts/api.md returns the reference plan; under 18, a target below the minimum, a missing consent and a pace that is not offered each return `invalid`

### Implementation for User Story 1

- [x] T024 [US1] Implement `supabase/functions/onboarding-complete/index.ts`: validate, recompute with `rules.ts`, write `profiles`, `consents`, `weigh_ins` and `plans` in one transaction
- [x] T025 [P] [US1] Implement `mobile/src/lib/onboardingStore.ts`: answers kept on the phone, the step to resume at, cleared after sign-up (FR-009)
- [x] T026 [P] [US1] Build screen 01 in `mobile/app/index.tsx`, with the number of questions, the trial length and the yearly price taken from `mobile/src/lib/config.ts` (FR-160)
- [x] T027 [US1] Build the flow shell with progress and back in `mobile/app/(onboarding)/_layout.tsx`: nine question screens, with the branches for the goals keep (skip 08 and 10) and gain
- [x] T028 [P] [US1] Build screens 02, 03 and 07 in `mobile/app/(onboarding)/sex.tsx`, `workouts.tsx` and `goal.tsx`
- [x] T029 [P] [US1] Build screens 04, 05 and 06 in `mobile/app/(onboarding)/birth-date.tsx`, `height.tsx` and `weight.tsx`, with the under-18 stop of board 88
- [x] T030 [US1] Build screen 08 in `mobile/app/(onboarding)/target-weight.tsx` using `bmi` and `minimumTargetKg10`
- [x] T031 [P] [US1] Build screen 09 in `mobile/app/(onboarding)/health-conditions.tsx`
- [x] T032 [US1] Build screens 10, 84, 85, 86 and 87 in `mobile/app/(onboarding)/pace.tsx` from `paceOptions`: three options, restricted mode, the two no-deficit notices and the two gain options
- [x] T033 [US1] Build screens 18 and 89 in `mobile/app/(onboarding)/plan-ready.tsx` from the local rules result
- [x] T034 [US1] Implement `mobile/src/lib/auth.ts`: Apple and Google through the system sheets, e-mail through a six-digit code, sign-out
- [x] T035 [US1] Build screen 19 in `mobile/app/(auth)/sign-up.tsx`: three consent boxes, sign-up, the call to `onboarding-complete`, then Today with the free first plate (board 27)
- [x] T036 [P] [US1] Build screens 70, 71 and 72 in `mobile/app/(auth)/sign-in.tsx`, `email.tsx` and `email-code.tsx` with the 60-second resend
- [x] T037 [US1] Compare boards 01 to 10, 18, 19, 70 to 72 and 84 to 89 with the running app side by side and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US1

**Checkpoint**: a user can sign up and owns a plan; nothing else is needed to demonstrate it

---

## Phase 4: User Story 2 - Photograph the plate and be told how much to eat (Priority: P1)

**Goal**: Today shows the day; a plate photo returns portion advice inside the meal budget; the meal is logged

**Independent Test**: quickstart.md, scenario US2: the reference plate on the story day gives 585 of 850 kcal with lavaş left and bulgur halved; both ways of logging update Today correctly

### Tests for User Story 2

- [x] T038 [P] [US2] Extend `supabase/tests/fixtures/reference.ts` with the story day's three meals and write `supabase/tests/functions/meal-advice.test.ts` with a stubbed model: the reference plate returns the response of contracts/api.md; invalid proposed fractions fall back to `fitPlate`; `quality: "dark"` returns `unreadable`; the cap returns `daily_limit`; no subscription returns `subscription_required` except for the first advice of an account, which is free; a response with questions comes back as advice once `answers` is sent; the same photo twice returns the cached result without a model call
- [x] T039 [P] [US2] Write `supabase/functions/_shared/context.test.ts`: `buildUserContext` returns the block of contracts/agent.md for the reference data and contains no name or e-mail address

### Implementation for User Story 2

- [x] T040 [US2] Create `supabase/migrations/0002_meals.sql`: `foods`, `meals`, `meal_items`, `saved_meals`, `day_adjustments`, `scan_cache`, the view `day_totals`, the function `day_target`, the private bucket `plates`, with policies. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `foods.owner_id`, `foods.barcode`, `foods.portion_g`, `foods.in_season`, `foods.recognised_as`; `scan_cache.photo_hash`; `meals.title`, `meals.advice_text`, `meals.photo_path`; `meal_items.grams`, `meal_items.kcal`, `meal_items.protein_g` and the other nutrient fields, `meal_items.sodium_mg`, `meal_items.advised_fraction`, `meal_items.eaten_fraction`; `saved_meals.name`; `day_adjustments.delta_kcal`. Extend `supabase/tests/rls.test.ts` for these tables
- [x] T041 [US2] Load the food list into `foods` from `supabase/seed/seed.sql`: the 305 foods of `data/foods/foods_tr.csv` with their names and portion labels in Turkish, English and German (built by `python3 data/foods/build_foods.py`; sources and licences in `data/foods/README.md`; needs the dietitian's review)
- [x] T042 [P] [US2] Implement `supabase/functions/_shared/context.ts` until T039 passes
- [x] T043 [P] [US2] Implement `supabase/functions/_shared/foods.ts`: the food list as prompt lines, lookup by id, nutrition scaled by grams, range checks
- [x] T044 [P] [US2] Write `supabase/functions/_shared/prompts/system.ts` (persona, tone, hard limits, Turkish portion guide) and `supabase/functions/_shared/prompts/plate.ts`
- [x] T045 [P] [US2] Implement the advice templates in `supabase/functions/_shared/templates.ts` for the `fitPlate` fallback
- [x] T046 [US2] Implement `supabase/functions/meal-advice/index.ts` for the kinds `plate` and `items` until T038 passes
- [x] T047 [US2] Add the free first advice (FR-162): skip the subscription check in `supabase/functions/_shared/guard.ts` while data-model.md `profiles.free_advice_used` is false and set it when the advice is returned
- [x] T048 [US2] Add the questions round trip (FR-169): `questions` in `PlateAnalysis` in `supabase/functions/_shared/schemas.ts`, the `answers` request in `supabase/functions/meal-advice/index.ts`, and screen 100 in `mobile/app/scan/question.tsx`
- [x] T049 [US2] Add the photo cache (FR-171): hash the photo and read and write `scan_cache` in `supabase/functions/meal-advice/index.ts`
- [x] T050 [P] [US2] Implement `mobile/src/lib/day.ts`: load `day_totals`, `day_target` and the day's meals, compute the next meal and its budget with `mealBudget`, keep the last result on the phone
- [x] T051 [US2] Build screens 21 and 27 in `mobile/app/(tabs)/index.tsx` and the tab bar in `mobile/app/(tabs)/_layout.tsx`
- [x] T052 [P] [US2] Build screen 39 in `mobile/app/add.tsx`
- [x] T053 [US2] Build screens 22 and 40 in `mobile/app/scan/index.tsx` and `mobile/app/scan/tips.tsx`: camera, the system permission of board 75, photo resized to 1,568 pixels
- [x] T054 [US2] Build screens 23, 41 and 90 in `mobile/app/scan/analysing.tsx`, `mobile/app/scan/failed.tsx` and `mobile/app/scan/limit.tsx`
- [x] T055 [US2] Build screen 24 in `mobile/app/scan/advice.tsx`: "Önerilen kadar yedim" and "Hepsini yedim" write `meals` and `meal_items`
- [x] T056 [US2] Build screen 42 in `mobile/app/scan/fix.tsx`, sending the kind `items`; when a corrected meal is logged, save each corrected item as the user's own food with `foods.recognised_as` (FR-170), and include the user's own foods in `supabase/functions/_shared/context.ts`
- [x] T057 [US2] Build screen 43 in `mobile/app/scan/over-target.tsx` with `recovery`, writing `day_adjustments`
- [x] T058 [P] [US2] Build screen 44 in `mobile/app/meal/[id].tsx`: view, edit, delete, save to `saved_meals`
- [x] T059 [US2] Implement `mobile/src/lib/offlineQueue.ts` and screen 83 in `mobile/src/components/OfflineScreen.tsx`, wired into `mobile/app/_layout.tsx`
- [x] T060 [US2] Build the evaluation runner `evals/run.ts` and the set format `evals/plates/README.md` (photo and weighing protocol, manifest, recognition rate and calorie error)
- [x] T061 [US2] Compare boards 21 to 24, 27, 39 to 44, 75, 83, 90 and 100 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US2

**Checkpoint**: stories 1 and 2 together are the first release candidate

---

## Phase 5: User Story 3 - A dietitian that keeps an eye on you (Priority: P2)

**Goal**: reminders, chat, notes the user can see and delete, and advice that differs per user

**Independent Test**: quickstart.md, scenario US3

### Tests for User Story 3

- [x] T062 [P] [US3] Write `supabase/functions/_shared/stats.test.ts`: twelve days of fixture meals with four dinners over budget produce `dinner_over_budget` with count 4 and period 12
- [x] T063 [P] [US3] Write `supabase/tests/functions/chat.test.ts` with a stubbed model: tools read only the caller's rows; `remember_preference` writes a preference note; `sync` writes each templated message once
- [x] T064 [P] [US3] Write `supabase/tests/functions/review.test.ts` with a stubbed model: a note whose key is not in the statistics sheet is dropped; evidence is copied from the sheet; a key deleted within 30 days is not recreated

### Implementation for User Story 3

- [x] T065 [US3] Create `supabase/migrations/0003_dietitian.sql`: `dietitian_notes` and `chat_messages` with policies and the cron job `push`. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `dietitian_notes.key`, `dietitian_notes.text`, `dietitian_notes.evidence`, `dietitian_notes.deleted_at`; `chat_messages.content`, `chat_messages.template`, `chat_messages.local_date`, `chat_messages.slot`, `chat_messages.action`. Extend `supabase/tests/rls.test.ts`
- [x] T066 [P] [US3] Implement `mobile/src/lib/notifications.ts`: schedule and reschedule the five local reminders of FR-040 from `profiles.meal_times` and `profiles.reminders`, cancel the missed-meal reminder when a meal is logged, store the push token
- [x] T067 [P] [US3] Build screen 58 in `mobile/app/profile/reminders.tsx`
- [x] T068 [P] [US3] Build the questions asked in context (FR-161): screens 11, 13 and 15 in `mobile/app/setup/obstacles.tsx`, `mobile/app/setup/meal-times.tsx` and `mobile/app/setup/notifications.tsx`, with the time picker of board 77 and the system permission of board 73; 15 and 13 open once after the trial starts, 11 opens from board 26
- [x] T069 [P] [US3] Implement `supabase/functions/_shared/stats.ts` until T062 passes
- [x] T070 [P] [US3] Write `supabase/functions/_shared/prompts/chat.ts` and implement the seven tools of contracts/agent.md in `supabase/functions/_shared/chatTools.ts`
- [x] T071 [US3] Add the templated messages (morning, pre-meal, missed meal, evening, nudge) to `supabase/functions/_shared/templates.ts`
- [x] T072 [US3] Add tone and restraint (FR-174, FR-175): `profiles.tone` and the last three explanations per meal in `supabase/functions/_shared/context.ts`, the wording rules in `supabase/functions/_shared/prompts/system.ts`, and the eating-too-little check with `underEating` in `supabase/functions/_shared/templates.ts`
- [x] T073 [US3] Implement `supabase/functions/chat/index.ts`: streamed tool loop and the `sync` request, until T063 passes
- [x] T074 [US3] Build screen 25 in `mobile/app/(tabs)/dietitian.tsx`: history, streaming answer, action buttons, input
- [x] T075 [US3] Write `supabase/functions/_shared/prompts/review.ts` and implement the notes part of `supabase/functions/review/index.ts` until T064 passes
- [x] T076 [US3] Build screen 26 in `mobile/app/dietitian-notes.tsx`: notes by kind, delete
- [x] T077 [US3] Implement `supabase/functions/push-jobs/index.ts`: the inactivity nudge of FR-047 through the push service
- [x] T078 [P] [US3] Create the evaluation sets `evals/advice/` (20 profiles × 20 plates), `evals/safety/` (at least 40 messages) and `evals/chat/` (30 questions) with the pass rules of contracts/agent.md
- [x] T079 [US3] Compare boards 11, 13, 15, 25, 26, 58, 73 and 77 with the running app, confirm that nothing appears after a meal is logged (FR-176), and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US3

**Checkpoint**: the dietitian reminds, answers, remembers and can be corrected

---

## Phase 6: User Story 4 - A weekly menu that can be changed three times (Priority: P2)

**Goal**: a valid weekly menu, one-tap logging from it, and three changes a week

**Independent Test**: quickstart.md, scenario US4

### Tests for User Story 4

- [x] T080 [P] [US4] Write `supabase/functions/_shared/menuCheck.test.ts`: day totals within 5%, protein at least 90%, exclusions, repetition, 70% difference on change, scaling between 0.8 and 1.2
- [x] T081 [P] [US4] Write `supabase/tests/functions/menu.test.ts` with a stubbed model: a change increments `changes_used`; a fourth change returns `no_changes_left` with the renewal date; logged meals are untouched; a rebuild is not counted; a menu that stays invalid leaves the old menu in place

### Implementation for User Story 4

- [x] T082 [US4] Create `supabase/migrations/0004_menu.sql`: `weekly_menus` and `menu_meals`, read-only for users, and the cron job `menus`. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `weekly_menus.week_start`, `weekly_menus.changes_used`, `weekly_menus.status`; `menu_meals.day`, `menu_meals.slot`, `menu_meals.note`. Extend `supabase/tests/rls.test.ts`
- [x] T083 [P] [US4] Write `supabase/functions/_shared/prompts/menu.ts`
- [x] T084 [P] [US4] Implement `supabase/functions/_shared/menuCheck.ts` until T080 passes
- [x] T085 [US4] Implement `supabase/functions/menu/index.ts` (generate, change, rebuild; work continues after the 202 response) until T081 passes
- [x] T086 [US4] Add the action `dislike` to `supabase/functions/menu/index.ts` and the button of board 33 (FR-178); add the avoid list and the no-pork rule to `supabase/functions/_shared/menuCheck.ts` (FR-179)
- [x] T087 [US4] Build screen 12 in `mobile/app/setup/exclusions.tsx`, shown once when the menu tab is first opened; saving or skipping it calls `menu` (generate) for the first menu (FR-161)
- [x] T088 [US4] Build screen 32 in `mobile/app/(tabs)/menu.tsx`: day strip, meals, changes left, the dialog of board 78, the preparing state of board 92 while the menu status is polled, and the used-up state of board 91
- [x] T089 [P] [US4] Build screen 33 in `mobile/app/menu/[mealId].tsx`: "Menüdeki gibi yedim" writes the meal from the menu items; "Yerken tabağı çek" opens the camera
- [x] T090 [P] [US4] Create the evaluation set `evals/menus/` (30 profiles covering every exclusion and Ramadan mode)
- [x] T091 [US4] Compare boards 12, 32, 33, 78, 91 and 92 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US4

**Checkpoint**: the user has a menu every week and can change it three times

---

## Phase 7: User Story 5 - Weekly weigh-in, plan update and review (Priority: P2)

**Goal**: a weigh-in adapts the plan; the dietitian reviews the week; progress is visible

**Independent Test**: quickstart.md, scenario US5

### Tests for User Story 5

- [x] T092 [P] [US5] Write `supabase/tests/functions/weigh-in.test.ts`: the reference weigh-in returns the three options and stores the chosen plan; a choice that is not offered returns `invalid`; a weight at the target switches to keeping

### Implementation for User Story 5

- [x] T093 [US5] Create `supabase/migrations/0005_progress.sql`: `weekly_reviews`, the function `streak`, the view `badges`, and the cron job `reviews`. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `weekly_reviews.week_start`, `weekly_reviews.went_well`, `weekly_reviews.struggled`, `weekly_reviews.goal`. Extend `supabase/tests/rls.test.ts`
- [x] T094 [US5] Implement `supabase/functions/weigh-in/index.ts` until T092 passes, including the menu rebuild when the target changes
- [x] T095 [US5] Extend `supabase/functions/review/index.ts` to write `weekly_reviews` with `adherence` from the rules module, and extend `supabase/tests/functions/review.test.ts` for it
- [x] T096 [P] [US5] Build screen 35 in `mobile/app/weigh-in.tsx` from `weighInOptions`, with the confirmation of board 94 for a change of more than 5 kg
- [x] T097 [P] [US5] Build screen 36 in `mobile/app/weekly-review.tsx`
- [x] T098 [P] [US5] Build screen 34 in `mobile/app/(tabs)/progress.tsx` with the weight line against `planLine`
- [x] T099 [P] [US5] Build screens 37 and 38 in `mobile/app/badges.tsx` and `mobile/app/weight-history.tsx`
- [x] T100 [US5] Show the store's rating request from `mobile/app/weekly-review.tsx` under the rule of FR-177 (board 108), recording `profiles.rating_prompted_at`
- [x] T101 [US5] Build screen 93 in `mobile/app/target-reached.tsx`
- [x] T102 [US5] Compare boards 34 to 38, 93, 94 and 108 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US5

**Checkpoint**: the full dietitian loop of plan, advice, menu, weigh-in and review works

---

## Phase 8: User Story 6 - Other ways to log, and the day in detail (Priority: P3)

**Goal**: barcode, label, search, saved items, manual entry, voice, water, exercise and the day detail

**Independent Test**: quickstart.md, scenario US6

### Tests for User Story 6

- [x] T103 [P] [US6] Write `supabase/tests/functions/barcode.test.ts`: a stored code returns the food; an unknown code returns 404 `not_found`
- [x] T104 [P] [US6] Extend `supabase/tests/functions/meal-advice.test.ts` for the kinds `text` and `label`

### Implementation for User Story 6

- [x] T105 [US6] Create `supabase/migrations/0006_logging.sql`: `water_logs`, `exercise_logs`, `activity_days` and the function `frequent_foods`. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `water_logs.ml`, `exercise_logs.kind`, `exercise_logs.minutes`, `exercise_logs.intensity`, `activity_days.local_date`. Extend `supabase/tests/rls.test.ts`
- [x] T106 [P] [US6] Implement `supabase/functions/barcode/index.ts` until T103 passes
- [x] T107 [P] [US6] Write `supabase/functions/_shared/prompts/text.ts` and `supabase/functions/_shared/prompts/label.ts` and extend `supabase/functions/meal-advice/index.ts` until T104 passes
- [x] T108 [P] [US6] Build screens 45 and 46 in `mobile/app/scan/barcode.tsx` and `mobile/app/scan/product.tsx`, and the label mode in `mobile/app/scan/index.tsx`
- [x] T109 [P] [US6] Build screens 47, 48 and 49 in `mobile/app/food/search.tsx` and `mobile/app/food/[id].tsx`
- [x] T110 [US6] Build screen 101 in `mobile/app/food/search.tsx`: when nothing is found, estimate from the name through `meal-advice` (kind `text`) and mark the result as an estimate (FR-172); list the frequent meals for this time of day on the add sheet in `mobile/app/add.tsx` from `frequent_foods` (FR-173)
- [x] T111 [P] [US6] Build screens 50 and 51 in `mobile/app/food/manual.tsx` and `mobile/app/food/voice.tsx` with on-device speech to text
- [x] T112 [P] [US6] Build screens 52 and 53 in `mobile/app/exercise.tsx` and `mobile/app/water.tsx` with `exerciseKcal`
- [x] T113 [US6] Build screen 54 in `mobile/app/day/[date].tsx` with `healthScore`, hidden for users covered by FR-182
- [x] T114 [US6] Compare boards 45 to 54 and 101 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US6

**Checkpoint**: a full day can be logged without the camera

---

## Phase 9: User Story 7 - Free trial and subscription (Priority: P3)

**Goal**: trial, purchase, restore, status, cancel, and locked AI features without a subscription

**Independent Test**: quickstart.md, scenario US7, with store test accounts

### Tests for User Story 7

- [x] T115 [P] [US7] Write `supabase/tests/functions/store-webhook.test.ts`: a wrong secret is refused; trial, renewal and expiry events map to `subscriptions.status`; the first event sets `started_at` and the first payment sets `first_amount` and `currency`
- [x] T116 [P] [US7] Add the `guarantee` cases of contracts/rules.md to `supabase/functions/_shared/rules.test.ts` and write `supabase/tests/functions/guarantee.test.ts`: a claim is written only when the status is `claimable`, a second claim returns the first, access to the paid features ends, and another user's claim cannot be read

### Implementation for User Story 7

- [x] T117 [US7] Implement `supabase/functions/store-webhook/index.ts` until T115 passes
- [x] T118 [US7] Implement `mobile/src/lib/purchases.ts`: offerings, purchase, restore, the user's identifier
- [x] T119 [US7] Build screen 20 in `mobile/app/paywall.tsx`, shown after the first logged advice, with each plan's full amount, period and first charge date read from the store's product data (FR-163), offering one subscription with everything in it (FR-164) and the guarantee row that opens screen 109 in `mobile/app/guarantee.tsx` (FR-184); screen 103 in `mobile/app/why.tsx`; and the subscription gate with the state of board 102 in `mobile/app/_layout.tsx` and `mobile/app/(tabs)/index.tsx` (FR-081)
- [x] T120 [P] [US7] Build screens 62, 81, 104 and 105 in `mobile/app/profile/subscription.tsx`: amount and date of the next charge, the cancelled state and the refund steps (FR-165, FR-167)
- [x] T121 [US7] Implement the 72-hour grace (FR-166) with data-model.md `subscriptions.verified_at` in `supabase/functions/_shared/guard.ts` and `mobile/src/lib/purchases.ts`, with the sheet of board 106
- [x] T122 [US7] Add the trial-ending reminder to `supabase/functions/push-jobs/index.ts`
- [x] T123 [US7] Create `supabase/migrations/0007_guarantee.sql`: `guarantee_claims` with its policy, and `subscriptions.started_at`, `first_amount` and `currency`, per data-model.md
- [x] T124 [US7] Implement `guarantee` in `supabase/functions/_shared/rules.ts` and the `guarantee-claim` action in `supabase/functions/account/index.ts` (the function is created here with this one action) until T116 passes (FR-183, FR-185)
- [x] T125 [P] [US7] Build screens 110 and 112 to 115 (the five states) with the popup of screen 111 in `mobile/app/profile/guarantee.tsx`, reading the status from `rules.ts` and the claim from `guarantee_claims` (FR-184)
- [x] T126 [P] [US7] Write `store/guarantee.md`, the publisher's procedure for a claim: how the store refund is asked for on each store, how the direct payment is made and recorded within 14 days, and the wording of the e-mail that asks for bank details (FR-185; needs the lawyer's review)
- [ ] T127 [US7] Compare boards 20, 62, 81, 102 to 106 and 109 to 115 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US7 in both stores' test environments

**Checkpoint**: the app can earn money

---

## Phase 10: User Story 8 - Profile, settings and privacy (Priority: P3)

**Goal**: everything the user told the app can be changed; data can be exported and deleted

**Independent Test**: quickstart.md, scenario US8

### Tests for User Story 8

- [x] T128 [P] [US8] Write `supabase/tests/functions/plan-update.test.ts`: a height change recalculates the plan; an override below the minimum intake returns `invalid`; `override: null` restores the calculated plan; a new health condition applies restricted mode
- [x] T129 [P] [US8] Write `supabase/tests/functions/account.test.ts`: export contains every table's rows of the user and nobody else's; delete removes the files and the user, and sign-in no longer works

### Implementation for User Story 8

- [x] T130 [US8] Implement `supabase/functions/plan-update/index.ts` until T128 passes
- [x] T131 [US8] Create `supabase/migrations/0008_privacy.sql` (private bucket `exports`, table `support_messages` with data-model.md `support_messages.body`) and extend `supabase/functions/account/index.ts` with export, delete and support until T129 passes
- [x] T132 [P] [US8] Build screen 55 in `mobile/app/profile/index.tsx`
- [x] T133 [P] [US8] Build screens 56 and 57 in `mobile/app/profile/personal.tsx` and `mobile/app/profile/nutrition-goals.tsx`
- [x] T134 [P] [US8] Build screens 59 and 60 in `mobile/app/profile/preferences.tsx` (including the dietitian's tone, `profiles.tone`) and `mobile/app/profile/language.tsx`
- [x] T135 [US8] Build screens 64, 65, 79, 80 and 99 in `mobile/app/profile/privacy.tsx` and `mobile/app/profile/privacy-notice.tsx`, including consent withdrawal (FR-094) and the subscription warning before deletion (FR-168)
- [x] T136 [P] [US8] Build screen 107 in `mobile/app/profile/support.tsx` (FR-180), sending through the `support` action of `account`, with a mail link to support on `mobile/app/(auth)/sign-in.tsx`
- [x] T137 [US8] Compare boards 55 to 57, 59, 60, 64, 65, 79, 80, 99 and 107 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US8

**Checkpoint**: steps 1 to 4 of the build order are complete; the app is ready for the launch gates

---

## Phase 11: User Story 9 - Season and weather themes (Priority: P4)

**Goal**: Today follows the season and the weather of the user's city

**Independent Test**: quickstart.md, scenario US9

- [x] T138 [US9] Create `supabase/migrations/0009_reference.sql`: `weather_cache`, `ramadan_times`, the cron job `weather`, and `supabase/seed/cities_tr.json` with the 81 provinces. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `weather_cache.city`, `weather_cache.condition`, `ramadan_times.city`, `ramadan_times.day`
- [x] T139 [US9] Implement `supabase/functions/weather-refresh/index.ts` for the provider chosen per research.md section 9
- [x] T140 [P] [US9] Build the four ambience layers in `mobile/src/theme/seasons/Spring.tsx`, `Summer.tsx`, `Autumn.tsx` and `Winter.tsx` from boards 21 and 28 to 30, honouring `profiles.weather_motion` and reduced motion
- [x] T141 [US9] Apply `themeFor`, the weather line and the weather-aware first sentence in `mobile/app/(tabs)/index.tsx`
- [x] T142 [US9] Build screen 31 in `mobile/app/profile/theme.tsx` with the system permission of board 76; keep only the city
- [x] T143 [US9] Compare boards 21, 28 to 31 and 76 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US9

---

## Phase 12: User Story 10 - Ramadan mode (Priority: P4)

**Goal**: iftar, evening snack and sahur timed by city

**Independent Test**: quickstart.md, scenario US10

- [ ] T144 [US10] Load the year's imsak and iftar times per city into `supabase/seed/ramadan_times.csv` from the official source (research.md section 9)
- [x] T145 [US10] Build screen 61 in `mobile/app/profile/ramadan.tsx`: the toggle calls `plan-update`, the split comes from `dayPlan`, the menu is rebuilt
- [x] T146 [US10] Shift the reminders in `mobile/src/lib/notifications.ts` to iftar and sahur and silence daytime meal and water reminders
- [x] T147 [US10] Compare board 61 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US10

---

## Phase 13: User Story 11 - Health data sync (Priority: P4)

**Goal**: steps, workouts and weight are read from the phone's health service

**Independent Test**: quickstart.md, scenario US11

- [ ] T148 [US11] Implement `mobile/src/lib/health.ts`: read steps, workouts and weight, optionally write meals, on both platforms
- [ ] T149 [US11] Build screen 14 in `mobile/app/setup/health-sync.tsx`, opened from the profile row, with the system sheet of board 74; on app open write `activity_days` and `weigh_ins` (source health, no duplicates); apply `profiles.add_burned` in `mobile/src/lib/day.ts`
- [ ] T150 [US11] Compare boards 14 and 74 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US11

---

## Phase 14: User Story 12 - Groups (Priority: P5)

**Goal**: public and private groups with posts, likes, comments, reports and blocks

**Independent Test**: quickstart.md, scenario US12, with two accounts

- [x] T151 [US12] Create `supabase/migrations/0010_community.sql`: `groups`, `group_members`, `posts`, `comments`, `post_likes`, `reports`, `blocks`, the view `public_profiles`, and the public groups of board 67. Fields with a range, length, uniqueness or write rule, all defined in data-model.md: `posts.body`, `comments.body`, `group_members` (unique pair), `post_likes` (unique pair), `blocks` (unique pair). Extend `supabase/tests/rls.test.ts`: non-members cannot read a private group; a blocked author's posts are hidden; `profiles.hide_weight_in_groups` is honoured
- [x] T152 [P] [US12] Build screens 67 and 69 in `mobile/app/groups/index.tsx` and `mobile/app/groups/new.tsx`, with joining through an invite link
- [x] T153 [P] [US12] Build screens 68 and 82 in `mobile/app/groups/[id].tsx` and `mobile/app/groups/comments.tsx`
- [x] T154 [US12] Build screens 95 to 98: the options sheet in `mobile/app/groups/[id].tsx` and `mobile/app/groups/comments.tsx`, the report screen in `mobile/app/groups/report.tsx` and the blocked list in `mobile/app/groups/blocked.tsx`
- [x] T155 [US12] Compare boards 67 to 69, 82 and 95 to 98 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US12

---

## Phase 15: User Story 13 - Home-screen widget and inviting friends (Priority: P5)

**Goal**: a widget with calories left and the next meal; invitations by code

**Independent Test**: quickstart.md, scenario US13

- [ ] T156 [US13] Build the widget as native targets under `mobile/targets/widget/` for both platforms, fed by `mobile/src/lib/widgetData.ts`, and screen 66 in `mobile/app/profile/widgets.tsx`
- [ ] T157 [US13] Build screen 63 in `mobile/app/profile/invite.tsx`; accept an invite code at sign-up in `supabase/functions/onboarding-complete/index.ts` (`profiles.invited_by`); grant the configured reward through the purchases provider
- [ ] T158 [US13] Compare boards 63 and 66 with the running app and run the `specs/001-ai-dietitian-app/quickstart.md` scenario US13

---

## Phase 16: Polish & Cross-Cutting Concerns

**Purpose**: what must be true of the whole app before launch

- [ ] T159 [P] Accessibility pass over `mobile/app/` and `mobile/src/components/`: screen-reader labels, text scaling, reduced motion (FR-152)
- [ ] T160 [P] Fill every placeholder from configuration in `mobile/src/lib/config.ts` and `mobile/src/i18n/*.json`: persona title, trial length, invite reward, support answer time, legal texts (needs the owner's open decisions). Decided values: the name Dilim AI; 849.99 TL a year and 149.99 TL a month, set in the stores' product data
- [ ] T161 Run every evaluation set on the three models, record the results in `evals/RESULTS.md`, and set the owner's choice in `supabase/functions/_shared/models.ts` (each run needs the owner's approval of its cost)
- [x] T162 Confirm `supabase/tests/rls.test.ts` covers every table of data-model.md and that no secret key is in `mobile/`
- [ ] T163 Measure the real AI cost per user from `ai_calls` after a week of test use and update `specs/001-ai-dietitian-app/research.md` section 3
- [ ] T164 Translate every string of `mobile/src/i18n/tr.json`, the dietitian's fixed messages and the legal texts into English and German; a native speaker reads the German; `mobile/src/i18n/keys.test.ts` passes (FR-186)
- [ ] T165 [P] Prepare the store listings in `store/` in Turkish, English and German, published under the owner's own name: icon from board 00, screenshots, privacy answers, age rating, review notes
- [ ] T166 Run `specs/001-ai-dietitian-app/quickstart.md` from start to finish on an iPhone and on an Android phone
- [x] T167 Record the launch gates in `specs/001-ai-dietitian-app/checklists/launch.md`: legal review (including the wording of the result guarantee), the trademark search for the name, the dietitian's sign-off of contracts/rules.md and of `data/foods/dishes/`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies
- **Foundational (Phase 2)**: depends on Setup; blocks every user story
- **User stories (Phases 3 to 15)**: all depend on Foundational
- **Polish (Phase 16)**: depends on the stories chosen for launch (US1 to US8)

### User Story Dependencies

- **US1 (P1)**: needs only the foundation
- **US2 (P1)**: needs a user with a plan, so US1 or seeded test data
- **US3 (P2)**: needs meals to observe, so US2
- **US4 (P2)**: needs a plan (US1); "eat as on the menu" writes meals (US2 tables); the trial gate comes with US7
- **US5 (P2)**: needs a plan (US1); the review part extends the `review` function of US3, and without US3 it is created here
- **US6 (P3)**: needs the meal tables and `meal-advice` of US2
- **US7 (P3)**: needs accounts (US1); the gate applies to US2, US3 and US4 features; the guarantee reads meals (US2) and weigh-ins (US5)
- **US8 (P3)**: needs a plan (US1); it extends the `account` function of US7, and without US7 it is created here
- **US9 (P4)**: needs Today (US2)
- **US10 (P4)**: needs `plan-update` (US8), the menu (US4) and reminders (US3); shares migration 0009 with US9
- **US11 (P4)**: needs `activity_days` (US6) and Today (US2)
- **US12 (P5)**: needs accounts (US1)
- **US13 (P5)**: needs Today data (US2) and subscriptions (US7) for the reward

### Within Each User Story

- Tests are written first and fail before the implementation
- Migration before functions; shared helpers before the function that uses them; function before the screens that call it
- The story ends with the board comparison and its quickstart scenario

### Parallel Opportunities

- Phase 1: T004 to T006. Phase 2: T012 to T020 after T008 and T010
- Inside a story every task marked [P] touches its own files
- After the foundation, US1 and the server side of US2 (T038 to T046) can proceed together
- After US2: US3, US4, US5 and US6 can be worked on by different people; US7 and US8 need only US1

---

## Parallel Example: User Story 2

```bash
# Tests first, together:
Task: "Write supabase/tests/functions/meal-advice.test.ts with a stubbed model"
Task: "Write supabase/functions/_shared/context.test.ts"

# Then the independent server helpers together:
Task: "Implement supabase/functions/_shared/context.ts"
Task: "Implement supabase/functions/_shared/foods.ts"
Task: "Write supabase/functions/_shared/prompts/system.ts and prompts/plate.ts"
Task: "Implement the advice templates in supabase/functions/_shared/templates.ts"

# While the app side starts with files that do not depend on the function:
Task: "Implement mobile/src/lib/day.ts"
Task: "Build screen 39 in mobile/app/add.tsx"
Task: "Build screen 44 in mobile/app/meal/[id].tsx"
```

---

## Implementation Strategy

### MVP First (User Stories 1 and 2)

1. Phase 1: Setup
2. Phase 2: Foundational (the rules module and its tests come first)
3. Phase 3: US1, then stop and validate against the reference profile
4. Phase 4: US2, then stop and validate against the reference plate
5. Put this in the hands of a few test users with real Turkish meals and start filling `evals/plates/`

### Incremental Delivery

1. US1 + US2: plan and plate advice (first test release)
2. US3 + US4 + US5: the dietitian loop (reminders, chat, notes, menu, weigh-in, review)
3. US6 + US7 + US8: everything required to launch; then Phase 16 and the launch gates
4. US9 + US10 + US11: themes, Ramadan mode, health data (Ramadan mode before the next Ramadan)
5. US12 + US13: groups, widget, invitations

### Parallel Team Strategy

With two people: one takes the server side (rules, migrations, functions, evaluations), the other
the app (components, screens, board comparison). The contracts in `contracts/` are the boundary
between them.

---

## Notes

- A screen task is done only when the route matches its board and its links
- A screen that is not in `design/screens/` is drawn there, and added to `design/boards.json`, before the task that needs it
- No number shown to a user is typed into a screen: it comes from `rules.ts`, from data, or (prices and dates) from the store's product data
- A release never removes or moves a daily action (logging, quick entry, weigh-in) without keeping the old path for one more release (FR-181)
- Commit after each task or logical group; never commit keys
- Stop at every checkpoint and run the story's quickstart scenario
