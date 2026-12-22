# f77 plate prompt and its evaluation
Started 22 Dec. Read: contracts/agent.md D138 paragraph, plate-analyst test, run.ts, handler.ts.
Finding: budget reaches model (user_context JSON today.next_meal.budget_kcal, prompt names it).
Doing: schema/maxQuestions, prompt, evals scoring (advice_differs), no_food cases, tests.
Done: schemas.test (max 1 question), prompts/plate.test.ts, plate.ts prompt (no_food rule, one question tied to budget, bread/drink), rules.ts maxQuestions 1 (questionMinEffectPercent removed), handler.ts exports fractionsFor (advise uses it).
Doing: evals/run.ts advice score (adviceScore, expect no_food, per-case budget), sample no_food photos, tests.
Plan: no_food cases go in evals/plates/sample (manifest `expect: "no_food"`, items []); photos generated with Pillow (synthetic, not real).
Commands: cd supabase/functions && deno test -A --quiet _shared/ ; bash scripts/check.sh
Done: run.ts adviceScore/no_food/budget/expect + tests written; next: sample photos+manifest, run tests, README/RESULTS append, gate
Done: sample photos+6 manifest entries, tests green in evals/run.test.ts. Next: plates/README + evals/README append, RESULTS append?, gate, db tests
ALL DONE 22 Dec: scripts/check.sh "all checks passed"; deno test supabase/tests 53 passed (413 steps).
Files: prompts/plate.ts(+test), rules.ts (maxQuestions 1, questionMinEffectPercent removed), schemas.test.ts, meal-advice/handler.ts (fractionsFor exported), evals/run.ts, run.test.ts, plates/README.md, README.md, plates/sample/{manifest.jsonl, photos/6 new}.
Check: deno run -A --config supabase/functions/deno.json evals/run.ts plates --dry-run --dir evals/plates/sample
Open (not mine): contracts/agent.md schema comment says "at most 2"; mobile/app/scan/question.tsx + i18n titleTwo now unreachable.
