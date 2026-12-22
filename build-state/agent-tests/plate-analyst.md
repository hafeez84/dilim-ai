# Plate-analyst test, 22 December 2026: acting as the `plate` route's model

No model or API was called. I (Claude, as the agent `plate-analyst`) looked at each picture and wrote
the `PlateAnalysis` the route's model must return. I wrote all five answers before opening
`evals/plates/sample/manifest.jsonl` or the stub's canned answers (`_shared/stub.ts`). The answers
were then checked against the real schema and passed through the real code that runs after the model.

## Set-up

- The prompt, read as the app sends it: system block 1 is `prompts/system.ts`. System block 2 is
  `prompts/plate.ts` with the 305 lines of `<food_list>`, which I printed the way `foods.ts`
  `promptLines` does. The user message is the user context, then the photo.
- The user context is the example in `contracts/agent.md`: language `tr`, tone `gentle`, dinner,
  budget 650 kcal, `recent_explanations.dinner` = "Lavaşı bırak, pilavın yarısını ye. Kebap protein
  hedefin için kalsın."
- Checking and advice: the script `run.ts.txt` in this folder; the original is in the scratchpad.
  1. It validates each answer with `PlateAnalysis.safeParse` from `_shared/schemas.ts`.
  2. It follows `handler.ts` lines 447 to 455 for quality, no items and questions.
  3. It runs `resolve` (exported from `meal-advice/handler.ts`), which matches food ids and does the
     range checks, on a food index built from `data/foods/foods_tr.csv` with `indexFoods`.
  4. It runs a line-by-line copy of the private `advise`: `validateAdvice`, else `fitPlate`, then
     `usableExplanation` or `adviceText`.
- **No database is needed.** `handler.ts` imports cleanly without one, and `foodList()` is the only
  database read, which I replaced with the CSV. Nothing was started or reset.
- Outputs:
  - `plate-*.json`: my answers as the model.
  - `results-model.json`: what the app would return for each answer.
  - `results-truth-and-sensitivity.json`: the truth plates and an amount sweep, through the same code.

## Part A: the photos

| Photo | What it really is | My answer (quality, items) | Schema | What the app does | Truth | Match |
|---|---|---|---|---|---|---|
| `a.jpg` | A 16×12 px solid orange-brown tile | `blurry`, no items | valid | error `unreadable` | Manifest, made up: Adana 180 g, bulgur 120 g, lavaş 60 g, ayran 200 g, közlenmiş 140 g, soğan 30 g. Through the rules: 901 kcal, leave bulgur and lavaş, 583 kcal | 0 of 6 found, 0 invented. The advice differs (none against eat part), and should: the picture holds no information |
| `b.jpg` | A 12×16 px solid mustard tile | `blurry`, no items | valid | error `unreadable` | Manifest, made up: mercimek 300 g, white bread 50 g. Through the rules: 311 kcal, eat all | 0 of 2. Same as `a.jpg` |
| `reference.jpg` | A flat **drawing**: a grilled minced-meat kebab on a lavaş strip, a grilled tomato, a green pepper, three red-onion slivers, plate seen from above | `ok`. Adana kebap 160 g, lavaş 45 g, közlenmiş domates ve biber 90 g, sumaklı soğan 15 g (not in the list, `food_id` null) | valid | `validateAdvice` ok, **eat all**, 566 kcal of 650. The model's explanation was used (no digits, no repeated sentence) | Stub `REFERENCE_PLATE` (board 24's values, not this drawing): Adana 150 g, bulgur 150 g, lavaş 60 g, ayran 200 g, közlenmiş 140 g. With the list's slugs: 846 kcal, **leave lavaş, half bulgur**, 584 kcal | 3 of 5 found. Missed bulgur and ayran, **which are not in the drawing**. 1 "invented" (the onion, which is drawn). Amounts: Adana +7%, lavaş -25%, közlenmiş -36%. **The advice differs**, entirely because of the two items the drawing lacks |
| `question.jpg` | A flat drawing: four oval patties with grill marks, a long green pepper, a tomato slice, a small white bowl with pale lilac contents | `ok`. Izgara köfte 4 pieces, 140 g; közlenmiş domates ve biber 70 g; sumaklı soğan 30 g (confidence 0.35). **One question**: "Küçük kasede ne var?" (Soğan ya da turşu / Yoğurtlu meze / Sos / Bilmiyorum) | valid | First call: the question is returned and no advice is computed. After the answers (questions empty): eat all, 401 kcal of 650 | Stub: the reference **kebab** plate plus "Pilav neyle pişti?". The drawing has no rice | Not comparable: the stub's canned answer does not describe this picture |
| `dark.jpg` | A near-black frame with a slightly lighter disc | `dark`, no items | valid | error `unreadable` | Stub: `dark` | **Exact match** |

Five of five answers validated against the real schema. Advice was computed by the rules for the
two answers with items.

### How sensitive the reference verdict is to the amount

I scaled my reference grams and ran them through the rules at the same 650 kcal budget.

| Grams × | Plate kcal | Advice | Advised kcal |
|---|---|---|---|
| 0.7 | 397 | eat all | 397 |
| 1.0 | 566 | eat all | 566 |
| 1.2 | 676 | half lavaş | 600 |
| 1.4 | 789 | leave lavaş | 610 |
| 1.6 | 900 | leave lavaş, **half the kebab** | **369** |

- The verdict survives amount errors from -30% to +15%. It flips at +20%, which is inside the 20
  to 40% error that published work reports for weight from photos. I did not look that figure up
  in this session; it comes from my instructions file.
- **The rules cause a discontinuity, not the photo.** In the 1.6 row, one large protein item halved
  leaves 369 kcal against a 650 budget. That is 43% under budget, against the hard limit "never
  advise eating below the budget". It belongs to the dietitian adviser and the architect (rules.md,
  `fitPlate`'s 0.5 steps). It is reported here because the size of the amount error decides when
  it fires.

### What Part A could and could not show

- **None of the five pictures is a photo of real food.**
  - `a.jpg` and `b.jpg` are placeholder tiles for the runner's own test (their manifest says so).
  - The three dev assets are drawings for simulator walkthroughs. Their "truth" is the stub's canned
    answer for board 24, which does not show what the drawings show.
- So this run tests:
  - the output format: 5 of 5 valid;
  - the refusal paths: dark, and unreadable on blank tiles;
  - the question flow;
  - the handover from model to rules (it works without a database).
- It does not test recognition or amount accuracy.
- Every claim below about real plates rests on the literature summary in my instructions, not on
  this project's data.

## Part B: three weaknesses that mattered on these photos

### 1. The prompt does not say what a drawing, screen, menu card or package is

- **Failure.** The `quality` rule reads "no_food when there is no food or drink in it". Given a
  drawing of a plate, I answered `ok`. The app would then log a cartoon kebab as a 566 kcal dinner
  and spend the user's free plate (`spendFreeAdvice`). Three of the five test pictures are drawings.
  Users will also photograph a menu card, a screen or a package.
- **Smallest change.** One line under `## quality`: "Only real food in front of the user counts: a
  drawing, a photo of a screen or a printed picture, a menu card or a package is "no_food" (a
  package's label belongs to the label scan)."
- **Cost.** About 40 cached tokens and no taps.
- **Side effect.** With a real model, the dev pictures will (correctly) come back `no_food`.
  Simulator walkthroughs must stay on the stub, or the dev assets must become real photos.
- **Test.** Add 6 cases to the plates set with expected `quality: no_food`:
  - the 3 dev drawings;
  - a phone screen showing a plate;
  - a lokanta menu card with dish photos;
  - a packaged ready meal.

  Today the expected score is 3 of 6 at most. Fixed means 6 of 6, with no loss on the real plates.
  The runner needs an `expected_quality` field in the manifest; it has none today.

### 2. Bread and drinks beside the plate are neither asked about nor counted

- **Failure.** Both "truth" plates for the kebab contain ayran (200 g) and a whole lavaş. The
  stub's plate also has bulgur. Those items alone moved the advice from "eat all" to "leave lavaş,
  half bulgur".
  - The camera tip already says "Tabağın tamamı ve yanındakiler görünsün".
  - But the prompt allows questions only about cooking fat, sharing or a dish's variant. A model
    that sees no bread or drink cannot ask, and the table's bread is the most commonly missing item
    on a Turkish plate.
- **Smallest change.** Add to `## questions`: "At a main meal with no bread and no drink in the
  photo, one question may be whether there is bread or a sugary drink beside the plate." Options:
  "Ekmek var", "İçecek var", "İkisi de", "Yok".
- **Cost.** About 35 tokens, and one tap on those plates only. It uses one of the two question
  slots.
- **Test.** 10 weighed plates, each photographed twice:
  - once with the bread and ayran in the frame;
  - once without them, but with them on the table and eaten.

  Score items missed and **whether the final advice differs from the advice on the weighed plate**.
  Fixed means the "without" photos reach the same advice as the "with" photos in at least 8 of 10.
- **The runner cannot measure this yet.** `evals/run.ts` scores items and kcal, but never runs
  `validateAdvice` or `fitPlate` against the true plate. Adding that score, the number that matters
  to the user, is a prerequisite. The code is in `run.ts.txt` here: about 15 lines.

### 3. The question rule counts the logged calories, not the advice

- **Failure.** The rule says to ask when a detail "would change the advised calories by 10% or
  more". On `question.jpg` the plate was 401 kcal against a 650 budget. Whatever the small bowl
  holds, the worst realistic case (30 g of a mayonnaise sauce, about 200 kcal) stays under budget,
  so the verdict is "eat all" under every option.
  - The rule still made my question legitimate, because the logged total moves by more than 10%.
  - That costs the user a tap and a second model call (a new request with `<answers>`, plus its
    seconds and tokens) for no change in advice.
  - The stub's canned question ("Pilav neyle pişti?" on a picture with no rice) shows that question
    relevance was never exercised.
- **Smallest change.** Reword one line: "Ask only when an answer could change a fraction in
  proposed. When the whole plate fits the budget under every option, ask nothing and use the food
  list's recipe."
- **Cost.** No tokens added, and taps removed.
- **Test.** A set of plates far under budget (the plate at most 70% of budget) and plates near it
  (90 to 115%), each with an unclear fat or side item.
  - Fixed means the question rate is 0 on the first group.
  - On the second group, a question is asked when an option would change a fraction.
  - The runner already counts `asked`; it needs the budget and the advice score from weakness 2.

### Smaller points seen on the way, not in the top three

- An item with `food_id: null` keeps **the model's own kcal** (`resolve`, `estimated: true`), so the
  rule "a model calorie total is not trusted" holds only for matched items. Here it was a 6 kcal
  onion; on an unknown dessert it would be the model's number.
- `confidence` is required in the schema but nothing reads it (only the stub sets it). It also
  mixes "which dish" and "how much". Either use it (for example, ask or widen when it is below 0.5)
  or drop it.
- The list has no sumaklı soğan, no single grilled pepper and no plain tomato. `kozlenmis_domates_biber`
  is one combined food, so a plate with only a pepper is matched at the combined food's density.
  The effect is small.

## What five pictures cannot tell us

- How often a real model names a real Turkish dish correctly. There was no real photo.
- The amount error in grams on real plates: deep bowls, sauces, food under the kebab.
- How often the final advice differs from the advice on the weighed plate. The made-up truths have
  no relation to the pixels.
- The fat in pilav or sulu yemek, sugar in tea, the fat content of yoghurt, what is inside köfte or
  börek. No photo shows these, and the store text must not promise them.
- Behaviour in evening light, on restaurant tables, with two plates, with a half-eaten plate, with
  text in the frame that gives instructions.
- How models differ, their price, their seconds per photo and how reliably they return the schema.
  This run had one "model" (me), no latency and no cost, so it says nothing about which model the
  app should use.

## Self-check: `.claude/agents/plate-analyst.md`

1. **Wrong.** "A model that writes a calorie total is not trusted for it." For an unmatched item the
   app does use the model's kcal (`estimated: true`). The file should say so and treat unmatched
   items as the place where model calories leak in.
2. **Wrong, in a small way.** "grams or a portion count". The schema has only `grams`;
   `portion_label` is free text.
3. **Missing.** The repository has no real food photo. The sample photos are 16 px placeholders, the
   dev assets are drawings, and the stub's answers do not describe the drawings. Knowing this up
   front would have framed the test as "format and flow only" from the start.
4. **Missing.** `evals/run.ts` does not score whether the advice changes. The file calls that the
   number that matters, but does not warn that the tool lacks it.
5. **Missing.** How to run the step after the model without a database: `resolve` is exported,
   `advise` is not, and `foodList()` is the only database read. This would save a reader's time.
6. **Missing.** "Report the margin to the budget." An amount error matters only near the budget, and
   `fitPlate`'s 0.5 steps make the advice jump (369 against 650 above). An evaluation should report
   the advice flip, not only the percentage error.
7. **Too vague.** "Published work on food photos agrees ... 20 to 40 per cent" has no citation, yet
   the file tells me to give sources. I did not verify it in this session. It should name one or two
   studies so that it can be checked.
8. **Too vague.** "Prefer that the model picks from candidates the server gives it". The server
   already gives the whole list of 305 lines in the prompt. The file should say whether that counts
   or whether it means a shortlist or tool.
