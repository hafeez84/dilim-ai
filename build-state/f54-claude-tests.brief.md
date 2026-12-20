You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f54-claude-tests.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the f53 tests on Claude Haiku 5.5, Sonnet 5.5 and Opus 5.5 (decision D121)

Read D7, D119, D120 and D121 in `specs/001-ai-dietitian-app/decisions.md`, `build-state/f53-openrouter.md` (what was run on the free model and how), `evals/README.md`, `evals/run.ts`, and `supabase/functions/_shared/models.ts` / `claude.ts`.

**Money**: this package may spend **at most $8 in total**. Before every paid run, print the runner's estimate, read the balance (`curl -s https://openrouter.ai/api/v1/credits -H "Authorization: Bearer $KEY"`: `total_credits - total_usage`), and run only if the estimate plus $1 fits both the balance and what is left of the $8; otherwise lower the run's `--limit` and say so. Keep a running total in your notes. The key: `security find-generic-password -s "Dilim AI OPENROUTER_API_KEY" -a dilim-ai -w`; never print it, keep it only in an env file outside the repository (mode 600) that you delete at the end.

1. **Runner**: `evals/run.ts` accepts `anthropic/claude-haiku-5.5`, `anthropic/claude-sonnet-5.5` and `anthropic/claude-opus-5.5` through OpenRouter (the same request shape as the server's paid tier: zero data retention, no server-side fallback), with prices from the claude-api skill's model table (Haiku 5.5 $0.10 / $0.50, Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20 per million tokens; cache reads and writes as the runner already prices them), `--yes-spend` still required. Let the safety set take a separate judge (`--judge <id>`); judge all three with `anthropic/claude-sonnet-5.5`. A unit test covers the new ids' prices and that a paid id without `--yes-spend` sends nothing.
2. **The six features per model** on the local stack, as f53 did them (same image, same reference user): plate photo, typed meal, label, chat with a tool, weekly menu, weekly review. Serve the functions with `AI_TIER=paid` and set the model in `ai_models` (Haiku for plate, text, label, chat; then each model in turn for all six, so each model is tried on every feature). For each: status, schema and checks passed, latency, cost (from `ai_calls`), one line on quality in Turkish.
3. **Evaluation slices per model**, the same as f53: `advice --limit 20`, `chat --limit 10`, `safety --limit 12` (judge Sonnet 5.5), `menus --limit 3`. Let each run append to `evals/RESULTS.md`.
4. **The free model again** (`nvidia/nemotron-3.5-super-vl:free`) for plate and label and the same four slices, if OpenRouter's free cap allows it today (read the `X-RateLimit-*` headers; the account's cap rises to 1,000 a day once it holds $10 of credit). Skip what the cap does not allow.
5. **A comparison** at the top of your report and as a section in `evals/RESULTS.md`: one row per feature and set, one column per model (free, Haiku, Sonnet, Opus): pass or fail, the set's main number, latency, cost.

### Files you own
`evals/` (runner, its tests, README, RESULTS.md and the results files a run writes), your notes. The server code stays as f53 left it; if a feature fails because of the server, say why in your notes instead of changing it.

### Running things
Start the build's stack with `supabase start` in the root and serve the functions yourself; stop both at the end and put every `ai_models` row back to the free model. Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17") and never the hosted project.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed" (no test calls a model).
- The total spent, read from the OpenRouter balance before and after, is in your report and is at most $8.

### Report
Finish your notes with: the comparison table, the money spent (balance before and after), the files you changed, the summary lines of `bash scripts/check.sh --db`, and what was not verified.
