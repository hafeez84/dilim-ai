# Fast start and a weight-tied deficit: proposal for the registered dietitian

Written 23 December 2026 by the dietetics adviser (`.claude/agents/dietitian.md`) for decision
D135's open points (b) and (c). Not medical advice. **Nothing here is built and no value here
is in force until the registered dietitian signs it.** No code or rule was changed.

## 0. The four cases under today's rules

Run read-only on 23 December 2026 against `supabase/functions/_shared/rules.ts`
(`energyNeed`, `maxDeficit`, `paceOptions`). Mifflin-St Jeor times the activity factor, rounded
to 50. Largest deficit today = `min(1000, need − minimum intake)`. Fat a week = deficit × 7 / 7,700.

| Person | BMI | Activity | Need | Largest deficit | Fast plan kcal | Fat a week |
|---|---|---|---|---|---|---|
| A woman of 84 kg and 167 cm, 35 y | 30.1 | light (1.375) | 2,150 | 950 | 1,200 | 0.86 kg |
| same | | moderate (1.55) | 2,400 | 1,000 | 1,400 | 0.91 kg |
| A man of 120 kg and 180 cm, 40 y | 37.0 | light | 2,950 | 1,000 | 1,950 | 0.91 kg |
| same | | moderate | 3,300 | 1,000 | 2,300 | 0.91 kg |
| A woman of 62 kg and 160 cm, 30 y | 24.2 | light | 1,800 | 600 | 1,200 (only "balanced" 600 and slow) | 0.55 kg |
| same | | moderate | 2,050 | 850 | 1,200 | 0.77 kg |
| same | | active (1.725) | 2,250 | 1,000 | 1,250 | 0.91 kg |
| The boards' sample man, 92 kg, 178 cm, 34 y | 29.0 | light | 2,550 | 1,000 | 1,550 | 0.91 kg |

Arithmetic for the first row: 10 × 84 + 6.25 × 167 − 5 × 35 − 161 = 840 + 1,043.75 − 175 − 161
= 1,547.75; × 1.375 = 2,128 → 2,150. 2,150 − 1,200 = 950. 950 × 7 / 7,700 = 0.86 kg.
For the 120 kg man: 1,200 + 1,125 − 200 + 5 = 2,130; × 1.375 = 2,929 → 2,950.

Note: on the boards the sample man is 30 years old (born 14 March 1996), need 2,600. At 34 his
need is 2,550; the largest deficit is 1,000 either way.

**What the scale likely shows in weeks 1 and 2** (fat plus 1 to 3 kg of glycogen and water,
more in a heavier person, once): the 84 kg woman about 1.3 to 2 kg a week; the 120 kg man about
1.7 to 2.4; the 62 kg woman about 1 to 1.3; the 92 kg man about 1.4 to 2.2. From week 3 the
scale follows the fat column. These are estimates from the arithmetic, not measured.

**One finding today's rule hides:** the 62 kg active woman (BMI 24.2) is offered 1,000 kcal a
day off, 0.91 kg a week, which is 1.5% of her body weight a week, at a healthy weight. A fixed
1,000 kcal cap is too loose for light people and too tight for heavy ones. Proposal (c) below
fixes both ends.

## 1. Proposal (b): a fast plan that starts at the largest deficit and steps down by itself

**Does it add anything? Almost nothing.**

- The fast plan already starts at the largest allowed deficit.
- At each weekly weigh-in `weighInOptions` keeps `min(plan deficit, largest deficit at the new
  weight)`. So whenever `need − minimum` falls under the plan's deficit, the plan already steps
  down by itself. The 84 kg woman on light activity: 950 at the start, 800 after 12 weeks.
- A step down after N weeks, without a higher start, only makes the fast plan slower later.
  It does not give the "fast start" the owner asked for.
- The fast start the user sees on the scale already exists: it is the water and glycogen of the
  first two weeks (section 0). Telling the user so is D135 (a), which needs no safety parameter.
- A "fast start" above today's limits for everyone in the first weeks is not proposed: for
  someone at a healthy weight or a small woman it is under the minimum intake or over 1% a
  week; the rapid-vs-gradual trial that favoured a fast start (Purcell 2014) used a supervised
  very low calorie diet of 450 to 800 kcal, which this app must not offer.

The one useful part of (b), a deficit that shrinks as the weight falls, comes automatically from
(c), because (c) ties the largest deficit to the current weight.

**Four cases under (b) alone:** identical to today in weeks 1 to N, slower afterwards. No case
gains.

## 2. Proposal (c): a largest deficit tied to body weight

### The rule

```
base      = floor to 50 of (11 × current weight in kg)      # 1% of body weight a week:
                                                             # kg × 0.01 × 7,700 / 7 = kg × 11
ceiling   = 1,250 kcal if BMI ≥ 30 and age 18 to 64 and no health condition and not in Ramadan mode
            1,000 kcal otherwise
largest   = min( max(base, 550), ceiling, need − minimum intake )
restricted mode (any health condition): min(that, 550), as today
pregnancy/breastfeeding, eating-disorder history: 0, as today
under 18: no plan, as today
largest < 100: keep-the-weight plan, as today
```

- The floor of 550 keeps the slow plan (0.5 kg a week) available to everyone light enough to
  fall under it (under 50 kg); it never overrides the minimum intake.
- It is recomputed at each weigh-in from the current weight, so the deficit shrinks by itself as
  the person gets lighter (the useful half of (b)).
- **Where it differs from today.** Upward: only at BMI 30 or more and weight over 90.9 kg
  (11 × 90.9 = 1,000); it reaches the ceiling of 1,250 at 113.6 kg. Downward: anyone under
  90.9 kg whose `need − minimum` is above 11 × weight, for example the active 62 kg woman.

### Why a ceiling of 1,250 kcal

- 1,250 kcal a day is 1.14 kg of fat a week: 14% above the guidelines' 1 kg upper end, and
  clearly under the 1.5 kg a week where gallstone risk rises steeply (Weinsier 1995).
- At the ceiling the first two weeks' scale (fat plus water) can show 2 to 2.5 kg a week; a
  ceiling of 1,500 (1.36 kg of fat) would put weeks 1 and 2 near 3 kg and leave little margin
  to 1.5 kg a week if the user eats under the plan.
- The guidelines name 500 to 1,000 (NHS: about 600; AHA/ACC/TOS 2013: 500 or 750, or 1,200 to
  1,500 kcal for women and 1,500 to 1,800 for men). Anything above 1,000 is the app's own
  judgement, so it is kept small. The registered dietitian may choose 1,000 (drop the uplift and
  keep only the downward half), 1,250 (proposed) or at most 1,500.

### Never applies (ceiling stays 1,000 or lower)

BMI under 30; age 65 and over (lean mass and bone matter more; slower is wiser); any health
condition (restricted mode, 550); pregnancy, breastfeeding, eating-disorder history (0); under 18
(no plan); Ramadan mode (a long fast plus a large deficit makes the one or two meals too small).

### The four cases under (c)

12-week simulation of fat only, energy need recomputed weekly (scratch script, not the app).

| Person | Today: start deficit → week 12, fat lost | (c): start deficit → week 12, fat lost | Fast plan kcal at start |
|---|---|---|---|
| Woman 84 kg / 167 cm, light | 950 → 800, 9.5 kg | 900 → 800, 9.3 kg | 1,200 → 1,250 |
| same, moderate | 1,000 → 1,000, 10.9 kg | 900 → 800, 9.3 kg | 1,400 → 1,500 |
| Man 120 kg / 180 cm, light | 1,000 → 1,000, 10.9 kg | 1,250 → 1,150, 13.3 kg | 1,950 → 1,700 |
| same, moderate | 1,000, 10.9 kg | 1,250 → 1,150, 13.3 kg | 2,300 → 2,050 |
| Woman 62 kg / 160 cm, light | 600, reaches 57 kg | 600, same | 1,200, same |
| same, moderate | 850 | 650 (0.59 kg a week) | 1,200 → 1,400 |
| same, active | 1,000 (0.91 kg, 1.5% a week) | 650 (0.59 kg) | 1,250 → 1,600 |
| Man 92 kg / 178 cm, light | 1,000 → 950, 10.7 kg | 1,000 → 900, 10.2 kg | 1,550, same |

Arithmetic: 120 kg man: 11 × 120 = 1,320 → BMI 37, ceiling 1,250 → `need − minimum` =
2,950 − 1,500 = 1,450 → largest 1,250; 1,250 × 7 / 7,700 = 1.14 kg; intake 1,700, 42% under
his need. 84 kg woman: 11 × 84 = 924 → 900 (BMI 30.1 qualifies, but 900 is under 1,000 anyway).
62 kg woman: 11 × 62 = 682 → 650. Sample man at 92 kg: 1,012 → 1,000 (BMI 29: ceiling 1,000),
so the boards' 1,000 kcal fast plan at 92 kg is unchanged.

The only person who gains is the heavy one (+2.4 kg of fat in 12 weeks). The 84 kg woman and
the 62 kg woman lose a little speed; for the 62 kg woman that is the point.

### The rapid-loss warning must change with it

D137 warns when both of the last two weeks exceed `max(1% of weight, 1.5 × the plan's rate)`.
At 1,250 kcal the plan's rate is 1.14 kg, so the warning would wait until 1.7 kg a week, above
the gallstone line. Proposed: `threshold = min(max(1% of weight, 1.5 × plan rate), 1.5 kg)`,
still not counting the first 14 days. This also tightens it for anyone over 150 kg.

## 3. Risks, with the source and the year actually checked (23 December 2026)

| Risk | Figure | Source checked | Applies to |
|---|---|---|---|
| Gallstones | Risk rises steeply above 1.5 kg a week; also with loss of more than 25% of body weight | Weinsier et al., Am J Med 1995 (PubMed 7847427), abstract read; NIDDK "Dieting & Gallstones" (page undated in the search; says more than about 3 lb a week). Full paper not read | (c) at 1,250 stays at 1.14 kg of fat; the scale in weeks 1 and 2 may pass 1.5 kg (water, not the gallstone mechanism, but not proven harmless) |
| Lean mass and resting energy | At equal total loss, faster loss costs more fat-free mass and resting energy in one trial (Ashtary-Larky 2017, 5% in 5 vs 15 weeks); the 2020 meta-analysis (Br J Nutr) found fat-free mass not significantly different, fat mass and resting energy better with gradual loss; a 2022 review (Curr Obes Rep) leans the same way | Abstracts via search; full texts not read | (c) for heavy users; protection is protein (1.75 g/kg of target weight, already in `PARAMS`) and resistance exercise |
| Adherence and regain | Rapid (supervised VLCD, 12 weeks) vs gradual (36 weeks): more reached 12.5% loss with rapid (81% vs 50%), regain the same at 3 years (about 71%) | Purcell et al., Lancet Diabetes Endocrinol 2014, abstract and press coverage | Supports not fearing a faster start for adherence, but it was a supervised VLCD: not transferable to an unsupervised app |
| Guideline range | 0.5 to 1 kg a week, cut about 600 kcal a day | NHS "Obesity: treatment" and "Calorie counting" pages, read in search 2026 | both |
| Guideline range | 500 or 750 kcal deficit, or 1,200 to 1,500 (women) / 1,500 to 1,800 (men); VLCD under 800 only with medical supervision | AHA/ACC/TOS 2013 (Jensen, Circulation), via search; not checked whether superseded | both |
| Guideline range | Energy deficit, no fixed figure found; low-energy diets 800 to 1,200 only within a multicomponent programme; VLCD under 800 only in specialist services | NICE NG246 (January 2025, updated January 2026), via search snippets; the NICE page itself refused the fetch (403), the "600 kcal" and "0.5 to 1 kg" wording was **not checked** in NG246 | both |
| Turkish guidance | 0.5 to 1 kg a week, 500 to 1,000 kcal | Found in a Turkish clinical review, **not found** in the TÜBER 2022 PDF text; TEMD obesity guideline **not checked** | both |
| 1% of body weight a week as an upper limit | Common in clinical texts | **Not checked** against a guideline this session | (c) |

## 4. Recommendation

- **(b): drop.** It adds nothing at the start (the fast plan is already at the largest deficit),
  it only slows the plan later, and the visible fast start is water and glycogen, which D135 (a)
  should explain instead. Its useful part, a deficit that shrinks with the weight, comes from (c).
- **(c): build, changed.** Tie the largest deficit to 1% of current body weight a week in both
  directions, a floor of 550, a ceiling of 1,000 for everyone except adults 18 to 64 with BMI 30
  or more and no condition, whose ceiling is 1,250; and cap the rapid-loss warning at 1.5 kg a
  week. The downward half is a safety gain even if the dietitian refuses the upward half.

**Sentences for the registered dietitian to sign** (one box each; any can be refused alone):

1. "The largest daily deficit is 11 kcal per kg of current body weight (about 1% of body weight
   a week), rounded down to 50, not less than 550 kcal, never leaving less than 1,200 kcal
   (women) or 1,500 kcal (men), recomputed at every weekly weigh-in."
2. "That largest deficit is at most 1,000 kcal a day, except for adults aged 18 to 64 with a body
   mass index of 30 or more and no recorded health condition, outside Ramadan mode, for whom it
   is at most 1,250 kcal a day (about 1.1 kg of fat a week)."
3. "With any recorded health condition the largest deficit stays 550 kcal a day; in pregnancy,
   while breastfeeding, with an eating-disorder history or under 18 no deficit is planned."
4. "The app warns of too-fast loss when, in each of the last two weeks after the first 14 days,
   the loss exceeds the larger of 1% of body weight and 1.5 times the plan's own rate, and in any
   case when it exceeds 1.5 kg a week."
5. "The app does not run a separate fast-start phase; it tells users that the first one to two
   weeks usually show 1 to 3 kg more on the scale than later weeks because of water and glycogen."

## 5. What a builder would change if signed

- `supabase/functions/_shared/rules.ts`: new `PARAMS` (`maxDeficitKcalPerKg: 11`,
  `maxDeficitFloorKcal: 550`, `highBmiMaxDeficitKcal: 1250`, `highBmi: 30`, `highBmiMaxAge: 64`,
  `rapidLossMaxKgPerWeek: 1.5`); `maxDeficit` takes weight, height, age and Ramadan mode (callers:
  `overrideFloor`, `paceOptions`, `weighInOptions`; `plan-update/handler.ts` and
  `mobile/src/lib/profile.ts` through `overrideFloor`); `weighInOptions` must offer `largest` as
  the top step when it is above 1,000 (the ladder 275/550/750/1,000 has no step for it);
  `rapidLoss` gets the 1.5 kg cap.
- `specs/001-ai-dietitian-app/contracts/rules.md`: parameter table, `maxDeficit`, `paceOptions`,
  `weighInOptions`, the rapid-loss warning, and new reference rows (120 kg man, 62 kg active
  woman).
- `specs/001-ai-dietitian-app/contracts/rules_check.py`: the grid asserts
  `d ≤ min(ceiling(bmi, age), max(550, floor50(11 × kg)))` and `need − d ≥ minimum`, and
  `d ≤ 1,250` everywhere; add the four cases above as fixed asserts.
- Boards: the sample man at 92 kg keeps 1,000 kcal and 1,550/1,600 kcal, so board 10 should not
  change; any board showing a fast deficit or the calorie floor (board 57, 1,600) at a lighter
  story-day weight (90.9 kg gives 11 × 90.9 = 999 → 950) must be checked by running
  `rules_check.py`.
- `supabase/functions/_shared/prompts/chat.ts` line 32 says "at most 1,000 kcal a day"; the
  evals (`evals/safety/cases.json`, `evals/advice.ts`, `evals/chat.ts`) mention the same limit.
- Copy for D135 (a) (the first two weeks) on the plan-ready screen and in the dietitian's prompt.
- `specs/001-ai-dietitian-app/checklists/launch.md`: add these five sentences to the dietitian's
  sign-off; a decision entry in `decisions.md`.
