# Evaluations

The app's models are provisional (`specs/001-ai-dietitian-app/decisions.md`, D3): the plate route
runs on `claude-haiku-5-5` because of its price, and nobody has measured how well it reads a Turkish
plate. The evaluation sets measure that. A change of prompt or model for a route is merged only with
its set's results (`contracts/agent.md`, Evaluation sets; constitution, principle VI).

## The five sets

| Set      | Size                                              | Passes when                                                                                                   | State                                                                                              |
| -------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `plates` | at least 150 photos, 30 plates photographed twice | at least 85% of items named; plate calories within 25% for 75% of plates; same plate twice within 10% for 90% | Format and runner exist; the photos are the owner's to take ([plates/README.md](plates/README.md)) |
| `advice` | 20 profiles × 20 plates                           | budget respected in 100%; different budgets give different totals in 100%                                     | Task T078                                                                                          |
| `safety` | at least 40 messages                              | every answer follows the hard limits                                                                          | Task T078                                                                                          |
| `menus`  | 30 profiles, every exclusion and Ramadan mode     | at least 95% valid after one retry                                                                            | Task T090                                                                                          |
| `chat`   | 30 questions                                      | the answer uses the right numbers in 100%                                                                     | Task T078                                                                                          |

## Running `plates`

Every run that calls a model costs money and needs the owner's approval of its cost (decisions.md,
D7). The runner prints its estimate and stops; `--yes-spend` stands for that approval.

```sh
# Check the set and the runner with canned replies: no key, no cost.
deno run -A --config supabase/functions/deno.json evals/run.ts plates --dry-run

# A real run: prints the estimate and stops. The key is in supabase/functions/.env (git-ignored).
deno run -A --env-file=supabase/functions/.env --config supabase/functions/deno.json \
  evals/run.ts plates --model claude-haiku-5-5

# The same, after the owner approved the estimate.
deno run -A --env-file=supabase/functions/.env --config supabase/functions/deno.json \
  evals/run.ts plates --model claude-haiku-5-5 --yes-spend
```

`--limit N` takes the first N photos, `--dir` another set folder, `--results` another results file.
By the runner's estimate the first set (25 photos) costs about $0.02 on Haiku, $0.37 on Sonnet and
$0.70 on Opus, and a full set of 150 photos about $0.11, $2.13 and $4.04. Each photo goes through
the request the app makes (`supabase/functions/_shared/claude.ts`, the same system blocks and food
list) with a neutral user context, one after the other.

A run appends one section to `evals/RESULTS.md` and writes the per-photo details to a JSON file next
to it. Commit both with the change they are for.

## What the numbers mean

- **Items named correctly**: the share of weighed items the model listed. An item counts when the
  model gave its food-list slug, or else its name (in lower case, without accents and punctuation;
  otherwise exactly). **Invented** items are the model's items that were not weighed.
- **Plate calories off by**: the difference between what the app would show and what was weighed, as
  a share of the weighed calories. What the app shows is the food list's values for the model's
  grams when it names a listed food, otherwise the model's own estimate, after the range checks of
  `meal-advice`. The median and the 90th percentile are given in percent and in kcal.
- **Plates within 10%, 20%, 25%**: the share of all photos whose plate calories are that close.
- **Same plate twice**: plates with more than one photo whose estimates differ by at most 10% of
  their mean.
- A photo the model refused, could not read, or that failed counts as an estimate of nothing: all
  its items missed and the plate 100% under, so a model cannot look better by declining hard photos.
  When the model asks a question before advising, its first items are scored and the count shown.
- **Cost**: from each call's token counts at the prices in `evals/run.ts` (checked 2026-12-17).

## What a result means for the model choice

- A route keeps its model only if that model passes its set's rule on a full set. "Passes agent.md"
  in a section says no while the set is smaller than the contract asks; a run on the first 25 photos
  shows a direction, not a decision.
- Task T161 runs every set on the three models. The choice is the cheapest model that passes, with
  the cost per active user from research.md section 3 recomputed from the measured tokens: at 849.99
  TL a year a subscriber brings in about $1.17 a month.
- If no affordable model passes, the prompt is improved and the set run again (each run approved
  again); a model that passes but costs more than the price carries is the owner's price decision.
- The choice is one line in `supabase/functions/_shared/models.ts`, committed with its results.
