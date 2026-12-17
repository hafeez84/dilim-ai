# Implementation Plan: Dilim AI, an AI dietitian app for Turkey

**Branch**: `001-ai-dietitian-app` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

A phone app that gives each user a calorie plan with three paces, tells them how much of the plate
in front of them to eat, builds a weekly Turkish menu they can change three times a week, checks
their weight weekly and adapts the plan, and speaks to them through one dietitian persona that
remembers how they behave.

Technical approach: an Expo app whose screens are the 114 boards in `design/`; one Supabase project
for data, sign-in, files, server functions and schedules; Claude called only from server
functions through six narrow routes; and a single pure rules module, shared by app and server,
that owns every number. See [research.md](./research.md) for the reasons.

## Technical Context

**Language/Version**: TypeScript 5 throughout. App on React Native through Expo (current stable
SDK at the time of setup). Server functions on Supabase Edge Functions (Deno). SQL for schema,
policies and schedules.

**Primary Dependencies**: Expo and Expo Router; `@supabase/supabase-js`; `@anthropic-ai/sdk` and
`zod` (server functions only); RevenueCat SDK; native Apple and Google sign-in modules; Expo
camera, notifications and location modules; an i18n library. Each is justified in
[research.md](./research.md).

**Storage**: Supabase Postgres with row-level security ([data-model.md](./data-model.md));
Supabase Storage private buckets `plates` and `exports`; on the phone, secure storage for the
session and app storage for sign-up answers, the photo queue and the last Today.

**Testing**: `deno test` for the rules module, schemas and functions; `supabase test db` or a
Deno test with two users for row-level security; the evaluation sets in `evals/` for AI
behaviour; side-by-side comparison of each screen with its board. No UI test framework.

**Target Platform**: iPhone and Android phones, portrait, in the OS versions supported by the
chosen Expo SDK. Backend in Supabase region `eu-central-1`.

**Project Type**: mobile app with a managed backend.

**Performance Goals**: plate advice within 10 seconds for 90% of photos; chat starts answering
within 3 seconds; a menu change ready within 30 seconds; Today opens from stored data within
1 second.

**Constraints**: Edge Functions allow 2 seconds of CPU per request, 256 MB of memory and
150 seconds until the first byte; no health data leaves the phone before consent; photos sent at
1,568 pixels on the long edge; every number from `rules.ts`; Turkish number and date formats.

**Scale/Scope**: 114 boards, 13 user stories, 12 server functions, 31 tables, three languages
(Turkish, English, German) at launch. Sized for the first
10,000 active users on one Supabase Pro project; the AI cost per user is the scaling cost
(research.md, section 3).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan meets it | Result |
|---|---|---|
| I. Numbers come from rules | `rules.ts` owns targets, paces, budgets, carry-over and limits; `meal-advice`, `menu`, `weigh-in`, `plan-update` and `onboarding-complete` recompute through it; model output passes `validateAdvice` or is replaced by `fitPlate`; `plans` is not writable from the app | Pass |
| II. The design is the UI contract | one route file or component per board in [screens.md](./screens.md); the boards are plain HTML in `design/screens/`; boards 84 to 108 (states found while writing the spec and changes after the competitor study) are drawn and approved | Pass |
| III. Health data | sign-up answers stay on the phone until screen 19; row-level security on every table; `buildUserContext` carries no identity; photos stored only with `keep_photos`; notes, export, consent and deletion are in stories 3 and 8 | Pass |
| IV. Not a medical product | hard limits in the shared system prompt and in code; restricted mode in `paceOptions`; persona title in configuration; `safety` evaluation set | Pass |
| V. Simplest thing that works | one backend; local notifications; views instead of aggregates; polling instead of live connections; five outside services, each recorded below | Pass, see Complexity Tracking |
| VI. Tested and measured | `rules.test.ts` ports `rules_check.py`; schemas on every route; isolation test per table; five evaluation sets | Pass |
| VIII. Honest money, quiet app | the welcome screen states cost and time; the first advice is free; the trial screen shows full amounts and dates from the store's product data; one subscription; 72-hour grace; no pop-ups after logging; rating request under FR-177 | Pass |
| VII. Turkey first | Turkish strings are the source; `format.ts` for numbers and dates; Turkish food list; Ramadan mode in story 10 | Pass |

Re-check after Phase 1 design (data model and contracts written): no new violations. `plans`,
`weekly_menus`, `menu_meals`, `weekly_reviews`, `subscriptions` and `chat_messages` are read-only
for the app, which strengthens Principle I.

## Project Structure

### Documentation (this feature)

```text
specs/001-ai-dietitian-app/
├── plan.md              # This file
├── spec.md              # What and why
├── research.md          # Decisions, checked facts, cost per user
├── data-model.md        # Tables, policies, views
├── screens.md           # The boards mapped to routes and stories
├── quickstart.md        # How to run and validate each story
├── contracts/
│   ├── rules.md         # The rules module and its reference values
│   ├── rules_check.py   # Executable check of rules.md
│   ├── api.md           # Server functions
│   └── agent.md         # The dietitian: routes, prompts, memory, evaluations
├── checklists/
│   └── requirements.md  # Specification quality checklist
└── tasks.md             # Work items by user story
```

### Source Code (repository root)

```text
mobile/                              # Expo app
├── app.config.ts
├── app/                             # routes, one per board (screens.md)
│   ├── _layout.tsx                  # session, subscription and offline gates
│   ├── index.tsx                    # 01 Welcome
│   ├── (onboarding)/                # 02-10, 18: nine questions and the plan
│   ├── setup/                       # 11-15: questions asked later, in context
│   ├── (auth)/                      # 19, 70-72
│   ├── paywall.tsx, why.tsx         # 20, 103
│   ├── (tabs)/                      # 21 Today, 32 Menu, 34 Progress, 25 Dietitian
│   ├── scan/                        # 22-24, 40-43, 45-46
│   ├── food/                        # 47-51
│   ├── meal/[id].tsx                # 44
│   ├── menu/[mealId].tsx            # 33
│   ├── day/[date].tsx               # 54
│   ├── profile/                     # 55-66
│   └── groups/                      # 67-69
├── src/
│   ├── components/                  # buttons, cards, rings, sheets, dialogs, toast, tab bar
│   ├── theme/                       # tokens.ts (board 00), seasons/
│   ├── i18n/                        # tr.json (source), en.json, de.json
│   └── lib/                         # supabase, api, format, notifications, onboardingStore,
│                                    # offlineQueue, purchases, health, rules (re-export)
└── assets/

supabase/
├── config.toml
├── migrations/                      # 0001_core … 0010_community; each holds its story's cron jobs
├── seed/                            # foods_tr.csv, cities_tr.json
├── functions/
│   ├── _shared/                     # rules.ts, rules.test.ts, config.ts, guard.ts, claude.ts,
│   │                                # models.ts, schemas.ts, context.ts, foods.ts, templates.ts,
│   │                                # stats.ts, chatTools.ts, menuCheck.ts, prompts/
│   ├── onboarding-complete/  meal-advice/  chat/  menu/  weigh-in/  plan-update/
│   ├── review/  barcode/  account/  store-webhook/  push-jobs/  weather-refresh/
└── tests/                           # rls.test.ts, functions/*.test.ts

data/foods/                          # the food list: recipes, USDA ingredients, build script
evals/                               # plates, advice, safety, menus, chat + run.ts
design/                              # the boards: screens/*.html, boards.json, index.html, png/, build.py
specs/                               # this folder
```

**Structure Decision**: mobile app plus managed backend. `mobile/` holds the Expo app with one
route file per board. `supabase/` holds everything that runs on the server; the rules module
lives in `supabase/functions/_shared/rules.ts` and is re-exported to the app by
`mobile/src/lib/rules.ts`. `evals/` is separate because it is run by hand and costs money.
`design/` holds the boards as plain HTML files with their own index and build script. It is the
only place where screens are changed, and it needs no account and no network.

## Build order

| Step | Stories | Result |
|---|---|---|
| 1 | Setup, Foundation | project runs; rules module passes its tests; tables and policies exist; design tokens and shared components match board 00 |
| 2 | US1, US2 | the first release candidate: sign up, get a plan, photograph a plate, get advice, log it |
| 3 | US3, US4, US5 | the dietitian: reminders, chat, notes, weekly menu, weigh-in and review |
| 4 | US6, US7, US8 | everything needed to launch: other logging, subscription, settings and privacy |
| 5 | US9, US10, US11 | themes, Ramadan mode, health data |
| 6 | US12, US13 | groups, widget, invitations |

Launch needs steps 1 to 4, the launch gates of the constitution and the owner's open decisions.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Principle V asks for every service beyond Supabase to be recorded.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Anthropic API | food recognition, advice wording, menus, chat | no rules-only approach can read a photo or hold a conversation |
| RevenueCat | subscriptions on two stores with trials and restores | writing two store integrations and receipt validation is more code and more risk |
| Expo push service | inactivity nudges and trial reminders start on the server | local notifications cannot react to something the phone does not know |
| Transactional e-mail sender | sign-in codes in production and the export link | the built-in mailer is rate-limited and meant for testing |
| Product and weather data (Open Food Facts, a weather provider) | barcodes and the weather themes | typing every product by hand; themes by season only would drop an owner requirement |
| A rules file shared by two runtimes | the plan is shown before consent and stored after it | calculating only on the server sends health data before consent |
