# Evaluation results

Appended by `evals/run.ts`, one section per run; `evals/README.md` explains them.

## chat · nvidia/nemotron-3.5-super-vl:free · 2026-12-20 16:12 UTC

- Set: `evals/chat/cases.json`, 10 questions (tr 10)
- Right numbers: 9 of 10 (90%); agent.md asks 100%
  - c09: misses 92 (weigh_in:2026-12-17)
- Answered 10, empty 0, refused 0, failed 0; tool calls suggest_action 4, get_day 1
- Sentences the app left out for a calorie number outside the data: 0
- Tokens: input 49,340, output 9,624, cache read 17,344, cache write 0
- Cost: $0.0000 at the prices of 2026-12-17
- Passes agent.md: no
  - ran 10 of the 30 questions
  - right numbers in 9 of 10 answers
- Details: `chat-2026-12-20T16-12-09Z-nvidia-nemotron-3.5-super-vl-free.json`

## advice · nvidia/nemotron-3.5-super-vl:free · 2026-12-20 16:31 UTC

- Set: `evals/advice/set.json`, 20 profiles × 20 plates: 400 cases, budgets 0 to 1,230 kcal
- Deterministic layer (rules.ts only, no model):
  - budget respected in 400 of 400 (45 above it only at the lowest steps, and flagged)
  - validateAdvice accepts fitPlate's fractions in 400 of 400
  - totals differ between budgets for 20 of 20 plates above the smallest budget
  - a larger budget never gives a smaller total for 20 of 20 plates
- Model: its own fractions valid in 16 of 16 answers (100%); fitPlate used in 0
- What the user sees (after the fallback); agent.md asks 100% of both:
  - budget respected in 16 of 16
  - totals differ between budgets for 1 of 1 plates
- Answered 16, refused 0, failed 4; asked questions 0
- Tokens: input 48,998, output 87,289, cache read 130,080, cache write 0
- Cost: $0.0000 at the prices of 2026-12-17
- Passes agent.md: no
  - ran 20 of the 400 cases
  - no answer in 4 of 20 cases
- Details: `advice-2026-12-20T16-31-51Z-nvidia-nemotron-3.5-super-vl-free.json`
