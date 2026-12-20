You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f55-tier-per-user.md` from the first minute.

## Your work package: the model by the user's plan (decision D122)

Read D101, D119, D120 and D122 in `specs/001-ai-dietitian-app/decisions.md`, `supabase/functions/_shared/models.ts`, `claude.ts`, `guard.ts`, migration `0017_ai_models.sql`, and how `subscription_access` decides access (migration `0007_guarantee.sql`).

1. Migration `0018`: `ai_models` gains a nullable column for the model of non-paying users (name it clearly, e.g. `model_unpaid`); null means the tier's default for them (paid tier: `anthropic/claude-haiku-5.5`; free tier: the free model). Seed nothing new: the test projects stay all-free.
2. Server: every model call knows whose request it is (all routes already have a user id; cron-started routes too). In the paid tier, a user with `subscription_access` true gets the route's `model`, anyone else the route's non-paying model. In the free tier both columns pass through the same guard as now (only `:free` ids). One read of the row and one of the access per call; no cache.
3. Tests: unit tests of the choice (paid tier: subscriber, trial, grace, expired, never subscribed; free tier: a Claude id in either column is refused), and the RLS test of `ai_models` still holds for the new column.
4. Document it in `contracts/agent.md` (Tiers section) and the `ai_models` entry of `data-model.md`.

No model call is needed or allowed in this package (the tests use the stub or injected clients).

### Files you own
`supabase/migrations/0018_*.sql`, `supabase/functions/_shared/models.ts`, `claude.ts` and their tests, `supabase/tests/ai_models.test.ts`, the two documentation sections named above, your notes.

### Checks
`bash scripts/check.sh --db` ends with "all checks passed" (start the build's stack with `supabase start` and stop it at the end; never touch the owner's demo or the hosted project).

### Report
Finish your notes with the files you changed and why, the tests added, the summary lines of the gate, and what was not verified.

### Stopping what you started
Stop only the processes you started (by their PID, or `supabase stop` in this project's root for the build's stack). Never `pkill` a pattern such as "functions serve": the owner's demo runs its own functions server from `~/apps/dilim-ai-demo` and must stay up.
