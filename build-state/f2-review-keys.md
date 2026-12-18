# f2-review-keys

## Change

File: `supabase/functions/_shared/prompts/review.ts` (only this file changed by this task).

### Before
```text
- dinner_over_budget, lunch_over_budget: dinners or lunches eaten above the budget the app gave them.
- breakfast_skipped: logged days without breakfast.
- weekend_logging_drop: Saturdays and Sundays with fewer meals logged than on an average weekday.
- late_evening_snacks: days with a snack eaten between 22:00 and 04:00.
- low_protein_days, low_water_days: days well under the protein target or under the water goal.
```

### After
```text
- dinner_over_budget, lunch_over_budget: dinners or lunches eaten above the budget the app gave them.
- breakfast_skipped: logged days without breakfast; a fasting day (a day with a sahur or an iftar) is never counted.
- sahur_skipped: fasting days (a day with a sahur or an iftar, Ramadan mode) without a sahur.
- iftar_over_budget: iftars eaten above the budget the app gave them.
- weekend_logging_drop: Saturdays and Sundays with fewer meals logged than on an average weekday.
- late_evening_snacks: days with a snack eaten between 22:00 and 04:00; a fasting day is never counted.
- low_protein_days, low_water_days: days well under the protein target or under the water goal.
```

No other wording, formatting, or ordering changed.

## Checks (real last lines)

### `deno check .` (from `supabase/functions/`)
```
Check weigh-in/handler.ts
Check weigh-in/index.ts
```
(exit 0)

### `deno fmt --check _shared/prompts/review.ts` (from `supabase/functions/`)
```
Checked 1 file
```
(exit 0)

### `deno test -A --quiet _shared/` (from `supabase/functions/`)
```
a model explanation that repeats one sentence of a recent one is not used (FR-174) ... ok (316µs)
trial-ending reminder (FR-083): the date and the amount in each language ... ok (511µs)

ok | 143 passed (18 steps) | 0 failed (11s)
```
(exit 0)

### `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/review.test.ts` (from project root)
```
  quickstart US5, step 3: the week's review with the figures of the rules, once a week ... ok (638ms)
  cron checks the user's consent before any model call ... ok (9ms)
review ... ok (2s)

ok | 1 passed (12 steps) | 0 failed (2s)
```
(exit 0)

### `git diff --stat` (from project root)
```
... (54 files changed total in working tree)
 supabase/functions/_shared/prompts/review.ts |   6 +-
```
Only `supabase/functions/_shared/prompts/review.ts` was changed by this task. The other modified/untracked files shown in the full `git diff --stat` were already present in the working tree before this task (unrelated in-progress work by other builders); I did not touch them. This report file (`build-state/f2-review-keys.md`) is also new.

## Unexpected
- None. The fmt check passed without needing line wrapping.
