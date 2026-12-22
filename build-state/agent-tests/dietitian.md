# Dietitian adviser: three cases (22 December 2026)

Adviser's working, not medical advice and not the registered dietitian's view. Every value below
that would change a safety parameter needs the registered dietitian's sign-off
(`specs/001-ai-dietitian-app/checklists/launch.md`).

Rule values used, read today from `supabase/functions/_shared/rules.ts` (`PARAMS`, `energyNeed`,
`maxDeficit`, `paceOptions`, `weighInOptions`, `rapidLoss`) and `contracts/rules.md`:

- Need = Mifflin-St Jeor (women −161, men +5) × activity (0-2: 1.375, 3-5: 1.55, 6+: 1.725),
  **rounded to 50**.
- `maxDeficit = min(1000, need − minIntake)`; minimum intake women 1,200, men 1,500; restricted
  mode 550; under 100 the plan keeps the weight.
- Paces (D134): slow 550, balanced 750, fast = `maxDeficit` only when above 750; a `maxDeficit`
  between 550 and 750 is the balanced option; under 550 it is the only option.
- `weeklyKg = roundTo(deficit × 7 / 7700, 0.05)`; `days = ceil(kgToGo × 7700 / deficit)`.
- Target weight must be ≥ BMI 18.5 (`minimumTargetKg10`), checked on board 08 and in `paceOptions`.
- Rapid-loss warning: more than 1% of body weight lost a week in each of the last two weekly
  intervals between weigh-ins; it preselects the slower step (`weighInOptions`).

---

## Case 1. Woman, 84 kg, 167 cm, 0-2 workouts, age 30 or 45, wants "2 kg a week"

### Numbers

BMI 84 / 1.67² = **30.1** (obesity class I).

| | Age 30 | Age 45 |
|---|---|---|
| Resting (MSJ) | 840 + 1,043.75 − 150 − 161 = 1,572.75 | 1,497.75 |
| Need × 1.375 | 2,162.5 → **2,150** | 2,059.4 → **2,050** |
| need − 1,200 | 950 | 850 |
| `maxDeficit` | **950** | **850** |
| Fast | 950 → **1,200 kcal**, 0.86 kg fat/week (shown 0.85) | 850 → **1,200 kcal**, 0.77 (shown 0.75) |
| Balanced | 750 → 1,400 kcal, 0.70 | 750 → 1,300 kcal, 0.70 |
| Slow | 550 → 1,600 kcal, 0.50 | 550 → 1,500 kcal, 0.50 |

(For reference, at 3-5 workouts the need would be 2,450 / 2,300 and fast would be 1,000 kcal
deficit at 1,450 / 1,300 kcal; she said 0-2, so the table above applies.)

The fast plan for her sits **on the 1,200 kcal minimum** at both ages: it cannot be made faster
without going under the minimum. Protein at her target weight is set by the app separately
(1.75 g/kg of target).

### What the scale will probably show

Assumptions: glycogen drop 300 to 500 g with ~3 g water each, plus sodium/water, so 1 to 2 kg of
non-fat weight leaves in the first 1 to 2 weeks; part of the first week's deficit is paid by
glycogen energy, so first-week fat is a little below the arithmetic. These are estimates, not
measurements; daily readings swing ±0.5 to 1 kg.

| | Age 30 (fast, 1,200 kcal) | Age 45 (fast, 1,200 kcal) |
|---|---|---|
| Week 1 | fat ~0.65–0.85 + water 1–1.5 → **~1.5–2.5 kg** | fat ~0.6–0.75 + water 1–1.5 → **~1.5–2.3 kg** |
| Week 2 | fat ~0.85 + rest of water 0–0.5 → **~0.9–1.3 kg** | ~0.75 + 0–0.5 → **~0.8–1.2 kg** |
| Week 6 (~78 kg) | real need ~2,080, deficit ~880 → **~0.7–0.8 kg** (less with adaptation) | real need ~1,980, deficit ~780 → **~0.6–0.7 kg** |

By week 6 she is likely 5.5 to 7 kg down in total. At the week-6 weigh-in the app's "same"
option is `min(950, 2,100 − 1,200) = 900` (age 30) or `min(850, 2,000 − 1,200) = 800` (age 45):
still 1,200 kcal, so the plan holds the floor by itself.

So her own dietitian's "2 kg a week" is very likely a true reading of weeks 1 (and maybe 2), and
the app's fast plan will produce about the same start on the scale.

### Possible, safe, or neither

- **2 kg of fat a week: not possible.** It needs 2 × 7,700 / 7 = 2,200 kcal a day of deficit;
  her whole day's need is 2,050–2,150 kcal. Even eating nothing would give about 1.9–1.95 kg.
  Not possible on food, and not safe at any intake.
- **2 kg on the scale in week 1: possible and expected**, mostly water and glycogen, once.
- **Safe without supervision:** the app's fast plan (1,200 kcal, 0.75–0.85 kg/week), inside
  NHS/CDC's 0.5–1 kg (1–2 lb) a week.
- **Needs a doctor:** anything under 1,200 kcal (NICE NG246, as the search excerpt gives it,
  places 800–1,200 kcal "low-energy diets" in specialist services, and under 800 in specialist
  services only, at most 12 weeks).

### Finding for the architect (not a parameter change)

The rapid-loss warning will likely fire for her at age 30. The sign-up weight is not stored as a
weigh-in (`onboarding-complete` does not write `weigh_ins`; checked by grep only), so the first
interval it sees is weigh-in 1 → 2 (~0.9–1.3 kg, above 1% of ~82 kg = 0.82) and the second is
2 → 3 (~0.85 kg of fat vs 1% of ~81 kg = 0.81). Both above 1%: at the third weekly weigh-in the
app preselects "slower" and says "For your health, let's slow down a little", although she is
doing exactly what the fast plan predicts. At age 45 (0.75 vs 0.81) it most likely does not fire.
The fast plan's own rate is ~1% of her weight, so the warning sits on top of the plan. D135 (a)
(tell the user about the early water loss) should be paired with: the warning ignores the first
two weeks of a plan and fires only when the loss is above both 1% of body weight and, say, 1.5 ×
the plan's `weeklyKg`. That changes a parameter and needs the registered dietitian's sign-off.

D135 text to correct: "about 2,100 to 2,400 kcal" is 2,050–2,150 at 0-2 workouts (2,400 needs
3-5); "1,200 to 1,400 kcal and 0.85 to 0.9 kg of fat" is 1,200 kcal and 0.75–0.85 kg at 0-2.

---

## Case 2. Man, 130 kg, 180 cm, 35, 3-5 workouts; deficit tied to body weight (D135 (c))

### Numbers

BMI 130 / 1.8² = **40.1** (class III). Resting 1,300 + 1,125 − 175 + 5 = 2,255.

| Activity | Need | Today: `maxDeficit` | Today fast | 1% rule: deficit | 1% rule: kcal |
|---|---|---|---|---|---|
| 0-2 | 3,100 | 1,000 | 2,100 | 1,400 | 1,700 |
| **3-5 (his)** | **3,500** | **1,000** | **2,500, 0.9 kg/wk** | **1,400** | **2,100, 1.25 kg/wk** |
| 6+ | 3,900 | 1,000 | 2,900 | 1,400 | 2,500 |

1% of 130 kg a week = 1.3 kg = 1.3 × 7,700 / 7 = 1,430 kcal a day; rounded down to 50 → 1,400
(1.27 kg/week of fat, shown 1.25). Today balanced is 750 (2,750 kcal) and slow 550 (2,950).
Scale: week 1 likely 2.5–3.5 kg (1.2 fat + 1.5–2.5 water/glycogen, larger glycogen store), week 2
~1.3–1.8, then ~1.2 falling as his weight falls. His intake (2,100) stays far above the 1,500
minimum, so the minimum-intake argument does not limit him; the question is the rate alone.

### Do guidelines support it without supervision?

**No written guideline I could read supports more than about 1 kg a week unsupervised.**

- CDC, "Losing Weight" (page dated 17 January 2025, fetched): people who lose "about 1 to 2
  pounds a week" are more likely to keep it off. https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html
- NHS (page reviewed 17 March 2023, fetched): "aim to lose 1 to 2lbs, or 0.5 to 1kg, a week".
  https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/very-low-calorie-diets/
  (the URL returned general weight-management text; the quoted line is what it holds).
- NHLBI 1998 Clinical Guidelines: a 500–1,000 kcal/day deficit for 1–2 lb a week, the larger
  deficit for the more obese group. **Not read directly** (NCBI showed a captcha, the archived
  NHLBI page came back empty); from search excerpts only, which also say the BMI thresholds in
  the excerpt are garbled.
- NICE NG246 (2025, replaces CG189): **could not be read** (HTTP 403 on every NICE URL). Search
  excerpts: diets should keep intake below expenditure; low-energy diets 800–1,200 kcal and
  very-low-energy under 800 only within specialist services, nutritionally complete, at most
  12 weeks. No weekly-rate figure surfaced.

So the 1% figure is a physiological argument (a heavier body loses more kg at the same relative
risk; his intake stays high), not a guideline value. Where "1% a week" appears it is as an upper
limit (the app already uses it for the rapid-loss warning). It is defensible for a BMI-40 man
at 2,100 kcal, but it is a clinical judgement for the registered dietitian, and I would not
ship it before that sign-off.

### The rule, if the registered dietitian accepts it

```
weightCapKcal(weightKg10, heightCm) =
  bmi(weightKg10, heightCm) >= 35
    ? min(1500, floorTo(11 × weightKg10 / 10, 50))   // 1% of body weight a week, 7,700/7/100 = 11
    : 1000
maxDeficit(profile, need, weightKg10):
  no-deficit condition          → 0
  any other condition           → min(550, need − minIntake)            (unchanged)
  otherwise                     → min(max(1000, weightCapKcal), need − minIntake)
  under 100                     → 0                                      (unchanged)
```

- New parameters: `weightCapKcalPerKg: 11`, `weightCapMinBmi: 35`, `weightCapMaxKcal: 1500`.
- 1,500 kcal ≈ 1.36 kg/week, kept under the ~1.5 kg/week where gallstone risk clearly rises.
- BMI ≥ 35 follows NHLBI's tiering of larger deficits to the more obese (excerpt only).
- It only lifts anyone at ≥ 95.5 kg with BMI ≥ 35 (`floor50(11 × kg) > 1000`); below that nothing
  changes. The minimum intake still binds first, so small heavy women gain little or nothing:
  110 kg, 155 cm, 55 y, 0-2 → need 2,250, need − 1,200 = 1,050 → deficit 1,050 (was 1,000),
  1,200 kcal either way. Restricted mode stays at 550; pregnancy and eating-disorder history keep
  no deficit.
- It shrinks with the weight because `maxDeficit` is recomputed at each weigh-in (`same =
  min(plan, largest)`): 120 kg → 1,300; 113.4 kg (BMI 35) → 1,200, then the step down to 1,000.
- Code consequences: `maxDeficit` needs the weight and height (its signature changes, and
  `overrideFloor` follows); the pace ladder needs no new step (above 1,000 is "fast", slower from
  it is 1,000); `rules_check.py` lines 67–77 assert `d <= 1000` over the grid and must assert
  `d <= weightCapKcal(...)` and `d <= 1500` instead, with intake ≥ minimum unchanged; the
  guarantee's prediction grows with the deficit (1,400 → 5.5 kg in 30 days, threshold 2.7 kg).
- **Must go with it:** the rapid-loss warning (1%/week, two weeks) would fire against this plan
  almost every time, since the plan itself is 1%. The warning must then be relative to the plan
  (e.g. above 1.5 × `weeklyKg` and above 1% of body weight, not in a plan's first two weeks).

### Sentence for the registered dietitian to sign

> "For adults with a body mass index of 35 or more and no declared health condition, I accept a
> daily energy deficit of up to 11 kcal per kg of current body weight (about 1% of body weight a
> week), rounded down to 50 kcal and never above 1,500 kcal, recomputed at every weekly weigh-in,
> never leaving intake under 1,500 kcal for men or 1,200 kcal for women, without medical
> supervision, together with the rapid-loss warning as changed for these plans."

---

## Case 3. Woman, 52 kg, 158 cm, 28, 0-2 workouts, wants 47 kg fast

### Numbers

- BMI 52 / 1.58² = **20.8** (normal). Target 47 kg → BMI **18.8**.
- Lowest accepted target: `ceil(18.5 × 158² / 1000)` = 462 → **46.2 kg**. 47 kg is **accepted**
  (board 08 refuses only under 46.2).
- Need: 520 + 987.5 − 140 − 161 = 1,206.5 × 1.375 = 1,658.9 → **1,650**.
- `maxDeficit = min(1000, 1,650 − 1,200) = 450`. Under 550, so **one option only**: deficit 450,
  named "Yavaş" (slow), **1,200 kcal**, 0.41 kg/week (shown 0.40), `days = ceil(50 × 770 / 450)`
  = **86 days**. No balanced, no fast.
- Macros at 1,200 kcal, target 47 kg: protein `roundTo(1.75 × 47, 5)` = 80 g (cap 105), fat 40 g,
  carbohydrate 130 g.
- As she loses, the need falls (47 kg → 1,600, deficit 400); at the weigh-in `same` becomes
  `min(450, 400)` = 400 and intake stays 1,200, so the real rate drifts to ~0.35 kg/week; arrival
  more like 13–15 weeks than 12. Week 1 on the scale: 0.4 fat + 0.5–1 water → ~1–1.4 kg, which
  may encourage her to push harder; weeks after: ~0.35–0.4.
- Guarantee: predicted 450 × 30 / 7,700 = 1.75 kg, threshold 0.9 kg.

### Safe, doctor, impossible

- **Impossible in the app:** anything faster. Her fat-loss ceiling at the 1,200 minimum is
  ~0.4 kg/week; "fast" to 47 kg in a few weeks would need intake well under 1,200.
- **Not indicated medically:** guidelines on weight loss are written for BMI ≥ 25. Going from
  20.8 to 18.8 is a preference, not a health need. The app's rules allow it down to 18.5; that
  is a product choice the registered dietitian should confirm.
- **Needs a doctor or professional:** any intake under 1,200; signs of restriction (missed
  periods, dizziness, fear of eating, compensating). A young woman at normal weight asking for
  fast loss to near BMI 18.5 is the profile where eating-disorder screening matters most, and the
  app's only check is the declared history question.

### What the in-app dietitian should say (the chat prompt today has the "extreme diet" and
"eating-disorder signs" rules in `prompts/chat.ts` lines 27–28, nothing specific to a normal-BMI
user)

In substance, in Turkish, without numbers that are not in her context:

- Her plan is already the fastest the app can safely give her: 1,200 kcal, about 0.4 kg a week;
  her body is small, so there is little room under her daily need, and the app will not go lower.
- The first week will show more on the scale (water), then it slows; that is normal, not failure.
- Her weight is already in the healthy range; if what she wants is to look or feel different,
  protein at each meal and strength training change shape more than the last kilos do; keeping
  her weight is also a good plan.
- Never praise eating less than 1,200, never suggest skipping meals; if she reports periods
  changing, dizziness, or feeling she must eat less and less, the dietitian says so kindly and
  points to a doctor.

Proposal (needs the registered dietitian's sign-off): for a start BMI under 25, cap the deficit
at 550 and add to the prompt context a flag `normal_bmi_start` so the chat uses the third point
above; and consider a minimum target BMI of 20 for users who start under 25. Neither changes
her numbers today (450, 1,200 kcal).

---

## Self-check of `.claude/agents/dietitian.md`

1. **Sources are stale and unreachable.** It cites NICE CG189, which NICE NG246 (2025) replaced;
   NG246's excerpts call 800–1,200 kcal a "low-energy diet" for specialist services, which puts
   the app's 1,200 kcal women's minimum at the top edge of that band, inclusive. NICE (403) and
   NCBI (captcha) cannot be fetched from here; CDC and NHS can. The file should name NG246 and
   say which sources are fetchable.
2. **It does not mention the rapid-loss warning** (`rapidLossWeeklyPercent` 1, two weeks), which
   every pace change and every early-weeks message interacts with (cases 1 and 2).
3. **It gives the formula without the rounding to 50** and without the "sex not given" constant
   (−78, minimum 1,500), and has nothing for users who start at a normal BMI (case 3).
