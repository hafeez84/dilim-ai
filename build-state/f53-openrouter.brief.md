You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f53-openrouter.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: model calls through OpenRouter, free models by default (decision D119)

Read D3, D7, D29 and D119 in `specs/001-ai-dietitian-app/decisions.md`, `contracts/agent.md` (Model configuration), `supabase/functions/_shared/models.ts`, `claude.ts`, `stub.ts`, `config.ts`, and `evals/README.md`. Read OpenRouter's documentation for its Anthropic-compatible Messages endpoint (`https://openrouter.ai/docs/api/api-reference/anthropic-messages/create-a-message`, `https://openrouter.ai/docs/guides/community/anthropic-agent-sdk`, provider routing and ZDR) and the claude-api skill's TypeScript notes for the SDK's `baseURL` / `authToken` options; follow them, not memory.

1. **Provider.** With `OPENROUTER_API_KEY` set, the server's Anthropic SDK client talks to `https://openrouter.ai/api` with that key as a bearer token (the SDK's auth-token option, the API-key header empty). Without it, behaviour is exactly as today (`ANTHROPIC_API_KEY`, and the stub of D29 when neither key is set: the stub's condition becomes "no model key at all"). Add both variables to `EnvName` and to `supabase/functions/.env.example`.
2. **Tiers** in `models.ts`, chosen by `AI_TIER`: `free` whenever it is not exactly `paid`. Free: every route uses `nvidia/nemotron-3.5-super-vl:free` (one constant, so a route can move later in one line); a free request never carries a fallback list, Claude-only betas, or anything that could make OpenRouter route to a paid model. Paid: D3's routes on `anthropic/claude-haiku-5.5` / `anthropic/claude-sonnet-5.5` when going through OpenRouter (the bare `claude-…` ids when going to Anthropic directly), and OpenRouter's zero-data-retention routing required. Find out with real **free** calls which request fields the free model accepts through OpenRouter's Messages endpoint (structured output, strict tools, `effort`, images as base64) and shape the free requests so every route works; write down what was refused and how you shaped around it. A unit test proves: unset or unknown `AI_TIER` gives only `:free` models and no fallback field; `paid` gives the Claude ids with ZDR.
3. **Prove each route on the free model** against the local stack (functions served with an env file **outside the repository**, e.g. `$TMPDIR/dilim-or.env` with mode 600, holding `OPENROUTER_API_KEY` from `security find-generic-password -s "Dilim AI OPENROUTER_API_KEY" -a dilim-ai -w`, deleted at the end; never print the key): a plate photo (find an image the tests or `evals/plates` already use), a text meal, a label, a chat message that uses a tool, a weekly menu, and a review, each through its function as the app calls it, for the reference user of `supabase/tests/fixtures/reference.ts`. For each: the status, whether the answer passed the server's schema and checks, and one line on its quality in Turkish.
4. **Evaluation sets on the free model.** Let `evals/run.ts` take a free model id (its estimate is $0 for `:free` ids, so no `--yes-spend` is needed for them; a paid id still needs it). Run `advice`, `safety`, `chat` and `menus` with a small `--limit` each (stay well under 200 requests in total; OpenRouter allows 1,000 free requests a day), let a run append to `evals/RESULTS.md` as the README says, and say which judge each set used. `plates` waits for the owner's photos.

**Approval**: the owner approved free calls (D119). **No paid call**: never use a non-`:free` model id in a real request.

### Files you own
`supabase/functions/_shared/models.ts`, `claude.ts`, `config.ts`, `stub.ts` and their tests, `supabase/functions/.env.example`, `evals/run.ts` and the files it needs, `evals/README.md`, `evals/RESULTS.md` and the results files a run writes, `specs/001-ai-dietitian-app/contracts/agent.md` (Model configuration only), your notes. Touch nothing else; if something else must change, say so in your notes.

### Running things
Start the build's stack with `supabase start` in the root and serve the functions yourself; stop both at the end. Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17") and never the hosted project.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed" (the tests run with the stub; no test may call a model).
- The unit test of point 2 fails before your change and passes after.
- Point 3's six routes and point 4's runs, as described.

### Report
Finish your notes with: the files you changed and why, what the free model refused and how requests were shaped, the six routes with status and quality, the eval results (with `evals/RESULTS.md`'s lines), the summary lines of `bash scripts/check.sh --db`, and what was not verified.
