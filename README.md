# Dilim AI

**An AI nutrition coach app for Türkiye, built spec-first with [GitHub Spec Kit](https://github.com/github/spec-kit) and Claude Code.**

A personal calorie plan with three paces, portion advice from a photo of the plate ("eat all, half, leave" per item), a weekly Turkish menu, weekly weigh-ins that adapt the plan, and one AI nutrition coach (*beslenme koçu*) that knows each user. *Dilim* is Turkish for a slice, which is what the logo shows.

<p align="center">
  <img src="design/png/00-Marka.png" width="22%" alt="Brand screen">
  <img src="design/png/01-Main.png" width="22%" alt="Welcome screen">
  <img src="design/png/10-Plan.png" width="22%" alt="Personal plan">
  <img src="design/png/12-Beslenme.png" width="22%" alt="Nutrition">
</p>

## Highlights

- **Spec-driven development with Spec Kit.** A [constitution](.specify/memory/constitution.md) with eight non-negotiable principles, a [spec](specs/001-ai-dietitian-app/spec.md) of 13 user stories and 103 requirements, a [technical plan](specs/001-ai-dietitian-app/plan.md), and [167 tasks](specs/001-ai-dietitian-app/tasks.md) in build order, 158 of them built and verified. Every design decision is recorded with its reason in [`decisions.md`](specs/001-ai-dietitian-app/decisions.md) (more than 130 so far).
- **Numbers come from rules, never from the model.** Calories, portions and budgets are computed by a deterministic rules layer with a runnable check. The model writes the words, and its suggestions are validated against the rules before the user sees them. On 400 profile-and-plate cases, the rules layer respects the calorie budget every time.
- **AI quality is measured, not assumed.** An [evaluation harness](evals/) runs four sets: chat with tool calls, plate advice, safety (judged by a second model) and weekly menus. It records accuracy, failures, tokens, cost and latency per model. The [results](evals/RESULTS.md) compare a free model with Claude Haiku, Sonnet and Opus on the same cases, to inform which model serves which feature.
- **Production-shaped stack.** Expo / React Native app with Expo Router, i18next, camera, voice input, notifications, Sign in with Apple and Google, and in-app subscriptions. Supabase backend: Postgres with row-level security, 19 migrations, and 12 Deno Edge Functions (chat, meal advice, menus, barcode, weigh-in, store webhooks, push jobs, weather).
- **Tested where it matters.** Unit tests in the app, Maestro end-to-end flows in [`e2e/`](e2e/), and scripted checks for the design links, the calculation rules and the food list.
- **Agents with a job each.** The build runs as an architect that decides and builders that write code, with three domain advisers beside them (dietetics, plate photos, menus); inside the app one AI nutrition coach acts through tools. See [Agents](#agents).
- **Research-backed product.** 1,186 reviews of the top five competing apps on both stores analyzed to set priorities, and a food list of 305 Turkish dishes as recipes with nutrition computed from USDA data, in Turkish, English and German.
- **Designed before built.** More than 130 screens as plain HTML, clickable end to end, each mapped to its route and user story.

## Agents

**For the build** (Claude Code subagents in [`.claude/agents/`](.claude/agents/); [`HARNESS.md`](HARNESS.md) says how they work together):

| Agent | Job |
|---|---|
| [`architect`](.claude/agents/architect.md) | Takes the decisions, records each with its reason, reviews the builders' work. Writes no feature code. |
| [`builder`](.claude/agents/builder.md) | Writes the code and tests of one work package from a written brief, proves it on a simulator, never commits. |
| [`dietitian`](.claude/agents/dietitian.md) | Dietetics adviser: energy arithmetic, safe rates of loss by weight and height, why the first weeks are faster, when a doctor is needed. Consulted before any change to the paces or safety limits. It is not the registered dietitian whose sign-off the launch needs. |
| [`plate-analyst`](.claude/agents/plate-analyst.md) | Photo-analysis adviser: how a plate photo becomes foods and portions, what a photo cannot show, how to judge a vision model on weighed plates. |
| [`menu-planner`](.claude/agents/menu-planner.md) | Food-suggestion adviser: composing a Turkish week people will follow, exclusions and conditions first, Ramadan, "what can I eat now?". |

The advisers show their arithmetic and propose rules and tests; they do not write feature code. They were tried on concrete cases inside a Claude Code session, with no paid model call; their answers, and what each test found wrong in the app and in the agent's own instructions, are in [`build-state/agent-tests/`](build-state/agent-tests/). The photo test had no real food photos to work on, so recognition and portion size are still untested.

**In the app** there is one AI nutrition coach, not several personas ([contract](specs/001-ai-dietitian-app/contracts/agent.md)). It works through ten tools: it reads the user's day, summary, menu and the plan options the rules allow, searches the food list, remembers preferences, proposes a meal to log from the conversation (logged only when the user taps), adds water and offers buttons to the right screen. Three rules bound it: a number comes from the rules or the food list, never from the model; a change to the user's records needs the user's tap; each user has a daily cap on model calls. The next steps (a menu built in a checking loop, a plate photo with a food-list look-up, an evening look at the day) are decided but not built ([decision D136](specs/001-ai-dietitian-app/decisions.md)).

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
| `CLAUDE.md`, `HARNESS.md`, `.claude/agents/` | How the build runs with Claude Code: rules, packages, acceptance, and the five agents |

## Checks

```sh
python3 design/build.py                                          # screens and links
python3 specs/001-ai-dietitian-app/contracts/rules_check.py      # every number on the screens
python3 data/foods/build_foods.py                                # the food list
```

Built by [Hafizullah Qasemi](https://github.com/hafeez84).
