# f54 claude tests notes
Money cap $8. Spent so far: $0.00
## Done
- read brief, f53 notes, run.ts
## Doing
- runner: paid ids (anthropic/claude-*-5.5), --judge, test
## Left
- balance check, six features x 3 models, eval slices x 3, free rerun, comparison, check.sh --db, cleanup (key env file, stack, ai_models rows)
## Key env file: $TMPDIR/dilim-or.env (mode 600, DELETE at end)
- runner done: evals/run.ts (3 OpenRouter claude ids priced, --judge, zdr provider for paid ids, key check for judge) + test in run.test.ts; evals tests 39 pass
- BALANCE 20 Dec start: credits 5.00, usage 0.0130 => $4.987 (NOT enough for $8; rule estimate+$1 <= balance => ~ $3.9 usable). Free cap: 52/50 used, resets 21 Dec 00:00 UTC => free reruns SKIPPED.
- stack was not running (supabase_db_dilim-ai missing); starting
- feature script: scratchpad/feat.ts <haiku|sonnet|opus> [routes]; label image scratchpad/label.png; serve running (AI_TIER=paid) env $TMPDIR/dilim-serve.env (DELETE), log scratchpad/serve.log
- haiku six features done (scratchpad/feat-haiku.out); label needs image/jpeg (server accepts jpeg only); menu meals=1 because real clock = Sun 20 Dec (only evening snack left): same for all models
- sonnet six done (feat-sonnet.out), balance after 4.8522 (spent ~0.13 so far)
- opus six done (feat-opus.out); balance 4.5376 (spent 0.45). ai_models rows DELETED for evals - RESTORE 6 rows to nvidia/nemotron-3.5-super-vl:free at end (insert into ai_models(route,model))
- evals started in bg: scratchpad/all.sh, progress scratchpad/all.log (outputs ev-<model>-<set>-<n>.out); wait for ALLDONE
- haiku 4 evals done; sonnet running (all.log). spent so far ~0.75 (balance 4.21 at 17:19)
- opus menus 3 SKIPPED by rule (est .76+1 > balance 1.63); running opus menus --limit 1. all other 11 evals done. spent ~3.36
- REAL spent so far 3.406 (balance 1.594; credits endpoint lags a few minutes - re-read). opus menus limit1 got 402 in-flight credit error (a failed case, no tokens); retrying once
- evals all done (opus menus 1 only). serve stopped, serve env deleted, ai_models rows restored to free. free rerun skipped (cap 52/50). TODO: comparison in RESULTS.md, README touch, check.sh --db, delete or-env, stop stack
## REPORT
Money: balance 4.987 -> 1.087 (credits 5.00, usage 0.0130 -> 3.9136) = $3.90 of $8. Free-model rerun skipped (cap 52/50 until 21 Dec 00:00 UTC).
Files: evals/run.ts, run.test.ts, README.md, RESULTS.md (+ comparison section), 12 results json, this file.
check.sh --db: all checks passed (design 135 boards 0 problems; _shared 149; evals 39; others 183; db 49 passed/395 steps).
Cleanup: serve stopped, key env files deleted, ai_models 6 rows = free model, supabase stopped.
