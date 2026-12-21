You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f56-free-routes.md` from the first minute.

## Your work package: every model route on a free model (STATE.md "Next", items 1 and 2)

Read D119, D120, D122, D123 and D124 in `specs/001-ai-dietitian-app/decisions.md`, the notes of the package before you (`build-state/f53-openrouter.md`: what worked, what failed and why), `supabase/functions/_shared/models.ts` and `claude.ts`, and `evals/README.md`.

**Free models only (D123).** Every model id you call ends in `:free`. Never set `AI_TIER`, never pass `--yes-spend` with a paid id. The OpenRouter account now holds credit, so the free cap should be 1,000 requests a day instead of 50: read the rate-limit headers of your first call and note the real figure. Stay under 850 requests in total and never run two model jobs at once (f53 lost runs to the per-minute limit).

State when you start: f53 proved the routes `text` and `chat` on `nvidia/nemotron-3.5-super-vl:free`. `menu` failed the server's check after its retry ("Süzme yoğurt is not served at evening_snack"), `review` failed its schema (note keys outside the `PatternKey` enum), `plate` and `label` were never reached (the image endpoints answered 503 or 429).

1. Start the build's local stack and serve the functions with the OpenRouter key and **no** `AI_STUB` (key from the keychain: `security find-generic-password -s "Dilim AI OPENROUTER_API_KEY" -w`, into an env file under `$TMPDIR`, mode 600, deleted at the end; never printed, never in the repository).
2. `plate` and `label`: prove both over HTTP with test pictures only (`mobile/assets/dev/reference.jpg`, pictures in `evals/plates` if any; nothing of a real person). If nemotron still refuses images, set the route's row in the local `ai_models` to `google/gemma-4-31b-it:free`, then `google/gemma-4-26b-a4b-it:free`, then `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`.
3. `menu` and `review`: try the other free ids through the local `ai_models` row, first those with structured output (`z-ai/glm-5.3:free`, `prime-intellect/intellect-4:free`), each at most three attempts per route. **Do not loosen a server check and do not change a prompt so that a weak free model passes**: production runs Claude, which passes them (`evals/RESULTS.md`). Only if you find a defect that would also hit Claude: failing test first, then the fix, and say so in the report.
4. If another free id is the one that works for a route, make it that route's free-tier default in `models.ts` with its test, and list the rows the architect must set in the hosted project's `ai_models` (you do not touch the hosted project).
5. Then the evaluation sets on the working free models, one after another, each appended to `evals/RESULTS.md` by `evals/run.ts`: chat (all 30), safety (all), menus (all), then advice with what is left of the 850 requests. Stop the evaluation part two hours after it began whatever is left, and say which slices ran. A section that measured a rate limit and not the model is removed, as f53 did.

### Files you own
`supabase/functions/_shared/models.ts` and its test (only for step 4), `evals/RESULTS.md` and the result files the runner writes, `evals/README.md` (the free-models section, if a fact in it changed), your notes. Anything else only for a defect of step 3, and reported.

### Checks
If you changed code: `bash scripts/check.sh --db` ends with "all checks passed". Otherwise say that no code changed.

### Report
Finish your notes with a table route by route (free model, result, evidence: status code, `ai_calls` row, what the answer held), the evaluation lines, the requests used, and what was not verified.

### Stopping what you started
Stop only the processes you started (by their PID, or `supabase stop` in this project's root for the build's stack). Never `pkill` a pattern such as "functions serve": the owner's demo runs its own stack (`dilim-ai-demo` containers, ports 5532x) and functions server from `~/apps/dilim-ai-demo` and must stay up. Never touch the hosted project or `~/.dilim-ai/`.
