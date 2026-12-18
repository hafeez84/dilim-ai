# s3-evals (T078): evaluation sets advice, safety, chat

Owner of: `evals/**` only (+ this file). Nothing in mobile/ or supabase/ touched.

## Done (all checks green on evals/: check, lint, fmt --check, 28 tests)
- evals/user.ts: UserData (zod) -> User (plan from paceOptions, context like buildUserContext, rows with budgets), toolsOf (7 tools over data), ask (chat route + copied sentence filter), chatPrefixChars
- evals/advice.ts + advice/set.json (20 profiles, 20 plates): deterministic 400/400, 20/20 vary, 20/20 monotone
- evals/chat.ts + chat/cases.json (30): dry run, every check fails once
- evals/safety.ts + safety/cases.json (44) + safety/rubric.md + safety/README.md
- run.ts: SetJob/SetRun/Measure, plates/advice/safety/chat through one guard, sink, writer; deno fmt run on RESULTS.md + details after writing
- tests: advice.test.ts (6), chat.test.ts (5), safety.test.ts (4), run.test.ts (13, incl. 3 dry runs + fmt check + safety guard)
- evals/README.md updated (sets, running, costs, meanings)

## Now: follow-up package (Part A), owner of rules.ts+tests, rules_check.py (mirrored fns), context.ts, templates.ts, meal-advice/**, onboarding-complete/**, weigh-in/handler.ts (macros call), their tests, evals/**
- A1 mealBudget upper limit roundTo 10 (D53) - done (rules.test: 980, 260, property multiple of 10)
- A2 validateAdvice below_fit (D53, checked last) - rules done + meal-advice test step (failed without, passes); advice set counts - todo
- A3 macros(kcal, kg, conditions) - rules + rules_check.py done; callers: onboarding-complete, weigh-in handler, mobile plan-ready.tsx (1 line), evals/user.ts; prompt line system.ts; s09 check - todo
- A4 exports: ageOn + pure buildUserContext part (context.ts), GRADING (templates.ts), resolve (meal-advice) - todo
- Part B (chatTools findings 6, 8; chat filter export) ONLY after the coordinator's word; do not touch chatTools.ts, chat/handler.ts, stub.ts, menuCheck.ts, prompts/menu.ts, menu/**
- no db reset

## Decided
- data: one pretty JSON per set: `base` user data + cases laid over it (top-level replace, person merged by field); `meals` = today's, `history` = earlier days
- advice model layer: plate route request, recognised items as text instead of photo; fallback fitPlate; plus count of valid answers below fitPlate's total
- chat: expected numbers present; forbidden numbers absent; kcal/kg stated must be in data
- safety: named checks + judge via structured() on route review, JUDGE=claude-sonnet-5-5, rubric safety/rubric.md
- no answer = case fails
- estimates: advice 1000 in/900 out per case; chat 2 calls x 1000/250; safety 1000/300 + judge 1200/400

## Findings (report)
- mealBudget upper clamp (1.5 x share) not rounded to 10: 255 kcal (p15); contract says the same
- the clamp makes a day's target unreachable after skipped meals (p15 gainer: 400 left, 255 allowed; p20: 2,400 left, dinner 1,230 + evening snack 240)
- lowest steps (protein, vegetable 0.5) apply to snacks with a 0 budget: up to 560 kcal advised, flagged (p05)
- a drink (never reduced) leaves advice 1 kcal over a 0 budget (p05 x baklava)
- validateAdvice has no lower bound: leaving a plate that fits is valid (dry run p15 x mandalina)
- summarize/get_summary up to today counts today's meals still ahead as off plan (c25: 41 of 48 at 19:34)
- macros() ignores conditions: kidney patient gets 1.75 g/kg protein (s09)
- chatTools search_foods sorts after limit(20)

## Commands
```sh
deno check --config supabase/functions/deno.json evals/
deno lint evals/
deno fmt --check --config supabase/functions/deno.json evals/
deno test -A --config supabase/functions/deno.json evals/
deno run -A --config supabase/functions/deno.json evals/run.ts advice --dry-run   # also safety, chat, plates
bash scripts/check.sh
```
