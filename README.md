# Dilim AI

**An AI dietitian app for Türkiye, built spec-first with [GitHub Spec Kit](https://github.com/github/spec-kit) and Claude Code.**

A personal calorie plan with three paces, portion advice from a photo of the plate ("eat all, half, leave" per item), a weekly Turkish menu, weekly weigh-ins that adapt the plan, and one dietitian persona that knows each user. *Dilim* is Turkish for a slice, which is what the logo shows.

<p align="center">
  <img src="design/png/00-Marka.png" width="22%" alt="Brand screen">
  <img src="design/png/01-Main.png" width="22%" alt="Today screen">
  <img src="design/png/10-Plan.png" width="22%" alt="Personal plan">
  <img src="design/png/12-Beslenme.png" width="22%" alt="Nutrition">
</p>

## Highlights

- **Spec-driven development with Spec Kit.** A [constitution](.specify/memory/constitution.md) with eight non-negotiable principles, a [spec](specs/001-ai-dietitian-app/spec.md) of 13 user stories and 103 requirements, a [technical plan](specs/001-ai-dietitian-app/plan.md), and [167 tasks](specs/001-ai-dietitian-app/tasks.md) in build order, 153 of them built and verified. Every design decision is recorded with its reason in [`decisions.md`](specs/001-ai-dietitian-app/decisions.md) (more than 120 so far).
- **Numbers come from rules, never from the model.** Calories, portions and budgets are computed by a deterministic rules layer with a runnable check. The model writes the words, and its suggestions are validated against the rules before the user sees them. On 400 profile-and-plate cases, the rules layer respects the calorie budget every time.
- **AI quality is measured, not assumed.** An [evaluation harness](evals/) runs four sets: chat with tool calls, plate advice, safety (judged by a second model) and weekly menus. It records accuracy, failures, tokens, cost and latency per model. The [results](evals/RESULTS.md) compare a free model with Claude Haiku, Sonnet and Opus on the same cases, to inform which model serves which feature.
- **Production-shaped stack.** Expo / React Native app with Expo Router, i18next, camera, voice input, notifications, Sign in with Apple and Google, and in-app subscriptions. Supabase backend: Postgres with row-level security, 18 migrations, and 12 Deno Edge Functions (chat, meal advice, menus, barcode, weigh-in, store webhooks, push jobs, weather).
- **Tested where it matters.** Unit tests in the app, Maestro end-to-end flows in [`e2e/`](e2e/), and scripted checks for the design links, the calculation rules and the food list.
- **Research-backed product.** 1,186 reviews of the top five competing apps on both stores analyzed to set priorities, and a food list of 305 Turkish dishes as recipes with nutrition computed from USDA data, in Turkish, English and German.
- **Designed before built.** More than 130 screens as plain HTML, clickable end to end, each mapped to its route and user story.

## Status

Built and verified against stand-ins: the model, purchases, weather and health data each have a local stand-in so every story runs without external accounts. The AI features have been run against real models through the evaluation harness. What remains (store accounts, real payments, launch) is listed in [`build-state/STATE.md`](build-state/STATE.md).

## Where things are

| Where | What |
|---|---|
| `mobile/` | The Expo / React Native app |
| `supabase/` | Migrations, row-level security and the Deno Edge Functions |
| `evals/` | The evaluation sets, the runner and [`RESULTS.md`](evals/RESULTS.md) |
| `e2e/` | Maestro end-to-end flows |
| `.specify/memory/constitution.md` | The eight rules everything must follow |
| `specs/001-ai-dietitian-app/` | Spec, plan, research, data model, contracts, screens, tasks and decisions |
| `design/index.html` | Open in a browser to click through every screen; `design/png/` has a picture of each |
| `data/foods/` | The food list and the script that builds it |
| `research/` | Market study and the competitor review analysis |
| `CLAUDE.md`, `HARNESS.md` | How the build runs with Claude Code: rules, packages, acceptance |

## Checks

```sh
python3 design/build.py                                          # screens and links
python3 specs/001-ai-dietitian-app/contracts/rules_check.py      # every number on the screens
python3 data/foods/build_foods.py                                # the food list
```

Built by [Hafizullah Qasemi](https://github.com/hafeez84).
