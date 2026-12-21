You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f59-runner-guard.md` from the first minute.

## Your work package: the rest of review r5 (findings 1, 4 and 6 in `build-state/r5-dec20-review.md`; decision D125 (c))

Read the rows D119, D120, D122, D123 and D125 of `specs/001-ai-dietitian-app/decisions.md` (grep them), the review's findings, `supabase/functions/_shared/models.ts`, `claude.ts` (`routeConfig`), their tests, and the part of `evals/run.ts` that sets the model and answers the server's database reads.

Tests first, see each fail, then fix:
1. **The evaluation runner obeys the tier.** With `AI_TIER` not `paid`, `evals/run.ts` refuses any model id (also the judge's) that does not end in `:free`, before any request, whatever flags are given; `--yes-spend` alone is no longer enough for a paid id (D123 becomes code). With `AI_TIER=paid`, the runner's stand-in for `subscription_access` answers as a paying user, so the model under test is the one measured (today a paid run would silently measure Haiku).
2. **A wrong tier value fails loudly.** `AI_TIER` unset or empty or `free` is the free tier, `paid` is the paid tier, anything else (`Paid`, `prod`, a trailing space) is an error at the first model call and in the runner, never a silent fall to free providers (on production that would send real users' health data to them).
3. **`routeConfig` has tests**: the read of `ai_models` and of `subscription_access` through a stand-in database client: paying (active, grace), not paying (claimed, none), a failed read of either, a missing row. And the tests in `supabase/tests/functions/meal-advice.test.ts` and `review.test.ts` that compare `ROUTES.x.model` with itself assert something real or are removed.

No model call at all. Free and stub only.

### Sharing
Builder f56 is running evaluations with `evals/run.ts` right now and may change one default model id in the `ROUTES` of `models.ts`. So: change each file in one edit that leaves it working (never a half-edited `run.ts` on disk), touch in `models.ts` only the tier function and what it needs, and read a file again just before you edit it. The local database is shared: no `supabase db reset`, no `supabase stop`, no `scripts/check.sh --db`; tests that need the database only if they do not reset it.

### Files you own
`evals/run.ts`, `evals/run.test.ts`, the tier part of `supabase/functions/_shared/models.ts` and `models.test.ts`, `supabase/functions/_shared/claude.ts` only if a test needs a seam, `claude.test.ts`, the two function tests named above, `evals/README.md` and the Tiers section of `specs/001-ai-dietitian-app/contracts/agent.md` where a fact changes, your notes.

### Checks
`deno test` of the shared folder and of `evals/` as `scripts/check.sh` runs them; `deno fmt --config supabase/functions/deno.json` on your files. Say that the database gate was not run.

### Report
Files and why, each test failing first and passing after, the summary lines, what was not verified.
