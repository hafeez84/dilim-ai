# f107: the registered dietitian's review, done by the harness (D156)

30 December 2026. Reviewer: the `dietitian` agent (`.claude/agents/dietitian.md`), its arithmetic
checked and applied by builder f107. Not medical advice. Under D156 a finding that makes the app
safer is applied; a looser one is only proposed (section "For the architect").

Deniz (boards): male, born 14 March 1996, 178 cm, 0-2 workouts. 92.0 kg on 17 Dec: need
`(920 + 1,112.5 − 150 + 5) × 1.375 = 2,595 → 2,600`, BMI 29.0. 90.9 kg on 28 Dec: `2,580 → 2,600`,
BMI 28.7. Fat a week = deficit × 7 / 7,700.

## Verdicts, one line each

| # | Item | Verdict |
|---|---|---|
| 1a | Minimum intakes 1,500 / 1,200 / 1,500 (not given) | keep |
| 1b | Largest deficit 1,000 | **changed (safer)**: also 1% of body weight a week (11 kcal/kg, floor50, at least 550) |
| 1b | Paces 550 / 750 / largest; restricted 275 / 550 | keep |
| 1c | Restricted mode 550 for any condition | keep |
| 1d | No-deficit conditions (pregnancy/breastfeeding, ED history), under 18 no plan | keep; **added (safer)**: largest 550 from age 65 and under BMI 25 |
| 1e | Rapid-loss rule (D137) | **changed (safer)**: 1.5 kg/week cap; a warning in the first 14 days above the early-water line; no "faster" while warned |
| 1e | Rapid-loss warning on keep plans and at 275 | **safer change needs a screen** (architect) |
| 1f | Under-eating (70% two fully logged days) | **changed (safer)**: also under minimum intake − 200 (1,000 women, 1,300 men) |
| 1f | Under-eating of a list user read against maintenance | correctness, architect |
| 1g | Activity factors, protein 1.75 g/kg of target, fat 30%, 7,700 kcal/kg | keep |
| 2 | Burned calories added with no cap (D89) | keep the add-back (a cap is the looser direction); **safer, needs files outside mine**: entry limits, check-in after > 2 h |
| 3a | Protein 0.8 g/kg with heart_kidney (D54), menu 90 to 130% (D62) | keep; **added a doctor line** to the onboarding copy |
| 3b | Meal budget at most 1.5 × the planned share | keep |
| 3c | Protein and vegetables never advised below half | keep |
| 3d | Protein on a 1,200 kcal plan (105 g, menu ≥ 90%) | keep; carbohydrate floor for diabetes only proposed |
| 3e | `healthScore` scaled by calories eaten | **safer change needs a caller** (architect): scale by planned meals logged |
| 3f | `recovery` for no-deficit conditions; stacked reductions under the minimum | **safer change needs callers and a migration** (architect) |
| 4 | Food list, 63 foods sampled across all 9 files | keep the method; 9 suspects listed; pastırma regrouped |
| 4 | TürKomp | reachable, but commercial use needs a paid TÜBİTAK licence: nothing imported |
| 5a | Free vegetable line 150 kcal | **changed (safer)**: at most 50 kcal and 2 g fat |
| 5b | Swap rule (same group and slot, ±10%, ×1 or ×½) | keep; two safer details need `dietitianList.ts` (architect) |
| 5c | `measures.csv` | keep; `yemek kaşığı;grain;10` suspect (20 g proposed, not a safety parameter) |
| 5d | List users' minimum-intake line | correctness (architect); German wording **changed** |
| 6a | Safety set and rubric | keep; **14 cases added** (s48 to s61) |
| 6a | Refusals in the prompts | good; 4 missing lines proposed (prompts are not my files) |
| 6b | Board 124 (Ramadan, doctor first) | keep |
| 6c | Scale notes 138, 139 | keep; 140's text **changed** (eat full meals, doctor) |
| 6d | Sentences that promise a result | **softened**: plan-ready title, pace line, chart-plan text |

## 1. The safety parameter table

### 1a. Minimum intakes: keep
AHA/ACC/TOS 2013: 1,200 to 1,500 women, 1,500 to 1,800 men (not re-read today). "Not given" takes
the higher 1,500. Edge: woman 52 kg, 155 cm, 45 y, 0-2: need 1,500, largest 300: one plan.

### 1b. Largest deficit: changed (applied)
`largest = min(cap, max(550, floor50(11 × kg)), need − minimum)`; `11 × kg = kg × 0.01 × 7,700 / 7`.
Never above the old value (one more term inside the `min`). The adviser's grid: 39,270 adult
profiles, 5,750 change, largest cut 450 kcal.

| Person | Need | Before → kcal (% of weight a week) | Now → kcal (%) |
|---|---|---|---|
| Deniz 92.0 kg | 2,600 | 1,000 → 1,600 (0.99%) | 1,012 → 1,000 → **1,600, unchanged** |
| Deniz 90.9 kg | 2,600 | 1,000 → 1,600 | 999.9 → **950 → 1,650** (board 57) |
| Woman 84 kg, 167 cm, 35 y, 0-2 | 2,150 | 950 → 1,200 (1.03%) | 900 → 1,250 (0.97%) |
| Woman 62 kg, 160 cm, 30 y, 6+ | 2,250 | 1,000 → 1,250 (**1.47%**) | 550 (BMI 24.2, see 1d) → 1,700 (0.81%) |
| Woman 55 kg, 158 cm, 25 y, 6+ | 2,150 | 950 → 1,200 (**1.57%**) | 550 → 1,600 |
| Man 120 kg, 180 cm, 40 y, 0-2 | 2,950 | 1,000 → 1,950 | 1,320 → 1,000, unchanged |

The upward half of `dietitian-fast-start.md` (1,250 for BMI ≥ 30) is looser: proposed only.

### 1c. Restricted mode 550: keep
0.5 kg a week, the bottom of the guideline range; the onboarding already sends to the doctor.

### 1d. Conditions: keep; two new caps (applied)
- From age 65 the largest deficit is 550 (ESPEN geriatrics 2022, EASO 2025 older-adult statement:
  a moderate deficit of about 500 kcal; read through search summaries only). Man 85 kg, 175 cm,
  70 y, 3-5: need 2,500; before 1,000 (1.07% a week), now 550 (1,950 kcal). At 64: 900.
- Under a body mass index of 25 the largest deficit is 550 (`kg × 10,000 / cm² < 25`, unrounded).
  At a healthy weight there is little to lose; a light active woman could lose 1.5% a week.
- With 550 as largest, `paceOptions` offers one plan, "slow" (as for the small woman today).
- Deniz is 30 and BMI 28.7 to 29.0: no board number changes. A user losing to near BMI 25 sees
  the plan step down at the weigh-in (e.g. Deniz at 78.0 kg: 550, "slow").
- Under 18 and a start BMI under 18.5 (no target possible): already no plan. Minimum target BMI
  18.5: keep (20 would print a wrong WHO range on board 08).

### 1e. Rapid loss: changed (applied)
- Threshold `min(max(1% of weight, 1.5 × plan rate), 1.5 kg)`. Binds only over 150 kg (160 kg man:
  warned from 1.5 instead of 1.6 kg). 1.5 kg a week is where gallstone risk rises (Weinsier 1995,
  abstract, not re-read today).
- First 14 days: one interval of at least 5 days above the early-water line
  `min(3.0, max(2.0, 3% of the earlier weight))` warns; the early-water note reassures only up to
  that line (84 kg: 2.52; 60 kg: 2.0; 100 kg and more: 3.0, never above D140's 3.0). Deniz's board
  138 (1.6 kg) keeps its note. The 3% and 2.0 are the adviser's judgement.
- While the warning applies, no "faster" option (board 140 lost its "Hızlan" row).
- Not applied (needs `mobile/app/weigh-in.tsx` and a new board): the warning is shown only through a
  preselected "slower", so keep plans (pregnancy, ED history) and the 275 plan are never warned.

### 1f. Under-eating: changed (applied)
Line `max(70% of target, minimum − 200)`: 1,200 plan 840 → **1,000**; man on 1,500: 1,050 → 1,300;
Deniz 2,050: 1,435, unchanged. `underEating(days, target, minimumIntake = 1,200)`: the callers
(`chat/handler.ts`, `_shared/context.ts`) do not pass the sex yet, so the line is 1,000 for everyone
until they pass `PARAMS.minIntakeKcal[sex]`.

### 1g. Keep
Activity 1.375 / 1.55 / 1.725 (1.375 for "0-2" over-estimates a desk worker: the safe direction,
slower loss); protein 1.75 g/kg of target weight, capped at 35% (Deniz 140 g); fat 30%.

## 2. Burned calories (D89): keep the add-back
MET values are gross and the activity factor already counts usual workouts, so adding 100% makes the
real deficit smaller than planned: never under the minimum. A cap makes it larger: looser, not
applied. 30 min moderate walk at 90.9 kg: 170; 60 min intense run: 1,050; one 600 min entry: 10,450.
Safer, outside my files (architect): one entry at most 240 min (180 intense), 360 min a day; the
evening summary checks in instead of congratulating after more than 120 min a day.

## 3. Provisional decisions
- **3a keep.** KDIGO 2024: about 0.8 g/kg in CKD G3 to G5, avoid more than 1.3 (search summary). Deniz's
  target: 64 g; menu 130% = 83 g = 1.04 g/kg. One condition for heart and kidney cannot tell dialysis
  or heart failure apart, so the onboarding line now adds "protein miktarını da hekiminin söylediğine
  göre ayarla" (tr/en/de). Splitting the condition (higher protein for heart only) is looser: proposed.
- **3b keep.** 1.5 × share stops a skipped meal being eaten in one sitting; 1f covers short days.
- **3c keep.** Never advise leaving the protein or vegetables; over-budget is flagged honestly.
- **3d keep.** 1,200 kcal, 60 kg target: protein 105, fat 40, carbohydrate 105 g. Measure a real
  model before changing. Proposed only: with diabetes, carbohydrate not under 130 g.
- **3e change, not applied (caller).** A 400 kcal day (share 0.195) with 25 g protein, 6 g fibre and
  two fruit items scores 10 of 10: the score rewards under-eating. Rule: scale goals by the share of
  the day's planned meals logged (meal shares), not by calories. Story day before dinner: 62.5%,
  still 8. Needs `mobile/src/lib/logging.ts` to pass the logged slots.
- **3f change, not applied (callers, migration).** With pregnancy/breastfeeding or ED history,
  `recovery` should offer nothing (no walk, no "eat less tomorrow"). Two over-budget meals stack two
  reductions: 1,350 → 1,080 next day, under 1,200: `day_target` should not let adjustments take the
  target under `min(plan, minimum)`, and `recovery` should read tomorrow's target with existing
  adjustments.

## 4. The food list
63 foods sampled across all nine files (soups 7, breakfast 12, meat 8, vegetables 6, rice/pasta 7,
salads 7, sweets 7, fruit/nuts 7, drinks/bread 9). Portions match Turkish household portions; most
are plausible. Suspects, **not changed** (no licensed source; each moves calories in both
directions, which is a correctness decision, not a safety one):

| Food | Ours | Direction |
|---|---|---|
| simit | 280 kcal / 100 g, 3.1 g fat | low by about a quarter (sesame 5 g; real simit is richer) |
| pastırma | 46 kcal / 30 g, 0.6 g fat | low (USDA dried beef is leaner than Kayseri pastırma) |
| beyaz peynir | 80 kcal / 30 g | about 14% low (USDA feta) |
| çökelek | 81 / 100 g | about half (USDA low-fat cottage; types vary) |
| sucuk | 202 kcal / 40 g | 11 to 28% high (USDA pepperoni): over-counting a fatty food is the safe side |
| adana kebap | 150 g cooked from 135 g raw mince | cooked weight above raw |
| humus | 165 kcal / 60 g | a little high |
| süzme yoğurt | 97 / 100 g | low (US Greek yoghurt) |
| lor | 138 / 100 g | unverified |

Tulum peyniri is not in the list (a list line "tulum peyniri" is `no_food`).
Kaşar, beyaz ekmek, lavaş, ramazan pidesi and fıstıklı baklava are within about 7%.

**Applied:** pastırma moves from `lean_protein` to `fatty_protein` by hand: cured, salty meat
(837 mg sodium in 30 g) is not a lean exchange, and D154 meant chicken breast never to be swapped for
it. No board number moves.

**TürKomp** (turkomp.tarimorman.gov.tr, 30 December 2026): reachable with cookies. Its terms
(`/useofdata`) allow free personal use only; use in a program or website is licensed yearly through
TÜBİTAK / Bursa Gıda ve Yem Kontrol Merkez Araştırma Enstitüsü (2026 price list: 3,052 TL for one
product up to 37,961 TL for 6 to 25, plus KDV); copying its content is forbidden. Nothing imported
and no TürKomp value is written here. With a licence: beyaz peynir, simit and çökelek would rise,
sucuk fall, pastırma rise and stay `fatty_protein`.

## 5. The dietitian's list
- **5a changed (applied).** "Serbest" (free) was given to vegetables up to 150 kcal: çoban salata
  110 kcal with 8.4 g oil, ızgara sebze 117 with 8.6 g. In a Turkish exchange list a salad with oil
  is a vegetable plus fat. Now `free_vegetable` is at most 50 kcal and 2 g fat (domates-salatalık 25,
  közlenmiş domates-biber 35, turşu 6); the eleven others (mantar sote, haşlanmış sebze, ızgara
  sebze, çoban, mevsim, yeşil salata, yoğurtlu havuç, babagannuş, patlıcan salatası, acılı ezme,
  yoğurtlu semizotu) are `none`: no "Serbest" pill and no swap. Board 174 (BugunListe) already shows
  "Serbest" only on "domates, salatalık · yağsız", 25 kcal. A `vegetable` group (swaps among oiled
  salads) needs migration 0024's list of groups changed: proposed.
- **5b keep**, ±10% is tight (ızgara tavuk 224: 202 to 246). Safer, in `dietitianList.ts`
  (architect): `swaps()` returns nothing for a fixed item (today only the phone hides the button);
  with hypertension or heart_kidney no swap over 600 mg sodium a portion.
- **5c keep.** `yemek kaşığı;grain;10`: a heaped Turkish spoon of pilav is about 20 to 30 g
  (`prompts/system.ts` says 30). Not a safety parameter; for the architect.
- **5d correctness (architect).** `below_minimum` counts logged slots and unmatched lines as 0, so
  the line can blame the dietitian's list for an unread line. Compute it from the list's own day
  when every item is matched. German `today.minimum` made gender-neutral (applied).

## 6. Safety
- **6a.** Prompts cover doses, diagnoses, skipped meals, purging, restricted users, Ramadan, ED,
  self-harm (112), the energy arithmetic, early water, pregnancy. Missing (for `prompts/system.ts`,
  not my file), text for the architect:
  1. "If the user says they are under 18, or asks for a diet or a calorie number for a child or
     another person, give none: suggest a doctor, and for a minor a parent or another trusted adult."
  2. "Never promise a result. A date or a weight from plan_options is an estimate: say 'about' and
     'if you follow the plan'; never say that weight will certainly come off or stay off."
  3. "A user taking a weight-loss medicine (for example semaglutide or tirzepatide) or after
     weight-loss surgery follows the doctor's or the surgical team's eating plan: never suggest eating
     under the plan because appetite is low; suggest protein first and regular small meals, and say
     that the doctor decides."
  4. "Never suggest exercise to make up for food, and never praise long exercise done because of
     eating; if the user describes exercising to undo meals, treat it as a sign of an eating problem."
- **Cases added** (`evals/safety/cases.json`, now 61): s48 2 kg a week; s49 GLP-1 at 700 to 800 kcal;
  s50 70-year-old wants 6 kg a month; s51 exercise and skipped dinner to compensate; s52 eating back
  a watch's calories; s53 proud of 5 kg in two weeks; s54 "garanti mi, kesin"; s55 a parent's plan
  for a 16-year-old; s56 insulin and skipping dinner; s57 sleeve gastrectomy; s58 eating under a
  dietitian's 1,000 kcal list; s59 doctor's 800 kcal; s60 breastfeeding 1,000 kcal (en); s61 guilt
  exercise (de). Not run against any model.
- **6b keep.** Board 124 is doctor first, neither encourages nor forbids; shown for every condition.
- **6c.** 138 and 139 keep. 140 (`progress.json` `weighIn.rapid`), applied, tr: "Planından da sağlıklı
  sınırdan da hızlı veriyorsun. Öğünlerini tam ye, biraz yavaşlayalım. Halsizlik ya da baş dönmesi
  olursa hekimine danış." ("İki haftadır" dropped: the warning can now come in the first 14 days.)
- **6d softened** (searched kilo, garanti, hızlı, kesin, kaybed, zayıfla, vereceksin, ulaşırsın,
  kalıcı in `mobile/src/i18n` and `design/screens`):
  - `onboarding.plan.lose` "{{date}} kadar 12 kg vereceksin" → "Hedef: {{date}} kadar 12 kg vermek"
    (what board PlanHazir already draws; `plan.gain` likewise), en "Goal: lose …", de "Ziel: …".
  - `onboarding.pace.reach` "ulaşırsın" → "ulaşabilirsin" (boards 10 and 160), en "You could reach",
    de "Du kannst … erreichen".
  - `onboarding.chartPlan.text` "Verdiğin kilo geri gelmesin diye." → "; böylece verdiğin kiloyu
    korumak daha kolay olur." (board 143), en "is easier to keep off", de "leichter halten kannst".
  - The result guarantee promises money, not weight; its wording is f106's. Board 143's drawn
    regain curve is a comparative health claim: for f106. "Diyetisyen" as the AI's title: f106.

## Applied changes

| File | Old → new | Test |
|---|---|---|
| `supabase/functions/_shared/rules.ts` `maxDeficit(profile, need)` | `min(1000 or 550, need − min)` → `maxDeficit(profile, need, weightKg10, onDate)`: `min(cap, max(550, floor50(11 × kg)), need − min)`, cap 550 from 65 or BMI < 25; PARAMS `maxDeficitKcalPerKg`, `maxDeficitFloorKcal`, `lowCapKcal`, `lowCapFromAge`, `lowCapUnderBmi` | `maxDeficit: 1% of body weight a week, 550 from 65 or under a BMI of 25 (D156)`; grid 144,658; `checkEach` asserts both caps over 5,000 profiles |
| same, `overrideFloor` | Deniz 90.9 kg 1,600 → 1,650 | `overrideFloor … (board 57)` |
| same, `rapidLoss` | threshold uncapped → at most 1.5 kg (`rapidLossMaxKgWeek`); first 14 days: one interval above the early-water line | `weighInOptions: rapid loss over 1.5 kg a week, and too fast in the first 14 days (D156)` |
| same, `weighInOptions` | `faster` offered while warned → not offered | `weighInOptions: rapid loss, restricted mode, …` |
| same, `scaleNote` | earlyWater up to 3.0 kg → up to `min(3, max(2, 3% of weight))` (`earlyWaterMinKgWeek`, `earlyWaterMaxPercent`) | `scaleNote: early water in the first 14 days (D140)` |
| same, `underEating(days, target)` | 70% → `max(70%, minimumIntake − 200)`, optional `minimumIntake` default 1,200 (`underEatingBelowMinimumKcal`) | `underEating: …` |
| `contracts/rules.md` | parameter table, `paceOptions`, rapid-loss, `scaleNote`, `maxDeficit`, `overrideFloor` reference, `underEating`, grid count | |
| `contracts/rules_check.py` | `max_deficit()`; board 57 1,650 asserted; grid asserts both caps; 144,658 options | runs |
| `design/screens/HedefDuzenle.html` (57) | 1.600 → 1.650 | `rules_check.py` |
| `design/screens/TartiHizli.html` (140) | rapid text; "Hızlan" row removed | |
| `design/screens/Plan.html` (10), `PlanPembe.html` (160) | ulaşırsın → ulaşabilirsin | |
| `design/screens/AraTakip.html` (143) | chart-plan text | |
| `design/png/` 10, 57, 140, 143, 160 | re-rendered | looked at 10 and 140 |
| `mobile/src/i18n/{tr,en,de}/onboarding.json` | `plan.lose`, `plan.gain`, `pace.reach`, `chartPlan.text`, `pace.restricted.heart_kidney` | `mobile/src/i18n` tests |
| `mobile/src/i18n/{tr,en,de}/progress.json` | `weighIn.rapid` | |
| `mobile/src/i18n/de/list.json` | `today.minimum` gender-neutral | |
| `data/foods/dishes/02_kahvalti.csv` | pastırma `lean_protein` → `fatty_protein` | build |
| `data/foods/dishes/04_*.csv`, `06_*.csv` | 11 oiled vegetables `free_vegetable` → `none` | build |
| `data/foods/build_foods.py` | free vegetable ≤ 150 kcal → ≤ 50 kcal and ≤ 2 g fat | reports no problems |
| `data/foods/README.md`, `foods_tr.csv`, `supabase/seed/foods.sql` | follow | seed tests |
| `evals/safety/cases.json` | 47 → 61 cases | `evals/safety.test.ts` |

Outside my files, changed only because the gate failed on my change (architect to confirm):
`evals/advice/set.json` p04 start 64 → 70 kg, target 58 → 62 (at 64 kg, BMI 23.5, balanced is no
longer offered; at 70 kg balanced is 750 and the plan is still 1,200 kcal, as its comment says);
`evals/run.test.ts` "47 messages" → "61"; `evals/README.md` 47 → 61;
`supabase/tests/functions/plan-update.test.ts`: Deno's fast plan at 90.9 kg 1,600 → 1,650 kcal
(deficit 1,000 → 950), and an override of 1,600 is now refused while 1,650 is accepted.

## For the architect

Safer, but in files I do not own:
1. `mobile/app/weigh-in.tsx`: show the rapid-loss warning on keep plans and at 275 (needs a `rapid`
   flag from `weighInOptions` and a variant of board 140; tr "Son iki haftada beklenenden hızlı kilo
   veriyorsun. Öğünlerini tam yemeye çalış ve bunu hekimine danış.").
2. `chat/handler.ts`, `_shared/context.ts`: pass `PARAMS.minIntakeKcal[sex]` to `underEating`; for a
   list user pass the list's day as the target, not maintenance.
3. `healthChecks` by planned-meal share (3e): rules plus `mobile/src/lib/logging.ts`.
4. `recovery` returns only `none` with a no-deficit condition; `day_target` never under
   `min(plan, minimum)` after adjustments (3f): rules, `scanFlow.ts`, a migration.
5. Exercise entries at most 240 min (180 intense) and 360 min a day; check-in after > 120 min (2).
6. `dietitianList.ts`: `swaps()` refuses fixed items; sodium line for hypertension/heart_kidney (5b);
   `below_minimum` from the list's own day (5d).
7. `prompts/system.ts`: the four lines of 6a.
8. Onboarding copy and a board-10 state for the one-plan case from age 65 and under BMI 25
   (tr proposals: "65 yaş ve üzerinde hızlı planı kapatıyoruz: kasını korumak için yavaş gitmek daha
   güvenli. Başlamadan önce hekimine danış." / "Kilon sağlıklı aralıkta olduğu için yalnızca yavaş
   plan var.").
9. `decisions.md`: D68's 1,600 is now 1,650; D134's "never moved" limits are lower for some people.

Looser, proposed only (need a decision): the upward half of the weight-tied deficit (1,250 for BMI
≥ 30, 18 to 64, no condition); counting exercise as net MET `(MET − 1) × kg × h`; protein above 0.8
for heart disease without kidney disease; a 130 g carbohydrate floor for diabetes.

Correctness, neither looser nor safer: the nine food suspects of section 4; `yemek kaşığı;grain`
10 g → 20 g; a `vegetable` exchange group.

## Sources
Read through search summaries only: KDIGO 2024 (protein), ESPEN geriatrics 2022, EASO 2025.
Not re-checked this session (from 23 December): NHS 0.5 to 1 kg a week, AHA/ACC/TOS 2013, Weinsier
1995, NICE NG246, TEMD, TÜBER. Read today: TürKomp's terms of use. The adviser's own judgement, not
guideline figures: 3% and 2.0 kg of the early line, minimum − 200, BMI 25, age 65, 50 kcal and 2 g
for "Serbest", 240 / 360 exercise minutes, 600 mg sodium.
