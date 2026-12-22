# menu-planner test: acting as the menu route's model, then as the adviser

22 December 2026. No paid model or API was called. Nothing outside `build-state/agent-tests/` was
written. The scratch scripts are in
`/private/tmp/claude-501/-Users-hafizullahqasemi-apps-dilim-ai/1f4e7e47-8488-46ab-a928-80275fbffb60/scratchpad/menu-test/`
(`input.ts`, `emit.py`, `check.ts`).

Files here:
- `menu-m02-first.json`: the WeekMenu answer for profile m02 (Deniz, 2,050 kcal, 140 g protein, no seafood)
- `menu-m15-first.json`: the WeekMenu answer for profile m15 (woman, 1,600 kcal, heart_kidney, lactose excluded: protein 60 g, allowed 54 to 78 g a day)

## Part A: the route's model

### The input, and what was approximated

The input was built with the evaluation's own code, so it is what `evals/run.ts` would send:
`loadFoods()` (the CSV as the database holds it, with the slug as the id), `loadMenus()` (the
handler's `weekPlan`, `mainsOf` and `promptFor` on the profile's data), `menuSystem(list)` and
`menuMessage(context, prompt)`. Nothing had to be approximated by hand. The differences from
production are the ones the evaluation already has:
- food ids are slugs instead of uuids (`menuFoods` maps both, so the checks are the same);
- the `<user_context>` comes from `evals/user.ts` and not from `context.ts` reading the database.
  I did not check that the two match field for field.

The request for both profiles is Monday 28 December 2026 at 07:00: 35 meals (7 days, 5 slots),
nothing kept, no earlier menu, month 12.
- m02: breakfast 480, lunch 620, snack 180, dinner 650, evening snack 120. A day must total 1,948 to
  2,152 kcal and give at least 126 g of protein.
- m15: 380 / 480 / 140 / 500 / 100. A day must total 1,520 to 1,680 kcal and give 54 to 78 g of
  protein (`protein_max_g` 78 is in the request).

I picked m15 as the harder profile because it is the only one with a protein ceiling, a dairy
exclusion and `restricted: true` at once, and because no model has run it yet. Only m01 to m03
have ever run on a paid model (`evals/menus-*.json`).

### How the answer was made

I read the system block 1, the TASK, the 305 list lines and the user message, and composed each
day by hand. I added up each day's kcal and protein in my head before writing; `emit.py` only
copied each item's numbers from its list line, scaled to the grams, and printed no totals. The
answer was frozen in this folder before any check ran.

A fairness caveat: I had read `menuCheck.ts` before answering. The prompt states the same rules
(including the one that catches people out: a breakfast's main dish counts toward the repetition
limit), so a careful model has the same information. Even so, treat this as a best case for a
strong model with time to think, not as a measured pass rate.

### First answer, checked as `settle` checks it

`WeekMenu.safeParse`, then `normalize`, then `violations` (menuCheck.ts), then the evaluation's
`measure` and `rulesOf` (evals/menus.ts):

| | m02 Deniz | m15 heart_kidney, no lactose |
|---|---|---|
| Schema | ok | ok |
| Violations at the first answer | **0**, step `first` | **0**, step `first` |
| Day kcal against the goal | 2,003 to 2,086 (−2.3% to +1.8%) | 1,546 to 1,595 (−3.4% to −0.3%) |
| Protein per day | 128.6 to 136.0 g (minimum 126) | 62.4 to 73.5 g (allowed 54 to 78) |
| Most meals led by one main dish | 2 (limit 2) | 2 |
| Excluded foods / pork / notes emptied | 0 / 0 / 0 | 0 / 0 / 0 |

Margins. Deniz's protein clears the minimum by only 2.6 to 3.6 g on four of seven days. m15 runs
below its kcal target every day (mean −1.9%), which is my bias and is allowed.

**The retry was not needed.** To see the retry path on this menu, I removed one item: the lor
peyniri (60 g) at Wednesday's breakfast. The checker's message is then:
`2026-12-30: too few kcal: ... total 1931 kcal; they must be between 1948 and 2152 kcal` and
`2026-12-30: too little protein: the day has 121.8 g; it needs at least 126 g`. A retry that adds
the lor back fixes it. Without a retry, `scaleDays` (factor 1.06) also clears both, because the
protein rises with the portions. A day whose kcal fits but whose protein misses cannot be scaled
and fails (handler.ts comment in `settle`).

Size: about 7,400 and 6,600 output tokens, far inside the route's 32,000 `max_tokens`. The free
model's failures were `max_tokens` stops, not broken rules.

## Part B: the adviser, reading the two weeks as someone who cooks

### m02, Deniz (no seafood)

- **Would a family eat it?** Yes, mostly. It has Monday's etli kuru fasulye with pilav and turşu, eaten
  again on Tuesday as a planned leftover; köfte with piyaz; tas kebabı from the family pot; the New
  Year's Eve hindi rolled into a lavaş dürüm on 1 January; a serpme kahvaltı on the holiday.
- **Too much of a few things.** Meat or chicken leads **13 of 14** lunches and dinners, and chicken
  or turkey breast appears five times. There is **no vegetable dish** (zeytinyağlı or etli sebze)
  on six of seven days, only salads. Süzme yoğurt is the snack on **7 of 7** afternoons, and
  kefir or milk every evening. The 126 g protein floor at 2,050 kcal pushes the menu there: a
  zeytinyağlı pırasa lunch gives about 4 g of protein, a chicken lunch about 40 g.
- **Shopping:** one large shop works (about 650 g chicken breast, 300 g turkey, kıyma, kuşbaşı,
  dried beans and lentils, about 1.2 kg süzme yoğurt, plus yoğurt, kefir, lor, eggs, ıspanak,
  mandalina, nar). The Sunday chicken has to be frozen or bought mid-week.
- **Effort:** one real dish a day at most, except Wednesday (köfte and piyaz). Workday lunches can be
  carried or bought (leftover fasulye, tavuklu salata, et sote at a lokanta). A süzme yoğurt snack at
  work needs a fridge.
- **Odd together:** nothing (no fish with yoghurt; one starch per meal).
- **Portions:** ordinary, except 300 g of fasulye on Monday (a big bowl) and 170 g of süzme yoğurt.
- **Salt:** 3,687 to 4,721 mg of sodium a day, from the list's own recipes. That is above the app's
  own 2,300 mg line in `healthScore` (rules.md) every day.

### m15, heart_kidney, no lactose

- **Would she eat it?** Yes. It is gentle home food: pırasa, kereviz, kıymalı ıspanak and karnabahar,
  lahana sarması, small meat portions, fruit and a few nuts.
- **Vegetable dishes** on four of seven days. Main dishes vary.
- **Calcium:** there is no source all week. The list has no lactose-free milk or yoghurt, so a
  lactose exclusion removes every dairy food.
- **Salt:** 2,425 to 3,174 mg of sodium a day, above 2,300 every day, for a user with a heart or
  kidney condition. The menu lines carry no sodium, so the model cannot see it. My notes say "less
  salt", which the numbers do not support.
- **Potassium:** kuru kayısı, muz, portakal, patates and avokado are in the week. Kidney diets
  often limit potassium. This is general knowledge that I did not check against a source in this
  run. Either way it is the doctor's list, and "heart_kidney" puts two different diets in one flag.
- **One odd plate:** lahana sarması without its yoghurt looks bare to a Turkish cook. That is
  unavoidable here.

What only a person can judge, and is not automated: whether a family would eat the week, whether
it fits one shop, whether anything is odd together, whether the portions are ones people serve.
What I could measure is below.

### The three changes that would most improve real menus

**1. Let the menu see salt, and act on the conditions it ignores** (prompt plus one column in the menu line).
- *Serves:* the person's rules come first. *Trades away:* about 1,500 more cached tokens, and some
  salty protein (pastırma, sucuk, white cheese) for those users.
- *Evidence:* `menuLines` sends `id|name|portion|kcal|protein|slots|contains|months`, with no sodium.
  The TASK has a line only for heart_kidney protein; `hypertension` and `diabetes` reach the model
  only through `profile.conditions`. The set has no hypertension profile, and m19 (diabetes) runs
  with no diabetes instruction.
- *Change:*
  - add `sodium_mg` to `menuLines`;
  - add one TASK line: "When profile.conditions has hypertension or heart_kidney, keep each day's
    sodium under <limit>: no turşu, pastırma, sucuk, and olives and white cheese in small portions.
    With diabetes, spread the carbohydrate evenly over the main meals and pair every starch with
    protein."
  - The limit is the registered dietitian's number. 2,300 mg is only the app's health-score line.
- *Test:* in `evals/menus.ts`, `measure` adds sodium per day and carbohydrate per main meal. Add a
  profile m31 with hypertension. Pass: no stored day over the limit for m14, m15, m25, m29 and
  m31, and no main meal over a set share of the day's carbohydrate for m19.
- *Caveat:* even with good choices the floor is high (mercimek çorbası is 496 mg a bowl), so the
  recipes' salt is part of the dietitian's review of `dishes/`.

**2. Ask for a vegetable dish every day, and measure it** (one prompt line plus a metric, no refusal yet).
- *Serves:* a menu people follow, and variety. *Trades away:* protein headroom; Deniz's margin is
  only 2.6 g.
- *Change:* one TASK line: "Every day has one vegetable dish at lunch or dinner (zeytinyağlı or
  etli sebze, not a salad), and no snack food more than three times a week."
- *Test:* `measure` adds `veg_days` (lunch and dinner items of category `vegetable` whose slug is
  not a salad) and `snack_max_repeat`. For m01 and m02, expect `veg_days` ≥ 6 and
  `snack_max_repeat` ≤ 3 while the protein rule still passes.
- If a strong model cannot do both, that is the evidence for the dietitian to consider a protein
  floor on the week's average (for example the week at 90%, a day at 80%). That is a rules change,
  not mine to make.
- A `dish` flag in the CSV would be cleaner than "not a salad".

**3. Leave breakfast out of the repetition limit** (one line in `menuCheck.violations`, the same in the prompt and `measure`).
- *Serves:* the Turkish day as it is. A workday breakfast is haşlanmış yumurta, peynir, zeytin,
  domates and ekmek, the same every day, and nobody minds. *Trades away:* enforced variety at
  breakfast, which nobody asked for.
- *Evidence:* today a valid week needs six different breakfast mains (menemen, sahanda, omlet,
  serpme kahvaltı, ıspanaklı yumurta...). Most of them are cooked, so the rule adds cooking on
  workday mornings. The same "item with the most protein" rule also makes mercimek çorbası the
  "main dish" of a pırasa lunch (m15, Monday).
- *Change:* in the repetition loop,
  `if (!isMain(meal.slot) || meal.slot === "breakfast") continue;`. Sahur is a separate decision,
  left as it is.
- *Test:* in `evals/menus.test.ts`, a week of seven identical haşlanmış yumurta breakfasts passes,
  and three dinners of ızgara köfte still fail.

Changes that did not make the three:
- The list has no lactose-free milk or yoghurt. Adding them would give a lactose-excluded user a
  calcium source.
- The prompt says nothing about planned leftovers, family pots or carriable weekday lunches. I did
  these on my own; a model following the prompt literally need not. A metric could count dinner
  main dishes that reappear at the next day's lunch.

## Self-check: `.claude/agents/menu-planner.md`

- **Wrong:** "decisions D78 to D80 (Ramadan) and D88". D88 is the groups feed's three-dot menu
  (leave or delete a group), not food menus.
- **Wrong:** "the list's contains column: gluten, lactose, nuts, egg, seafood and the rest". The
  column has exactly five values: meat_poultry, seafood, gluten, lactose, nuts. There is no egg, so
  an egg allergy cannot be expressed.
- **Wrong:** "each meal inside its calories". The checker holds the day within ±5%; meals are free.
- **Wrong:** "No main dish twice in a week unless planned leftovers". The checker allows any dish
  twice.
- **Missing:** salt. The file has only "less salt for high blood pressure", with no number, no
  pointer to the 2,300 mg line in `healthScore` (rules.md), and no note that the menu line carries
  no sodium.
- **Missing:** the checker's own definitions. "Main dish" means the item with the most protein, and
  breakfast counts toward repetition.
- **Missing:** pointers to where the scoring and input live: `evals/menus.ts` (`measure`,
  `rulesOf`), `evals/run.ts` `loadFoods`, and handler `weekPlan` and `settle`.
- **Missing:** that only m01 to m03 have run on a paid model.
- **Missing:** what to do when a principle conflicts with a rule. "A vegetable dish every day"
  against the 90% daily protein floor at 140 g is the first conflict this test hit.
- **Too vague:** "By a person who cooks". A fixed six-question rubric would make two readings
  comparable: eat it, one shop, effort per day, carriable lunches, odd pairs, portions served. This
  file used those six.
