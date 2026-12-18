You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. This is a small, exact change to one file; do only what is written here, touch no other file, do not commit, do not reset the database.

## The change

File: `supabase/functions/_shared/prompts/review.ts`. It holds the text the weekly-review model reads, including a list that explains each key of the statistics sheet (lines that start with `- dinner_over_budget, lunch_over_budget:`, `- breakfast_skipped:`, `- late_evening_snacks:` and so on).

The statistics sheet has two new keys for users in Ramadan mode (decision D80; they are computed in `supabase/functions/_shared/stats.ts`), and the model has no description for them yet.

1. Change the line
   `- breakfast_skipped: logged days without breakfast.`
   to
   `- breakfast_skipped: logged days without breakfast; a fasting day (a day with a sahur or an iftar) is never counted.`

2. Directly after that line, add these two lines, in the same style and indentation as their neighbours:
   `- sahur_skipped: fasting days (a day with a sahur or an iftar, Ramadan mode) without a sahur.`
   `- iftar_over_budget: iftars eaten above the budget the app gave them.`

3. Change the line that starts with `- late_evening_snacks:` by adding, before its final full stop, the words `; a fasting day is never counted` (the snack after iftar belongs to that day's plan). Keep the rest of the line exactly as it is.

Change nothing else in the file: no other wording, no reformatting, no reordering. The text is sent to the model as one cached block, so every other character must stay the same.

## Checks (run them and paste the real last lines)

From `supabase/functions/`:
- `deno check .`
- `deno fmt --check _shared/prompts/review.ts` (if it fails, the line is too long for the file's style: look at how the neighbouring lines are wrapped inside the template string and match them; do not run a plain `deno fmt` from the project root)
- `deno test -A --quiet _shared/`

From the project root:
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/review.test.ts`
- `git diff --stat` (it must list only `supabase/functions/_shared/prompts/review.ts` and your report file among your changes)

## Report

Write `build-state/f2-review-keys.md` with: the lines before and after, the output of each check, and anything unexpected. Keep it short.
