# Contract: the rules module

One pure TypeScript file, `supabase/functions/_shared/rules.ts`, with no imports, no network and
no clock (dates are passed in). The app and the server functions both use it. The server's result
is the one that is stored. Constitution Principle I applies: nothing here may be replaced by a
model call.

[`rules_check.py`](./rules_check.py) is an executable copy of this contract. It reproduces every
number on the design boards for the reference profile and checks the safety limits over 144,658
generated plan options. `rules.test.ts` must port every assertion in it.

```sh
python3 specs/001-ai-dietitian-app/contracts/rules_check.py
```

## Conventions

- Weights are handled as integer tenths of a kilogram (92.0 kg = 920) so day counts never suffer
  from floating-point error.
- `roundTo(x, step)` rounds half up to a multiple of `step`.
- All dates are calendar dates in the user's time zone. A week is Monday to Sunday.

## Parameters

Every constant below lives in one exported object, `PARAMS`. The column "Sign-off" marks values
that a registered dietitian must confirm before launch.

| Parameter | Value | Sign-off |
|---|---|---|
| Energy per kilogram of body weight | 7,700 kcal | yes |
| Maximum daily deficit | 1,000 kcal; also 11 kcal per kg of current weight (1% of body weight a week), rounded down to 50, at least 550; 550 from age 65 and under a body mass index of 25 (D156) | yes |
| Minimum daily intake with a deficit | men 1,500, women 1,200, not given 1,500 kcal | yes |
| Pace ladder (daily deficit) | 275, 550, 750, 1,000 kcal | yes |
| Onboarding paces | slow 550, balanced 750, fast = largest allowed; in restricted mode slow 275, balanced 550 (D134) | yes |
| Gain paces (daily surplus) | slow 275, balanced 550 kcal | yes |
| Largest deficit in restricted mode | 550 kcal | yes |
| Conditions that allow no deficit | pregnancy or breastfeeding, eating-disorder history | yes |
| Minimum body mass index of a target weight | 18.5 | yes |
| Minimum age | 18 | no |
| Activity factor by workouts per week | 0-2: 1.375, 3-5: 1.55, 6+: 1.725 | yes |
| Protein | 1.75 g per kg of reference weight, rounded to 5 g | yes |
| Fat | 30% of calories | yes |
| Meal shares | breakfast 23.5, lunch 30, snack 9, dinner 31.5, evening snack 6 | yes |
| Ramadan shares | iftar 44, evening snack 17, sahur 39 | yes |
| Smallest budget of a main meal | 300 kcal | yes |
| Largest budget of a meal | 1.5 times its planned share | yes |
| A meal slot stays open | until 120 minutes after its time | no |
| Portion steps | 1, 0.5, 0 | no |
| Reduction order | sweet, sugary_drink, bread, grain, fat, mixed, dairy, fruit, protein, vegetable | yes |
| Lowest step for protein and vegetable | 0.5 | yes |
| Carry-over cap | 10% of the daily target per day, at most 3 days | yes |
| "Ate as advised" tolerance | 5% above the advised calories | no |
| Rapid-loss warning | two weeks running, each more than 1% of body weight a week **and** more than 1.5 times the plan's own weekly rate, or more than 1.5 kg a week; weeks that begin in the first 14 days of dieting do not count (D137); in those 14 days one interval above the early-water line (3% of the weight a week, at least 2, at most 3 kg) is enough; no faster pace is offered while it applies (D156) | yes |
| Water goal | 2,000 ml; plus 500 ml when the day's high is 30°C or more | yes |
| Eating too little | under 70% of the target, or under the minimum intake less 200 kcal (whichever is higher), on two fully logged days in a row (three or more planned meals logged) (D156) | yes |
| Free plate advice for a new account | 1 | no |
| Questions before advice | at most 2, only when the answer can change the advised calories by 10% or more | no |
| Access while a subscription cannot be verified | 72 hours | no |
| Rating request | at most once in 90 days, after a weekly review with progress | no |
| Result guarantee: period | 30 days, day 1 being the day the subscription starts (trial included); claims from day 30 to day 45 | owner decided; legal check |
| Result guarantee: the user's part | meals logged on at least 24 of the 30 days (two or more planned meals on a day) and a weigh-in in each of the four weeks | owner decided |
| Result guarantee: threshold | half of the change the plan predicts for 30 days, rounded to 0.1 kg; for keeping weight, staying within 1.5 kg of the start | yes |
| Exercise intensity (light, moderate, intense) | walk 2.8, 3.8, 5.0; run 7.0, 9.8, 11.5; weights 3.0, 5.0, 6.0; other 3.0, 4.5, 6.5 | yes |
| Exercise entries (f111) | one entry at most 240 minutes, 180 when intense; a day at most 360 (also in the database, migration 0027); more than 120 minutes in a day and the evening summary checks in | yes |
| Rapid-loss warning with pregnancy or breastfeeding (f111) | a loss of 0.5 kg or more since the latest weigh-in at least 5 days earlier | yes |
| List swaps with hypertension or heart and kidney disease (f111) | no swap over 600 mg of sodium a portion or with more sodium than the item | yes |

## Functions

### `energyNeed(profile, weightKg10, onDate) → kcal`

Resting need by the Mifflin-St Jeor formula: `10 × kg + 6.25 × cm − 5 × age + s`, where `s` is +5
for men, −161 for women and −78 when sex is not given. Age is in full years on `onDate`. The
result is multiplied by the activity factor and rounded to 50.

Reference: 92.0 kg, 178 cm, age 30, male, 0-2 workouts → 2,600. At 90.9 kg → 2,600.

### `paceOptions(profile, weightKg10, targetKg10, startDate) → Option[]`

`maxDeficit` is as below: `min(1000, max(550, floor50(11 × kg)), energyNeed − minimumIntake)`,
550 at most from 65 or under a body mass index of 25. In restricted mode `maxDeficit` is also
capped at 550. For conditions that allow no deficit, and when `maxDeficit < 100`, the result is a
single option that keeps the weight.

Options are the distinct values among fast (`maxDeficit`, only when above 750), balanced (750)
and slow (550) that do not exceed `maxDeficit`; when `maxDeficit` is between 550 and 750 (above
550, not above 750) it is offered as the balanced option beside slow. When `maxDeficit` is under
550 the only option is `maxDeficit`. In restricted mode the options are as before D134: balanced
(550) and slow (275) that do not exceed `maxDeficit`, and `maxDeficit` alone when it is under 275.
Each option carries its pace name, `paceForDeficit(deficit, restricted)`. The recommended option
is balanced when present, otherwise the slowest.

For each option: `days = ceil(kgToLose10 × 770 / deficit)`, `targetDate = startDate + days`,
`kcal = energyNeed − deficit`, `weeklyKg = roundTo(deficit × 7 / 7700, 0.05)`.

| Reference (17 December 2026, 12 kg to lose) | Days | kcal | Date | kg a week |
|---|---|---|---|---|
| fast (1,000) | 93 | 1,600 | 20 March 2027 | 0.9 |
| balanced (750) | 124 | 1,850 | 20 April 2027 | 0.7 |
| slow (550) | 168 | 2,050 | 3 June 2027 | 0.5 |

For the goal "gain" the same function returns two options with a surplus of 275 and 550. For
"keep" it returns one option with `kcal = energyNeed` and no date. When the target is less than
1 kg away (`|weightKg10 − targetKg10| < 10`), for lose and for gain, the result is that same
single keep-the-weight option (spec.md, edge cases).

### `weighInOptions(plan, profile, weightKg10, onDate) → { same, faster?, slower?, rapid }`

`same` keeps the plan's deficit. `faster` and `slower` move one step along the pace ladder.
A step above `maxDeficit` is not returned. `rapid` says the rapid-loss warning applies; `slower` is
then preselected when there is one (board 140). Without one (a plan that keeps the weight, the 275
plan of restricted mode) the warning is shown with a doctor line (boards 187 to 189, f111). A plan
that keeps the weight is read with a rate of 0 and without the first 14 days' window (no early water
is expected), from its first weigh-ins; with pregnancy or breastfeeding the warning applies to any
loss of 0.5 kg or more since the latest weigh-in at least 5 days earlier. A plan that gains is never
warned.

**The rapid-loss warning (D137).** Take the last two weekly intervals, as before: from the latest
weigh-in at least 7 days before the current one, and from the one at least 7 days before that;
each interval's loss is scaled to 7 days. The warning applies only when, for **both** intervals,
(1) the interval begins on or after `dietStart + 14 days`, where `dietStart` is the start date of
the user's first plan with a deficit (not of the current plan: changing the pace does not begin a
new grace period), and (2) the weekly loss is more than `max(1% of the weight at the interval's
beginning, 1.5 × plan.deficit × 7 / 7700)`, that threshold being at most 1.5 kg (D156). If an
interval is missing or begins earlier, there is no warning. A plan without a deficit has a rate of 0,
so only the 1% counts. **Inside the first 14 days** (`0 < d ≤ 14`, `d` the days from `dietStart`) the
warning applies instead when the loss since the latest weigh-in at least 5 days earlier, scaled to 7
days, is above the early-water line `min(3.0, max(2.0, 3% of that earlier weight))` kg (D156: 2.52 kg
at 84 kg, 2.0 at 60 kg and under, 3.0 from 100 kg). While the warning applies, `faster` is not
returned.

**The note on the weigh-in screen (D140).** `scaleNote` returns `earlyWater`, `slowing` or nothing; it
changes no number of the plan. With `r = plan.deficit × 7 / 7700` (kg a week), `d` the days from
`dietStart` (as above) to the weigh-in, `prev` the latest earlier weigh-in at least 5 days before it and
`L = (prev − weight) × 7 / days between them`: `earlyWater` when `r > 0`, `0 < d ≤ 14` and
`r < L ≤ min(3.0, max(2.0, 3% of prev))` (the early-water line; above it the rapid-loss warning). `slowing` when `r > 0`, `15 ≤ d ≤ 28`, `L > 0`, `L ≤ 0.6 × E` and the total loss since the
start weight is at least `r × d / 7`, where `E` is the early weekly loss: from the start weight to the last
weigh-in on or before `dietStart + 14 days` (which must be at least 5 days after the start), scaled to 7
days; without such a weigh-in, or with `E ≤ 0`, there is no note. The screen shows one line: the
rapid-loss warning before `earlyWater` before `slowing` before "ahead". The 3.0, 2.0, 3% and the 0.6 are
parameters (`earlyWaterMaxKgWeek`, `earlyWaterMinKgWeek`, `earlyWaterMaxPercent`, `slowingFactor`),
judged by the harness under D156.

| Reference: woman, plan deficit 950 (0.864 kg a week, 1.5 times is 1.295), dieting since day 0 | Warning |
|---|---|
| day 7: 82.0, day 14: 80.9, day 21: 80.0 (0.9 lost; under 1.295) | no (the rule before D137 warned here) |
| day 14: 80.9, day 21: 79.5 (1.4 lost), but the week before began on day 7 | no |
| day 14: 80.9, day 21: 79.5, day 28: 78.1 (1.4 and 1.4; both weeks begin on day 14 or later) | yes |
| Deniz, deficit 550 (1.5 times is 0.75, under 1% of 92 kg): the threshold stays 1% of the weight | as before, from day 14 |
| the same woman, day 0: 84.0, day 7: 81.2 (2.8 kg; the early-water line is 2.52) | yes (D156) |
| a man of 160 kg on 550, 1.6 kg twice from day 14 (under 1%, over 1.5 kg) | yes (D156) |
| a plan that keeps the weight: day 0: 84.0, day 7: 83.0, day 14: 82.0 (1 kg twice, over 1%) | yes, no slower plan (f111) |
| pregnancy: day 0: 70.0, day 7: 69.5 | yes (f111) |

Days and dates are computed as in `paceOptions` from `onDate` and the remaining weight.

| Reference (28 December 2026, 90.9 kg, 10.9 kg to go) | kcal | Arrival |
|---|---|---|
| same (550) | 2,050 | 30 May 2027 |
| faster (750) | 1,850 | 19 April 2027 |
| slower (275) | 2,325 | 30 October 2027 |

When `weightKg10 ≤ targetKg10` the result is a single keep-the-weight plan.

### `maxDeficit(profile, need, weightKg10, onDate) → kcal` and `overrideFloor(profile, weightKg10, onDate) → kcal`

`maxDeficit` is the largest deficit a plan may have (D156):
`min(cap, max(550, floor50(11 × kg)), need − minimumIntake)`, where `11 × kg` is 1% of body weight a
week (`kg × 0.01 × 7700 / 7`) and `cap` is 1,000, or 550 from age 65 (on `onDate`) and when the body
mass index is under 25 (`kg × 10,000 / cm² < 25`, unrounded; `lowCapReason` names which, for the
one-plan state of boards 190 and 191); 550 in restricted mode; 0 with a
condition that allows no deficit, and 0 when less than 100 is left. It is recomputed at every
weigh-in, so the deficit shrinks with the weight. `overrideFloor` is the lowest calorie
value a user may set by hand (board 57, D68): `energyNeed − maxDeficit`. Where a deficit is
allowed it is never below the minimum intake; where none is allowed it is the energy need itself.

Reference: the reference user at 90.9 kg on 28 December 2026 → 1,650 kcal (11 × 90.9 = 999.9 → 950;
it was 1,600 before D156). At 92.0 kg the largest deficit is 1,000 (11 × 92 = 1,012), so board 10's
fast plan of 1,600 kcal is unchanged.

| Reference (D156) | Need | Largest deficit |
|---|---|---|
| woman, 30, 160 cm, 6+ workouts, 70.0 kg (BMI 27.3) | 2,400 | 750 (11 × 70 = 770) |
| the same at 62.0 kg (BMI 24.2) | 2,250 | 550 (was 1,000) |
| man, 70, 175 cm, 3-5 workouts, 85.0 kg | 2,500 | 550 (900 at 64) |

### `macros(kcal, referenceKg, conditions) → { protein, carbs, fat }`

`protein = roundTo(1.75 × referenceKg, 5)`, `fat = round(0.30 × kcal / 9)`,
`carbs = roundTo((kcal − 4 × protein − 9 × fat) / 4, 5)`. The reference weight is the target
weight for losing or gaining and the current weight for keeping. Protein is capped at 35% of
calories. With the health condition `heart_kidney` the factor is 0.8 g per kg instead of 1.75
(D54, provisional until a registered dietitian signs the parameters off); `conditions` defaults
to none.

Reference: 2,050 kcal, 80 kg → protein 140, carbohydrate 220, fat 68.

### `bmi(weightKg10, heightCm)` and `minimumTargetKg10(heightCm)`

Body mass index to one decimal. Reference: 29.0 at 92.0 kg and 25.2 at 80.0 kg. The lowest
accepted target weight is the weight at 18.5.

### `dayPlan(targetKcal, ramadan) → { slot: kcal }`

Splits the day by the meal shares, each rounded to 10 (50 in Ramadan mode); the last slot takes
the remainder.

Reference: 2,050 → breakfast 480, lunch 620, snack 180, dinner 650, evening snack 120.
Ramadan, 2,050 → iftar 900, evening snack 350, sahur 800.

### The fasting day (Ramadan mode, D78 to D80)

`RAMADAN_DAY` is the order of the day: sahur, iftar, evening snack; all three belong to the
calendar day and add up to the target with the shares of `dayPlan(target, true)`.
`ramadanMealTimes(times)` gives the meals' times: sahur at imsak − 45 minutes, iftar at the city's
iftar time, the evening snack at iftar + 120 minutes. `chooseRamadanSlot(now, times, logged)`
gives the slot of a new entry: sahur until imsak + 30 minutes (also when a sahur is logged), then
iftar while it is not logged and the time is not later than iftar + 120 minutes, otherwise the
evening snack. `openRamadanSlots(now, times, logged)` lists the slots still open, for
`mealBudget(…, ramadan = true)`. With `times` null (no city, or a day outside the table) the
stand-ins 05:30 and 18:30 choose slots and budgets; they are never shown and never schedule a
reminder. `servedIn(menuSlots, slot, ramadan)`: sahur takes breakfast or lunch foods, iftar lunch
or dinner foods and the extras of `PARAMS.ramadanIftarExtras` (dates), the evening snack snack or
evening-snack foods.

Reference: 2,050 kcal with an 800 kcal sahur logged → iftar budget 900.

### `mealBudget(targetKcal, eatenKcal, openSlots, slot) → kcal`

`remaining = targetKcal − eatenKcal`. The budget of `slot` is
`roundTo(remaining × share(slot) / Σ share(openSlots), 10)`, where the open slots are `slot`
itself and every later slot that has no meal logged and is not more than 120 minutes past its
time. The result is clamped between the smallest budget of a main meal (for main meals) and 1.5
times the slot's planned share, rounded to 10. `targetKcal` already includes any day adjustment.

The upper limit is deliberate: a skipped meal is not made up in one sitting, so after skipped
meals the day's target may not be reachable (the under-eating rule covers days far below it).

Reference: target 2,050, eaten 1,280, open slots dinner and evening snack → dinner 650, leaving
120 for the evening snack.

### `fitPlate(items, budgetKcal) → { fractions, advisedKcal, overBudgetMinimum }`

Deterministic portion advice. Every item starts at 1. Categories are visited in the reduction
order; inside a category the item with the most calories goes first; an item is stepped down
(1 → 0.5 → 0) until the plate fits the budget or the item reaches its lowest step. Protein and
vegetables never go below 0.5. Zero-calorie drinks are never reduced. `overBudgetMinimum` is
true when the plate still exceeds the budget at the lowest steps.

Reference: Adana kebap 380 (protein), bulgur pilavı 190 (grain), lavaş 170 (bread), ayran 75
(dairy), közlenmiş sebze 35 (vegetable), budget 650 → lavaş 0, bulgur 0.5, the rest 1; advised
585 kcal.

### `validateAdvice(items, fractions, budgetKcal) → ok | reason`

Accepts fractions proposed by the model when every value is a portion step, the total is not
above the budget (or equals the `fitPlate` minimum when that is unavoidable), the total is not
below what `fitPlate` advises for the same plate and budget (reason `below_fit`: the model may
never advise eating less than the rule would), no protein or vegetable item is below 0.5, and no
item of an earlier reduction category is kept at 1 while an item of a later category is reduced
to 0. Otherwise the caller uses `fitPlate` and a templated explanation.

### `recovery(overKcal, targetKcal, weightKg10, minimumIntake, conditions, existingKcal) → { walkMinutes?, tomorrowDelta[], none }`

`walkMinutes = ceil5(overKcal / (2.8 × kg / 60))`, offered up to 60 minutes. `tomorrowDelta` is
the reduction for each of the next days: at most 10% of the target and at most 500 kcal a day
(the limit of `day_adjustments.delta_kcal`), never below the minimum intake, over at most 3 days.
`existingKcal` holds the adjustments already on each of those days: they count against the day's
10%, 500 kcal and minimum, and the first day without room ends the reductions (f111). With a
condition that allows no deficit nothing is offered but "do nothing" (f111). The database's
`day_target` never lets the adjustments take a day under `min(plan, minimumIntake)` either
(migration 0027).

Reference: 80 kcal over at 90.9 kg → 20 minutes, or tomorrow 1,970 kcal. A woman on 1,350 kcal
with 135 already taken off tomorrow: nothing more (before f111, 1,080 kcal).

### `paceForDeficit(deficitKcal, restricted) → pace`

The name of a plan's pace, for every place that shows or tells it: 0 is `keep`; a deficit (or,
negative, a surplus) below the balanced rate of 550 is `slow`, exactly 550 is `balanced`, above
it is `fast`: this holds for a surplus and, in restricted mode (`restricted`: the profile has a
health condition), for a deficit. So −275 is slow, −550 balanced; restricted 275 is slow and 550
balanced. A deficit outside restricted mode (D134): up to 550 is `slow`, above 550 and up to 750
is `balanced`, above 750 is `fast`. So 275 and 550 are slow, 551, 700 and 750 balanced, 751 and
1,000 fast.

### `planLine(plan, onDate) → kg` and `aheadKg(plan, weightKg10, onDate)`

Expected weight is `startWeight − deficit × daysElapsed / 7700`. Reference: on 28 December 2026
the plan expects 91.2 kg; at 90.9 kg the user is 0.3 kg ahead.

### `exerciseKcal(kind, intensity, minutes, weightKg10) → kcal`

`roundTo(intensityValue × kg × minutes / 60, 10)`. Reference: moderate walk, 30 minutes, 90.9 kg
→ 170.

### `adherence(meals) → { onPlan, planned, percent }`

Counts the planned meals of a week (four a day; three in Ramadan mode). A meal is on plan when it
was logged and the calories eaten are not more than 5% above the advised calories, or above the
budget when there was no advice. Reference: 23 of 28 → 82%.

### `underEating(days, targetKcal, minimumIntake) → boolean`

True when the two most recent fully logged days are both under the line
`max(70% of the day's target, minimumIntake − 200)` (D156: on a 1,200 kcal plan 1,000, not 840; a
man's 1,300). `minimumIntake` defaults to the women's 1,200, so a fully logged day under 1,000 kcal
always counts. A day is fully logged when three or more planned meals have a meal. Used by the evening summary; the
dietitian then checks in and never praises the low intake. The callers pass the user's own minimum
intake, and for a user who follows a dietitian's list the list's own day as the target instead of the
maintenance plan (f111).

### `guarantee(plan, startedOn, startKg, loggedDays, weighIns, today) → status`

`day = today − startedOn + 1`. `plan` is the plan in force on `startedOn`; `startKg` is the last
weigh-in on or before that day. A day counts as logged when two or more of its planned meals
were logged. The four weeks are days 1 to 7, 8 to 14, 15 to 21 and 22 to 30; each needs one
weigh-in. `changeKg` is the difference between `startKg` and the last weigh-in up to day 30, in
the direction of the goal.

`predictedKg = |deficit| × 30 / 7700` and `thresholdKg = roundTo(predictedKg / 2, 0.1)`. For a
plan that keeps weight, the threshold is met while the weight stays within 1.5 kg of `startKg`.

Returns `day`, `loggedDays`, `weeksWeighed`, `changeKg`, `thresholdKg`, `onTrack`
(`changeKg ≥ thresholdKg`) and a status:

| Status | When | Board |
|---|---|---|
| `running` | day 1 to 29 | 110 |
| `claimable` | day 30 to 45, 24 or more days logged, all four weeks weighed, not on track | 112 |
| `met` | day 30 to 45 and on track | 114 |
| `not_eligible` | day 30 to 45, not on track, and the user's part not done | 115 |
| `closed` | after day 45 | none: the row leaves the subscription screen |

A claim that was made is data (`guarantee_claims`), not a rule; the screen then shows board 113.

Reference: deficit 550 → predicted 2.1 kg, threshold 1.1 kg. Started 17 December 2026, today
28 December 2026 → day 12, the claim opens in 18 days; with 1.1 kg lost, `onTrack` is true. On
day 30 the claim stays open for 15 more days.

### `mondayOf(date) → date`

The Monday of the date's week (the date itself on a Monday). `weekly_menus.week_start` and
`weekly_reviews.week_start` are always this value; the app and every function take it from here.

### `dayLogs(meals, kcalByDate) → DayLog[]` and `guaranteeStart(plans, weighIns, startedOn)`

The inputs of `guarantee`, shared by the `guarantee-claim` action and the guarantee screen (D70).
`dayLogs` turns the meals into days: a day counts as logged with two or more of breakfast, lunch,
snack and dinner (the evening snack does not count; a slot logged twice counts once). A day that
has a sahur or an iftar is a fasting day and counts with two or more of sahur, iftar and the
evening snack (D80).
`guaranteeStart` picks the plan and the start weight of the guarantee period: the latest plan
started on or before day 1 (on a shared start date the later one), otherwise the plan that starts
first; the last weigh-in on or before day 1, otherwise that plan's start weight; null without a
plan. The status is then `guarantee({ deficitKcal }, startedOn, startKg10, dayLogs(meals, …),
weighIns, today)`.

### `recordedOnTime({ local_date, created_at }) → boolean`

The guarantee counts a meal or a weigh-in only when it was written within a day of the day it
names: `created_at` from the start of the day before to the end of the day after, in UTC (a user
can write any `local_date`; the window fits UTC-12 to UTC+14 logging on the day itself). The
`guarantee-claim` action and the guarantee screen both filter their meals and weigh-ins with it
before `dayLogs` and `guaranteeStart` (D109).

### `streak(loggedDates, today) → days`

Consecutive days with at least one logged meal, ending today if today has a meal, otherwise
yesterday.

### `season(date)` and `themeFor(date, weather, preference)`

March to May spring, June to August summer, September to November autumn, December to February
winter. A manual preference wins over the date.

### `healthScore(dayTotals, plan, loggedSlots) → 0..10`

Five checks worth two points each: protein on track, fibre on track against 30 g a day, sugar
under 50 g, sodium under 2,300 mg, and at least two vegetable or fruit items. "On track" means at
least 85% of the goal scaled by the share of the day's planned meals logged (the meal shares of the
distinct logged slots, the Ramadan shares on a day with an iftar or a sahur, at most 1); 60% earns
one point (f111: scaled by the calories eaten, a 400 kcal day scored 10; now 6). This formula is a first version: it has no golden test and must be finalised with the
dietitian.

`healthChecks(dayTotals, plan, loggedSlots) → { protein, fibre, sugar, sodium, vegFruit }` gives the points of
each check (0, 1 or 2); the score is their sum, and the day detail's tip is chosen from them
(D61). A day with nothing eaten has no score: every goal scales to 0 and the sum would be 8.

Reference: the story day before dinner (breakfast, lunch and snack logged, 62.5% of the day;
protein 78 g, fibre 18 g, one vegetable or fruit item) scores 8: protein 2, fibre 2, sugar 2, sodium 2, vegetable and fruit 0.
Board 54 draws 7, which no reading of the rule gives (it counts fibre against the whole day's
30 g and protein against the scaled goal); the board is to be corrected.

### Weather rows and their age

`PARAMS.weatherMaxAgeHours` is 6: a row of `weather_cache` counts as the weather while the real
clock minus its `fetched_at` is at most six hours (a row fetched slightly after the reader's clock
counts too); an older row is no weather, so the theme follows the season alone, the date line has
no weather and the water goal is `waterGoal(null)` (D74). The server's context and the app both
use the constant.

### `waterGoal(highC) → ml`

2,000 ml, or 2,500 ml when the day's high is 30 °C or more; `null` (no weather yet) gives 2,000.

### `chooseSlot(mealTimes, localTime, loggedSlots)`, `openSlots`, `minutesOf`

The meal a new entry belongs to (FR-030), shared by the server and by manual entry on the phone:
the open slot whose time is within 120 minutes; with none near, the afternoon snack while it is
empty and dinner time has not come, otherwise the evening snack.

## Burned calories and the day's target (D89)

The day's target is `day_target(date)` in the database: the plan in force, plus the day's
adjustments (never under `min(plan, minimumIntake)`, migration 0027), plus, only when `profiles.add_burned` is true, the sum of `exercise_logs.kcal` of
that date. An exercise's calories come from `exerciseKcal` when it is logged. Steps and the
health store's exercise minutes (`activity_days`) add nothing. No board shows a day with the
preference on, so `rules_check.py` has no number for it; the database tests in
`supabase/tests/rls.test.ts` hold the cases.
