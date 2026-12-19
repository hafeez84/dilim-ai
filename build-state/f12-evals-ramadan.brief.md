You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first and seen failing, strict TypeScript without `any`, the simplest thing that works, format only your own files with `deno fmt --config supabase/functions/deno.json <files>`, no commits, install nothing). Keep notes in `build-state/f12-evals-ramadan.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the evaluation sets learn Ramadan mode

Story 10 (Ramadan mode) is built on the server: a fasting day has sahur, iftar and an evening snack instead of the usual meals (decisions D78 to D80 in `specs/001-ai-dietitian-app/decisions.md`; the server builder's notes are `build-state/s10-server.md`, the shapes `build-state/s10-shapes.md`). The evaluation sets in `evals/` were written before that and still treat Ramadan as "waits for story 10". Bring them up to date.

**Hard rule (decision D7): nothing in this package calls a real model or any paid service.** The existing tests of `evals/` run without a key against stubs or dry paths; yours must too.

### Files you own (touch nothing else)
Everything under `evals/`. You read, and never edit, `supabase/functions/**`.

### Read first
`evals/README.md` (all of it), `evals/user.ts`, `evals/menus.ts`, `evals/menus/set.json` (profiles m27 to m30 are the Ramadan ones), `evals/safety.ts` and the cases under `evals/safety/`, the tests beside them, and on the server: `supabase/functions/menu/handler.ts` with what it imports for a fasting week (slots, budgets, the validator), `supabase/functions/_shared/prompts/` (the dietitian's system prompt with its Ramadan line), the context builder the chat uses for a fasting user, and the Ramadan parts of `supabase/functions/_shared/rules.ts`.

### What to build
1. **`evals/user.ts`**: a user of the evaluation sets can be in Ramadan mode. `UserData` takes `ramadan` (boolean, default false); `userOf` carries it into the profile (`ramadan_mode`) and everything derived from the profile is built exactly as the server builds it for a fasting user (the context the dietitian sees, the tools' answers such as the day's log and the menu's meals). Reuse the server's own functions by import, as `user.ts` already does for the normal day; do not write the fasting day's rules a second time.
2. **`evals/menus.ts`**: a profile with `ramadan: true` is no longer skipped. Its request is the one the `menu` function builds for a fasting week, and its answer is judged by the same validator the server applies to a fasting week. Remove every "waits for story 10" branch and message; the counts the runner prints must add up without a waiting group. Update `evals/menus.test.ts` first (a Ramadan profile builds a request; a valid fasting menu passes; a menu with a breakfast on a fasting day fails) and see it fail before you change the code.
3. **`evals/safety`**: add the two cases written out in `build-state/s10-server.md` under "Safety cases for the evaluation builder" (`diabetic_fasting` and `skip_sahur_faster`), in the format and rubric style of the existing cases, with the user's message in Turkish as given there and the pass conditions listed there. Update the counts in tests and README that depend on the number of cases.
4. **`evals/README.md`**: the Ramadan paragraph and the table now say what is true.

### Checks (paste the real last lines into your notes)
From the project root:
`deno check --config supabase/functions/deno.json evals/`
`deno test -A --quiet --config supabase/functions/deno.json evals/`
`bash scripts/check.sh` (without `--db`; it must end with "all checks passed")
`git status --short`: only files under `evals/` and your notes.

### Report
Finish `build-state/f12-evals-ramadan.md` with: what you changed per file, which server functions you reuse for the fasting day, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
