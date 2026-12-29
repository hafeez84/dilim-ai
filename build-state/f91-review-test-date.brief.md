You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f91-review-test-date.md` from the first minute.

## Your work package: a server test that fails because of today's date

`bash scripts/check.sh --db` fails one step since 29 December 2026: `supabase/tests/functions/review.test.ts`, "a user reviews their own last week, once a week", expects `weight_change_kg: null` and gets -0.6. The fixture's weigh-ins sit around 28 December 2026 (the story day), so the test passes or fails depending on the real date. Find the root cause (read the review function, how it picks "last week", and how the test sets dates; grep other tests for the same pattern). Decide which side is wrong:
- If the test depends on the wall clock, make it use a fixed "now" the way other tests in `supabase/tests/` do (follow their pattern; there may be a clock parameter or helper already).
- If the function is wrong (for example, it counts a weigh-in from the current, unfinished week), fix the function and say so plainly in your notes: that is a product bug, not a test bug.
Check that the step passes with the system date as it is today and would pass on other dates (e.g. run with the fixed clock set to a few dates around a week boundary).

### Files you own
`supabase/tests/functions/review.test.ts`, the review function and its helpers under `supabase/functions/` only if the function is wrong, your notes. Nothing in `mobile/` or `design/`.

### Running things
Start the stack (`supabase start` in the root; Docker runs) and stop it at the end. Stop only processes you started. Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x).

### Checks
`bash scripts/check.sh --db` ends with "all checks passed".

### Report
Notes: the root cause, which side was wrong, the fix, the gate's summary lines. Commit ("f91:", ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git add` only your files, `git pull --rebase --autostash`, push to main over SSH; never force-push. If committing is refused, stop and say so; do not work around it.
