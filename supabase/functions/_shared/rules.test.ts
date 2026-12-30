// Golden and property tests of the rules module.
// The first block ports every assertion of specs/001-ai-dietitian-app/contracts/rules_check.py,
// in its order (line numbers refer to that file). The second block covers what rules_check.py does
// not implement, from the reference values of contracts/rules.md and the boards. The last block
// proves the safety limits over generated inputs.
import { assert, assertEquals } from "@std/assert";
import {
  addDays,
  adherence,
  aheadKg,
  bmi,
  chooseRamadanSlot,
  chooseSlot,
  dayLogs,
  dayPlan,
  daysBetween,
  energyNeed,
  exerciseKcal,
  fitPlate,
  guarantee,
  guaranteeStart,
  healthChecks,
  healthScore,
  macros,
  maxDeficit,
  mealBudget,
  minimumTargetKg10,
  minutesOf,
  mondayOf,
  openRamadanSlots,
  openSlots,
  overrideFloor,
  paceForDeficit,
  paceOptions,
  PARAMS,
  planLine,
  RAMADAN_DAY,
  ramadanMealTimes,
  recordedOnTime,
  recovery,
  roundTo,
  scaleNote,
  season,
  servedIn,
  streak,
  themeFor,
  underEating,
  validateAdvice,
  waterGoal,
  weighInOptions,
} from "./rules.ts";
import type {
  FoodCategory,
  Goal,
  HealthCondition,
  IsoDate,
  MealSlot,
  Pace,
  Plan,
  PlanOption,
  PlateItem,
  Profile,
  Sex,
  WeighIn,
  Workouts,
} from "./rules.ts";

const START = "2026-12-17"; // the reference user signs up
const STORY = "2026-12-28"; // the story day of the boards
const DENIZ: Profile = {
  sex: "male",
  birthDate: "1996-03-14",
  heightCm: 178,
  workouts: "0-2",
  goal: "lose",
  healthConditions: [],
};
const DENIZ_PLAN: Plan = {
  startDate: START,
  startWeightKg10: 920,
  targetWeightKg10: 800,
  deficitKcal: 550,
};
const SEXES: readonly Sex[] = ["male", "female", "unspecified"];
const WORKOUTS: readonly Workouts[] = ["0-2", "3-5", "6+"];

const row = (o: PlanOption | undefined) =>
  o && [o.pace, o.deficitKcal, o.days, o.kcal, o.targetDate, o.weeklyKg, o.recommended];

// ---------------------------------------------------------------- rules_check.py, line by line

Deno.test("rules_check 35-39: energy need and the three paces of the reference user", () => {
  assertEquals(energyNeed(DENIZ, 920, START), 2600);
  assertEquals(paceOptions(DENIZ, 920, 800, START).map(row), [
    ["fast", 1000, 93, 1600, "2027-03-20", 0.9, false],
    ["balanced", 750, 124, 1850, "2027-04-20", 0.7, true],
    ["slow", 550, 168, 2050, "2027-06-03", 0.5, false],
  ]);
});

Deno.test("rules_check 40-41: macros and body mass index", () => {
  assertEquals(macros(2050, 80), { protein: 140, carbs: 220, fat: 68 });
  assertEquals(bmi(920, 178), 29.0);
  assertEquals(bmi(800, 178), 25.2);
});

Deno.test("rules_check 42-43: day plan and the dinner budget", () => {
  assertEquals(dayPlan(2050, false), {
    breakfast: 480,
    lunch: 620,
    snack: 180,
    dinner: 650,
    evening_snack: 120,
  });
  assertEquals(mealBudget(2050, 1280, ["dinner", "evening_snack"], "dinner"), 650);
  assertEquals(mealBudget(2050, 1280 + 650, ["evening_snack"], "evening_snack"), 120);
});

const PLATE: PlateItem[] = [
  { kcal: 380, category: "protein" }, // Adana kebap
  { kcal: 190, category: "grain" }, // bulgur pilavı
  { kcal: 170, category: "bread" }, // lavaş
  { kcal: 75, category: "dairy" }, // ayran
  { kcal: 35, category: "vegetable" }, // közlenmiş sebze
];

Deno.test("rules_check 44-48: plate advice, logging both ways and recovery", () => {
  const fit = fitPlate(PLATE, 650);
  assertEquals(fit, { fractions: [1, 0.5, 0, 1, 1], advisedKcal: 585, overBudgetMinimum: false });
  const plateKcal = PLATE.reduce((sum, item) => sum + item.kcal, 0);
  assertEquals([plateKcal, 1280 + fit.advisedKcal, 2050 - 1280 - fit.advisedKcal], [
    850,
    1865,
    185,
  ]);
  const over = 1280 + plateKcal - 2050;
  assertEquals(over, 80);
  const r = recovery(over, 2050, 909, PARAMS.minIntakeKcal.male);
  assertEquals(r, { walkMinutes: 20, tomorrowDelta: [-80], none: true });
  assertEquals(2050 + (r.tomorrowDelta[0] ?? 0), 1970);
});

Deno.test("rules_check 49-51: weekly weigh-in on the story day", () => {
  assertEquals(energyNeed(DENIZ, 909, STORY), 2600);
  const w = weighInOptions(DENIZ_PLAN, DENIZ, 909, STORY);
  assertEquals([w.same, w.faster, w.slower].map(row), [
    ["slow", 550, 153, 2050, "2027-05-30", 0.5, true],
    ["balanced", 750, 112, 1850, "2027-04-19", 0.7, false],
    ["slow", 275, 306, 2325, "2027-10-30", 0.25, false],
  ]);
});

Deno.test("rules_check 52-55: plan line, exercise, Ramadan day plan, adherence", () => {
  assertEquals(planLine(DENIZ_PLAN, STORY), 91.2);
  assertEquals(aheadKg(DENIZ_PLAN, 909, STORY), 0.3);
  assertEquals(exerciseKcal("walk", "moderate", 30, 909), 170);
  assertEquals(dayPlan(2050, true), { iftar: 900, evening_snack: 350, sahur: 800 });
  const week = [
    ...Array(18).fill({ eatenKcal: 525, advisedKcal: 500, budgetKcal: 650 }), // 5% over: on plan
    ...Array(5).fill({ eatenKcal: 600, advisedKcal: null, budgetKcal: 600 }), // no advice, at budget
    ...Array(2).fill({ eatenKcal: 526, advisedKcal: 500, budgetKcal: 650 }), // above tolerance
    { eatenKcal: 610, advisedKcal: null, budgetKcal: 600 }, // above budget
    ...Array(2).fill({ eatenKcal: null, advisedKcal: null, budgetKcal: 600 }), // not logged
  ];
  assertEquals(adherence(week), { onPlan: 23, planned: 28, percent: 82 });
});

// Days of the guarantee period of the reference user: day n is addDays(START, n - 1).
const day = (n: number) => addDays(START, n - 1);
const logged = (days: number[]) => days.map((n) => ({ date: day(n), plannedMeals: 3 }));
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

Deno.test("rules_check 56-57: result guarantee on the story day (board 110)", () => {
  const weighIns: WeighIn[] = [
    { date: START, weightKg10: 920 },
    { date: "2026-12-21", weightKg10: 915 },
    { date: STORY, weightKg10: 909 },
  ];
  const days = [{ date: START, plannedMeals: 1 }, ...logged(range(2, 12))];
  assertEquals(guarantee(DENIZ_PLAN, START, 920, days, weighIns, STORY), {
    status: "running",
    day: 12,
    loggedDays: 11,
    weeksWeighed: 2,
    changeKg: 1.1,
    predictedKg: 2.1,
    thresholdKg: 1.1,
    onTrack: true,
    claimOpensInDays: 18,
    claimDaysLeft: 15,
  });
});

Deno.test("rules_check 59-63: gain (board 87), keep (board 89), target reached (board 93)", () => {
  const gain: Profile = {
    sex: "female",
    birthDate: "2000-05-05",
    heightCm: 165,
    workouts: "0-2",
    goal: "gain",
    healthConditions: [],
  };
  assertEquals(energyNeed(gain, 580, START), 1800);
  assertEquals(paceOptions(gain, 580, 640, START).map(row), [
    ["balanced", -550, 84, 2350, "2027-03-11", 0.5, true],
    ["slow", -275, 168, 2075, "2027-06-03", 0.25, false],
  ]);
  assertEquals(paceOptions({ ...DENIZ, goal: "keep" }, 920, null, START).map(row), [
    ["keep", 0, null, 2600, null, null, true],
  ]);
  assertEquals(macros(2600, 92), { protein: 160, carbs: 295, fat: 87 });
  const reached = "2027-05-31";
  assertEquals(daysBetween(START, reached), 165);
  assertEquals(energyNeed(DENIZ, 800, reached), 2400);
  assertEquals(macros(2400, 80), { protein: 140, carbs: 280, fat: 80 });
  const w = weighInOptions(DENIZ_PLAN, DENIZ, 800, reached);
  assertEquals([w.same, w.faster, w.slower].map(row), [
    ["keep", 0, null, 2400, null, null, true],
    undefined,
    undefined,
  ]);
});

Deno.test("rules_check: safety limits over its grid of 144,658 plan options", () => {
  let n = 0;
  for (const sex of SEXES) {
    const min = PARAMS.minIntakeKcal[sex];
    for (let cm = 140; cm <= 210; cm += 5) {
      for (let kg10 = 400; kg10 <= 2000; kg10 += 25) {
        for (const workouts of WORKOUTS) {
          for (const year of [1940, 1960, 1980, 2000, 2008]) {
            const p: Profile = {
              sex,
              birthDate: `${year}-06-01`,
              heightCm: cm,
              workouts,
              goal: "lose",
              healthConditions: [],
            };
            const t = energyNeed(p, kg10, START);
            const md = maxDeficit(p, t, kg10, START);
            const low = year <= 1960 || kg10 * 1000 < 25 * cm * cm; // D156: from 65, under BMI 25
            for (const d of [md, 750, 550, 275]) {
              if (0 < d && d <= md) {
                assert(t - d >= min && d <= 1000 && d <= Math.max(550, 11 * kg10 / 10));
                assert(d <= 550 || !low);
                n += 1;
              }
            }
            // the module's own options for the same profile, losing down to the lowest target
            checkOptions(p, kg10, minimumTargetKg10(cm), START);
          }
        }
      }
    }
  }
  assertEquals(n, 144658);
  const oldest = { birthDate: "1940-06-01", heightCm: 140, workouts: "0-2" } as const;
  const needs = SEXES.map((sex) => energyNeed({ ...oldest, sex }, 400, START));
  assertEquals(Math.min(...needs), 950); // "lowest TDEE in grid"
});

// ------------------------------------------------------- functions rules_check.py does not cover

Deno.test("rounding is half up and gives clean decimals", () => {
  assertEquals([roundTo(2.5, 1), roundTo(645, 10), roundTo(0.9090909, 0.05)], [3, 650, 0.9]);
  assertEquals([roundTo(1.0714, 0.1), roundTo(2595.3125, 50)], [1.1, 2600]);
});

Deno.test("paceOptions: restricted mode (board 84), no deficit (board 85), small needs", () => {
  const hypertension: Profile = { ...DENIZ, healthConditions: ["hypertension"] };
  assertEquals(paceOptions(hypertension, 920, 800, START).map(row), [
    ["balanced", 550, 168, 2050, "2027-06-03", 0.5, true],
    ["slow", 275, 336, 2325, "2027-11-18", 0.25, false],
  ]);
  for (const condition of ["pregnancy_breastfeeding", "eating_disorder_history"] as const) {
    const p: Profile = { ...DENIZ, sex: "female", healthConditions: ["diabetes", condition] };
    assertEquals(paceOptions(p, 700, 600, START).map(row), [
      ["keep", 0, null, energyNeed(p, 700, START), null, null, true],
    ]);
  }
  // need 1,450: the largest deficit allowed is 250, under the slow pace, so it is the only option
  const small: Profile = {
    sex: "female",
    birthDate: "1956-06-01",
    heightCm: 150,
    workouts: "0-2",
    goal: "lose",
    healthConditions: [],
  };
  assertEquals(energyNeed(small, 620, START), 1450);
  assertEquals(paceOptions(small, 620, 550, START).map(row), [
    ["slow", 250, 216, 1200, "2027-07-21", 0.25, true],
  ]);
  // need 1,250: a deficit under 100 is no plan, the weight is kept
  assertEquals(energyNeed(small, 480, START), 1250);
  assertEquals(paceOptions(small, 480, 450, START).map(row), [
    ["keep", 0, null, 1250, null, null, true],
  ]);
  // a need of 1,500 allows 300, under the slow pace: it is the only option
  assertEquals(paceOptions({ ...small, birthDate: "1966-06-01" }, 600, 500, START).map(row), [
    ["slow", 300, 257, 1200, "2027-08-31", 0.25, true],
  ]);
  // already at or under the target: keep
  assertEquals(paceOptions(DENIZ, 800, 800, START).map((o) => o.pace), ["keep"]);
  assertEquals(paceOptions({ ...DENIZ, goal: "gain" }, 800, 790, START).map((o) => o.pace), [
    "keep",
  ]);
});

Deno.test("paceOptions: the largest deficit at the edges of the paces (D134)", () => {
  // a man of 170 cm, 70.0 kg as the target; the minimum intake of 1,500 sets the largest deficit
  const man = (birthYear: number): Profile => ({
    sex: "male",
    birthDate: `${birthYear}-06-01`,
    heightCm: 170,
    workouts: "0-2",
    goal: "lose",
    healthConditions: [],
  });
  const at = (birthYear: number, kg10: number) => paceOptions(man(birthYear), kg10, 700, START);
  // need 2,000 allows 500, under the slow pace: the only option
  assertEquals(at(1946, 770).map(row), [["slow", 500, 108, 1500, "2027-04-04", 0.45, true]]);
  // need 2,050 allows 550: the slow pace alone
  assertEquals(at(1946, 810).map(row), [["slow", 550, 154, 1500, "2027-05-20", 0.5, true]]);
  // need 2,200 allows 700, between slow and balanced: offered as balanced beside slow (a man of
  // 36: from 65 the largest deficit is 550, D156)
  assertEquals(at(1989, 730).map(row), [
    ["balanced", 700, 33, 1500, "2027-01-19", 0.65, true],
    ["slow", 550, 42, 1650, "2027-01-28", 0.5, false],
  ]);
  // need 2,250 allows 750: balanced and slow, no fast
  assertEquals(at(1966, 860).map(row), [
    ["balanced", 750, 165, 1500, "2027-05-31", 0.7, true],
    ["slow", 550, 224, 1700, "2027-07-29", 0.5, false],
  ]);
  // need 2,300 allows 800: all three
  assertEquals(at(1966, 890).map(row), [
    ["fast", 800, 183, 1500, "2027-06-18", 0.75, false],
    ["balanced", 750, 196, 1550, "2027-07-01", 0.7, true],
    ["slow", 550, 266, 1750, "2027-09-09", 0.5, false],
  ]);
  // restricted mode keeps 550 and 275 with their old names; 250 allowed is the only option
  const restricted = { ...man(1966), healthConditions: ["diabetes"] } as Profile;
  assertEquals(paceOptions(restricted, 890, 700, START).map((o) => [o.pace, o.deficitKcal]), [
    ["balanced", 550],
    ["slow", 275],
  ]);
  const small: Profile = {
    sex: "female",
    birthDate: "1956-06-01",
    heightCm: 150,
    workouts: "0-2",
    goal: "lose",
    healthConditions: ["thyroid"],
  };
  assertEquals(paceOptions(small, 620, 550, START).map((o) => [o.pace, o.deficitKcal]), [
    ["slow", 250],
  ]);
});

Deno.test("maxDeficit: 1,000, 550 in restricted mode, none, or what the minimum intake leaves", () => {
  assertEquals(maxDeficit(DENIZ, 2600, 920, START), 1000); // 2,600 − 1,500 leaves more than 1,000
  assertEquals(maxDeficit({ ...DENIZ, healthConditions: ["hypertension"] }, 2600, 920, START), 550);
  for (const condition of ["pregnancy_breastfeeding", "eating_disorder_history"] as const) {
    assertEquals(maxDeficit({ ...DENIZ, healthConditions: [condition] }, 2600, 920, START), 0);
  }
  // the minimum intake binds: a woman needing 1,450 may go down to 1,200, so 250; a man needing
  // 2,000 to 1,500, so 500; under 100 is no deficit at all (100 kg, 160 cm: no other limit binds)
  const heavy = { birthDate: "1996-03-14", heightCm: 160, healthConditions: [] };
  assertEquals(maxDeficit({ ...heavy, sex: "female" }, 1450, 1000, START), 250);
  assertEquals(maxDeficit({ ...heavy, sex: "male" }, 2000, 1000, START), 500);
  assertEquals(maxDeficit({ ...heavy, sex: "female" }, 1250, 1000, START), 0);
});

Deno.test("maxDeficit: 1% of body weight a week, 550 from 65 or under a BMI of 25 (D156)", () => {
  // 11 kcal per kg, rounded down to 50: 11 × 92.0 = 1,012 → 1,000; 11 × 90.9 = 999.9 → 950
  assertEquals(maxDeficit(DENIZ, 2600, 909, STORY), 950);
  // a woman of 70 kg, 160 cm (BMI 27.3), 6+ workouts: need 2,400; 11 × 70 = 770 → 750
  const woman = {
    sex: "female",
    birthDate: "1996-03-14",
    heightCm: 160,
    workouts: "6+",
    healthConditions: [],
  } as const;
  assertEquals(energyNeed(woman, 700, START), 2400);
  assertEquals(maxDeficit(woman, 2400, 700, START), 750);
  // at 62 kg (BMI 24.2) only 550, whatever her need: today it was 1,000 (1.5% a week)
  assertEquals(maxDeficit(woman, 2250, 620, START), 550);
  assertEquals(maxDeficit(woman, 2250, 639, START), 550); // BMI 24.96
  assertEquals(maxDeficit(woman, 2250, 640, START), 700); // BMI 25.0 is not under 25: 704 → 700
  // a man of 70 at 85 kg and 175 cm (BMI 27.8), 3-5 workouts: need 2,500, but 550 from 65
  const older = { ...DENIZ, birthDate: "1956-06-01", heightCm: 175, workouts: "3-5" } as const;
  assertEquals(energyNeed(older, 850, START), 2500);
  assertEquals(maxDeficit(older, 2500, 850, START), 550);
  assertEquals(maxDeficit({ ...older, birthDate: "1962-01-01" }, 2500, 850, START), 900); // 64
  // under 50 kg the floor of 550 keeps the slow plan, where the minimum intake allows it
  const light = { ...woman, heightCm: 140 };
  assertEquals(maxDeficit(light, 2000, 490, START), 550); // BMI 25.0: 11 × 49 = 539, floor 550
});

Deno.test("overrideFloor: the energy need minus the largest deficit (board 57)", () => {
  // the reference user on the story day: 2,600 − 950 = 1,650 (D156: 11 × 90.9 = 999.9 → 950)
  assertEquals(overrideFloor(DENIZ, 909, STORY), 1650);
  assertEquals(overrideFloor({ ...DENIZ, healthConditions: ["diabetes"] }, 909, STORY), 2050);
  assertEquals(
    overrideFloor({ ...DENIZ, healthConditions: ["pregnancy_breastfeeding"] }, 909, STORY),
    2600,
  );
  const small: Profile = {
    sex: "female",
    birthDate: "1956-06-01",
    heightCm: 150,
    workouts: "0-2",
    goal: "lose",
    healthConditions: [],
  };
  assertEquals(overrideFloor(small, 620, START), 1200); // need 1,450: the minimum intake binds
  // need 1,150 is under the minimum intake: no deficit is allowed, and the need itself is the floor
  // (the minimum intake applies to plans with a deficit)
  assertEquals(energyNeed(small, 410, START), 1150);
  assertEquals(overrideFloor(small, 410, START), 1150);
});

Deno.test("paceOptions: nothing under 18 or under the lowest target weight", () => {
  assertEquals(minimumTargetKg10(178), 587);
  assert(bmi(587, 178) >= 18.5);
  assertEquals(paceOptions(DENIZ, 920, 586, START), []);
  assertEquals(paceOptions(DENIZ, 920, 587, START).length, 3);
  assertEquals(paceOptions({ ...DENIZ, birthDate: "2008-12-18" }, 920, 800, START), []); // 17
  assertEquals(paceOptions({ ...DENIZ, birthDate: "2008-12-17" }, 920, 800, START).length, 3);
  const thin: Profile = { ...DENIZ, goal: "gain" };
  assertEquals(paceOptions(thin, 500, 560, START), []); // gaining to a target still under 18.5
});

Deno.test("paceOptions: a target under 1 kg away keeps the weight; exactly 1 kg gets paces", () => {
  assertEquals(paceOptions(DENIZ, 920, 911, START).map(row), [
    ["keep", 0, null, 2600, null, null, true],
  ]);
  assertEquals(paceOptions(DENIZ, 920, 910, START).map(row), [
    ["fast", 1000, 8, 1600, "2026-12-25", 0.9, false],
    ["balanced", 750, 11, 1850, "2026-12-28", 0.7, true],
    ["slow", 550, 14, 2050, "2026-12-31", 0.5, false],
  ]);
  const gain: Profile = { ...DENIZ, sex: "female", birthDate: "2000-05-05", heightCm: 165 };
  const gaining: Profile = { ...gain, goal: "gain" };
  assertEquals(paceOptions(gaining, 580, 589, START).map(row), [
    ["keep", 0, null, 1800, null, null, true],
  ]);
  assertEquals(paceOptions(gaining, 580, 590, START).map(row), [
    ["balanced", -550, 14, 2350, "2026-12-31", 0.5, true],
    ["slow", -275, 28, 2075, "2027-01-14", 0.25, false],
  ]);
  // only at sign-up: a plan in progress runs until the target is reached
  const w = weighInOptions(DENIZ_PLAN, DENIZ, 805, STORY);
  assertEquals([w.same.deficitKcal, w.same.days, w.faster?.deficitKcal, w.slower?.deficitKcal], [
    550,
    7,
    750,
    275,
  ]);
});

Deno.test("macros: protein is capped at 35% of calories", () => {
  // 1.75 g × 120 kg = 210 g would be 840 of 1,600 kcal; the cap is 140 g (560 kcal)
  assertEquals(macros(1600, 120), { protein: 140, carbs: 140, fat: 53 });
});

Deno.test("macros: 0.8 g of protein per kg with heart or kidney disease (D54)", () => {
  // 0.8 × 80 = 64 → 65 g; carbohydrate takes the difference: (2,050 − 260 − 612) / 4 = 294.5 → 295
  assertEquals(macros(2050, 80, ["heart_kidney"]), { protein: 65, carbs: 295, fat: 68 });
  assertEquals(macros(2050, 80, ["heart_kidney", "diabetes"]).protein, 65);
  // other conditions keep 1.75 g per kg, and no conditions is the reference
  assertEquals(macros(2050, 80, ["diabetes", "hypertension"]), macros(2050, 80));
  assertEquals(macros(2050, 80, []), { protein: 140, carbs: 220, fat: 68 });
});

Deno.test("weighInOptions: rapid loss, restricted mode, a deficit no longer allowed", () => {
  const plan: Plan = { ...DENIZ_PLAN, startDate: "2026-12-07", startWeightKg10: 1000 };
  const history: WeighIn[] = [
    { date: "2026-12-14", weightKg10: 1000 },
    { date: "2026-12-21", weightKg10: 985 }, // 1.5% in a week
  ];
  const rapid = weighInOptions(plan, DENIZ, 970, STORY, history, "2026-11-30"); // 1.52% in a week
  assertEquals([rapid.same?.recommended, rapid.slower?.recommended], [false, true]);
  assertEquals(rapid.faster, undefined); // D156: no faster pace on the screen that says too fast
  const calm = weighInOptions(DENIZ_PLAN, DENIZ, 909, STORY, [
    { date: START, weightKg10: 920 },
    { date: "2026-12-21", weightKg10: 915 },
  ]);
  assertEquals([calm.same?.recommended, calm.slower?.recommended], [true, false]);
  const restricted = weighInOptions(
    DENIZ_PLAN,
    { ...DENIZ, healthConditions: ["thyroid"] },
    909,
    STORY,
  );
  assertEquals([restricted.same?.deficitKcal, restricted.faster, restricted.slower?.deficitKcal], [
    550,
    undefined,
    275,
  ]);
  // a fast plan after losing weight: the need fell to 2,400, so 1,000 would break the minimum; at
  // 80.0 kg 1% a week is 11 × 80 = 880 → 850; at 78.0 kg the BMI is 24.6, under 25: 550 (D156)
  const fast: Plan = { ...DENIZ_PLAN, targetWeightKg10: 700, deficitKcal: 1000 };
  const w80 = weighInOptions(fast, DENIZ, 800, "2027-02-01");
  assertEquals([w80.same?.deficitKcal, w80.faster, w80.slower?.deficitKcal], [850, undefined, 750]);
  const w = weighInOptions(fast, DENIZ, 780, "2027-02-01");
  assertEquals([w.same, w.faster, w.slower].map(row), [
    ["slow", 550, 112, 1850, "2027-05-24", 0.5, true],
    undefined,
    ["slow", 275, 224, 2125, "2027-09-13", 0.25, false],
  ]);
  // gain moves along the gain paces
  const gainPlan: Plan = {
    startDate: START,
    startWeightKg10: 580,
    targetWeightKg10: 640,
    deficitKcal: -275,
  };
  const g = weighInOptions(gainPlan, { ...DENIZ, goal: "gain" }, 590, STORY);
  assertEquals([g.same?.deficitKcal, g.faster?.deficitKcal, g.slower], [-275, -550, undefined]);
});

// D137, rules.md "The rapid-loss warning": a woman on a plan of 950 kcal a day (0.864 kg a week;
// 1.5 times is 1.295 kg), dieting since day 0.
const WOMAN: Profile = {
  sex: "female",
  birthDate: "1996-03-14",
  heightCm: 167,
  workouts: "0-2",
  goal: "lose",
  healthConditions: [],
};
const DAY0 = "2026-10-05";
const dd = (n: number) => addDays(DAY0, n);
const FAST_PLAN: Plan = {
  startDate: DAY0,
  startWeightKg10: 840,
  targetWeightKg10: 650,
  deficitKcal: 950,
};
const warned = (
  history: [number, number][],
  on: [number, number],
  plan: Plan = FAST_PLAN,
  profile: Profile = WOMAN,
  dietStart: string = DAY0,
) => {
  const w = weighInOptions(
    plan,
    profile,
    on[1],
    dd(on[0]),
    history.map(([d, kg10]) => ({ date: dd(d), weightKg10: kg10 })),
    dietStart,
  );
  return !w.same.recommended;
};

Deno.test("weighInOptions: rapid-loss warning reads the plan's own rate and skips two weeks (D137)", () => {
  // the contract's four reference rows
  assertEquals(warned([[7, 820], [14, 809]], [21, 800]), false); // 0.9 kg is under 1.295
  assertEquals(warned([[7, 823], [14, 809]], [21, 795]), false); // the first week began on day 7
  assertEquals(warned([[14, 809], [21, 795]], [28, 781]), true);
  const deniz = [{ date: "2026-12-14", weightKg10: 1000 }, { date: "2026-12-21", weightKg10: 985 }];
  assertEquals(
    weighInOptions(DENIZ_PLAN, DENIZ, 970, STORY, deniz, "2026-11-30").slower?.recommended,
    true,
  ); // 1.5 times 550 is under 1%: the 1% decides, from day 14 as before
  // one interval only: no warning
  assertEquals(warned([[21, 795]], [28, 781]), false);
  assertEquals(warned([], [28, 781]), false);
  // a deficit of 550 (1.5 times its rate is 0.75 kg, under 1% of 80 kg): the 1% alone; 275 has no slower plan
  const keepish: Plan = { ...FAST_PLAN, deficitKcal: 550 };
  assertEquals(warned([[14, 809], [21, 795]], [28, 781], keepish), true);
  assertEquals(warned([[14, 809], [21, 799]], [28, 789], keepish), true); // 1.0 kg is over 1%
  assertEquals(warned([[14, 809], [21, 799]], [28, 789]), false); // but under 1.5 times the pace
  // a plan that gains never warns
  const gain: Plan = { ...FAST_PLAN, targetWeightKg10: 900, deficitKcal: -275 };
  assertEquals(warned([[14, 809], [21, 795]], [28, 781], gain, { ...WOMAN, goal: "gain" }), false);
  // the quiet period belongs to the first diet: a pace change in week 5 starts no new one
  const changed: Plan = { ...FAST_PLAN, startDate: dd(28), startWeightKg10: 781, deficitKcal: 950 };
  assertEquals(warned([[35, 767], [42, 753]], [49, 739], changed, WOMAN, DAY0), true);
  // the same weights are quiet for a user whose diet began on day 28
  assertEquals(warned([[35, 767], [42, 753]], [49, 739], changed, WOMAN, dd(28)), false);
});

Deno.test("weighInOptions: rapid loss over 1.5 kg a week, and too fast in the first 14 days (D156)", () => {
  // a man of 160 kg on 550: 1% is 1.6 kg a week; 1.55 kg twice is now over the 1.5 kg cap
  const big: Profile = { ...DENIZ, heightCm: 190 };
  const plan: Plan = {
    ...FAST_PLAN,
    startWeightKg10: 1650,
    targetWeightKg10: 1000,
    deficitKcal: 550,
  };
  assertEquals(warned([[14, 1632], [21, 1616]], [28, 1600], plan, big), true);
  assertEquals(warned([[14, 1630], [21, 1615]], [28, 1600], plan, big), false); // 1.5 exactly
  // in the first 14 days: more than 3% of the weight a week (at least 2, at most 3 kg) warns
  // (84 kg: 2.52 kg); a week of 2.8 kg is no longer called water
  assertEquals(warned([[0, 840]], [7, 812]), true);
  assertEquals(warned([[0, 840]], [7, 815]), false); // 2.5 kg
  assertEquals(warned([[0, 840]], [14, 790]), false); // 5 kg in two weeks is 2.5 a week
  assertEquals(warned([[0, 840]], [14, 785]), true); // 5.5 kg in two weeks
});

Deno.test("weighInOptions: rapid flag on plans with no slower pace, pregnancy at 0.5 kg (f111)", () => {
  const at = (
    plan: Plan,
    profile: Profile,
    history: [number, number][],
    on: [number, number],
  ) =>
    weighInOptions(
      plan,
      profile,
      on[1],
      dd(on[0]),
      history.map(([d, kg10]) => ({ date: dd(d), weightKg10: kg10 })),
      DAY0,
    );
  // a keep plan: 1% of the weight two weeks running, from day 1 (no early-water window)
  const keep: Plan = { ...FAST_PLAN, targetWeightKg10: null, deficitKcal: 0 };
  const keeper: Profile = { ...WOMAN, goal: "keep" };
  assertEquals(at(keep, keeper, [[0, 840], [7, 830]], [14, 820]).rapid, true);
  assertEquals(at(keep, keeper, [[0, 840], [7, 832]], [14, 824]).rapid, false); // 0.8 kg, under 1%
  assertEquals(at(keep, keeper, [[7, 830]], [14, 820]).rapid, false); // one week only
  assertEquals(at(keep, keeper, [[0, 840], [7, 830]], [14, 820]).slower, undefined);
  // eating-disorder history keeps the weight: warned the same way
  const ed: Profile = { ...WOMAN, healthConditions: ["eating_disorder_history"] };
  assertEquals(at(FAST_PLAN, ed, [[0, 840], [7, 830]], [14, 820]).rapid, true);
  // pregnancy or breastfeeding: 0.5 kg since a weigh-in 5 or more days earlier
  const pregnant: Profile = { ...WOMAN, healthConditions: ["pregnancy_breastfeeding"] };
  assertEquals(at(keep, pregnant, [[0, 700]], [7, 695]).rapid, true);
  assertEquals(at(keep, pregnant, [[0, 700]], [7, 696]).rapid, false);
  assertEquals(at(keep, pregnant, [[3, 700]], [7, 690]).rapid, false); // 4 days: no interval
  // the 275 plan of restricted mode has no slower pace: warned, nothing preselected, no faster
  const thyroid: Profile = { ...WOMAN, healthConditions: ["thyroid"] };
  const slow: Plan = { ...FAST_PLAN, deficitKcal: 275 };
  const r = at(slow, thyroid, [[14, 809], [21, 795]], [28, 781]);
  assertEquals([r.rapid, r.same.recommended, r.faster, r.slower], [
    true,
    true,
    undefined,
    undefined,
  ]);
  // board 140's plan: warned and slower preselected
  const fast = at(FAST_PLAN, WOMAN, [[14, 809], [21, 795]], [28, 781]);
  assertEquals([fast.rapid, fast.slower?.recommended], [true, true]);
  assertEquals(at(FAST_PLAN, WOMAN, [[14, 809], [21, 799]], [28, 789]).rapid, false);
  // a plan that gains is never warned
  const gain: Plan = { ...FAST_PLAN, targetWeightKg10: 900, deficitKcal: -275 };
  assertEquals(
    at(gain, { ...WOMAN, goal: "gain" }, [[14, 809], [21, 795]], [28, 781]).rapid,
    false,
  );
});

// D140: the scale's hint. A plan of 770 kcal a day loses 0.7 kg (7 kg×10) a week.
const NOTE_PLAN: Plan = { ...FAST_PLAN, deficitKcal: 770 };
const note = (history: [number, number][], on: [number, number], plan: Plan = NOTE_PLAN) =>
  scaleNote(
    plan,
    on[1],
    dd(on[0]),
    history.map(([d, kg10]) => ({ date: dd(d), weightKg10: kg10 })),
    DAY0,
  );

Deno.test("scaleNote: early water in the first 14 days (D140)", () => {
  assertEquals(note([[0, 840]], [7, 820]), "earlyWater"); // 2.0 kg a week
  assertEquals(note([[-7, 850]], [0, 840]), null); // day 0
  assertEquals(note([[-6, 850]], [1, 840]), "earlyWater"); // day 1
  assertEquals(note([[0, 840]], [14, 810]), "earlyWater"); // day 14, 1.5 kg a week
  assertEquals(note([[0, 840]], [15, 810]), null); // day 15, and no early weigh-in for slowing
  assertEquals(note([[0, 840]], [7, 833]), null); // exactly the plan's rate
  assertEquals(note([[0, 840]], [7, 832]), "earlyWater");
  // D156: reassurance up to 3% of the weight a week, at least 2 and at most 3 kg (84 kg: 2.52)
  assertEquals(note([[0, 840]], [7, 815]), "earlyWater"); // 2.5 kg a week
  assertEquals(note([[0, 840]], [7, 814]), null); // 2.6 kg a week
  assertEquals(note([[0, 600]], [7, 580]), "earlyWater"); // 60 kg: 2.0 kg exactly
  assertEquals(note([[0, 600]], [7, 579]), null);
  assertEquals(note([[0, 1200]], [7, 1170]), "earlyWater"); // 120 kg: 3.0, never more
  assertEquals(note([[0, 1200]], [7, 1169]), null);
  assertEquals(note([[3, 840]], [7, 820]), null); // no weigh-in 5 days before
  assertEquals(note([[0, 840]], [7, 820], { ...NOTE_PLAN, deficitKcal: 0 }), null);
  assertEquals(note([[0, 840]], [7, 820], { ...NOTE_PLAN, deficitKcal: -275 }), null);
});

Deno.test("scaleNote: slowing on days 15 to 28 when not behind the plan (D140)", () => {
  const early: [number, number][] = [[0, 840], [7, 822], [14, 810]]; // 1.5 kg a week, 0.6 is 0.9
  assertEquals(note(early, [15, 818]), "slowing"); // day 15: 0.35 kg a week since day 7
  assertEquals(note(early, [15, 810]), null); // 1.05 kg a week is not slowing
  const later: [number, number][] = [...early, [21, 805]];
  assertEquals(note(later, [28, 800]), "slowing"); // day 28
  assertEquals(note(later, [29, 800]), null); // day 29
  assertEquals(note(later, [28, 806]), null); // a gain
  // early 0.5 kg a week (0.6 is 0.3); 28 days on the plan ask for 2.8 kg
  const slow: [number, number][] = [[0, 840], [14, 830], [21, 815]];
  assertEquals(note(slow, [28, 812]), "slowing"); // 2.8 kg in all, 0.3 kg a week
  assertEquals(note(slow, [28, 813]), null); // 2.7 kg: behind the plan
  assertEquals(note([[0, 840], [21, 810]], [28, 805]), null); // no weigh-in on days 5 to 14
  assertEquals(note([[0, 840], [3, 830], [21, 810]], [28, 805]), null); // day 3 is too early
  assertEquals(note(later, [28, 800], { ...NOTE_PLAN, deficitKcal: 0 }), null);
});

Deno.test("mealBudget: smallest main meal, largest budget, Ramadan", () => {
  assertEquals(mealBudget(2050, 2000, ["dinner", "evening_snack"], "dinner"), 300);
  assertEquals(mealBudget(2050, 0, ["dinner"], "dinner"), 980); // 1.5 × 650 = 975, rounded to 10
  // a 3,000 kcal day: the evening snack's share is 170, so its limit is 255 → 260 (D53)
  assertEquals(mealBudget(3000, 2600, ["evening_snack"], "evening_snack"), 260);
  assertEquals(mealBudget(2050, 2200, ["evening_snack"], "evening_snack"), 0);
  assertEquals(mealBudget(2050, 0, ["breakfast", "lunch", "snack", "dinner"], "breakfast"), 510);
  assertEquals(mealBudget(2050, 0, ["evening_snack", "sahur"], "iftar", true), 900);
});

Deno.test("recovery: walk up to 60 minutes, at most 10% and 500 kcal a day over 3 days", () => {
  assertEquals(recovery(600, 2050, 909, 1500), { tomorrowDelta: [-205, -205, -190], none: true });
  // 10% of 5,500 is 550: the day's limit is 500
  assertEquals(recovery(1200, 5500, 1200, 1500), { tomorrowDelta: [-500, -500, -200], none: true });
  assertEquals(recovery(2000, 6000, 1200, 1500).tomorrowDelta, [-500, -500, -500]);
  assertEquals(recovery(1000, 2050, 909, 1500).tomorrowDelta, [-205, -205, -205]);
  assertEquals(recovery(250, 1600, 909, 1500).tomorrowDelta, [-100, -100, -50]);
  assertEquals(recovery(80, 1500, 909, 1500), { walkMinutes: 20, tomorrowDelta: [], none: true });
  assertEquals(recovery(0, 2050, 909, 1500), { tomorrowDelta: [], none: true });
});

Deno.test("recovery: nothing with a no-deficit condition, stacked days never under the minimum (f111)", () => {
  // pregnancy or an eating-disorder history: no walk and no smaller targets
  for (const c of PARAMS.noDeficitConditions) {
    assertEquals(recovery(300, 2050, 909, 1200, [c]), { tomorrowDelta: [], none: true });
  }
  assertEquals(recovery(80, 1500, 909, 1500, ["thyroid"]), {
    walkMinutes: 20,
    tomorrowDelta: [],
    none: true,
  });
  // 1,350 for a woman with 135 already taken off tomorrow: no room tomorrow, none offered (was 1,080)
  assertEquals(recovery(300, 1350, 700, 1200, [], [-135]).tomorrowDelta, []);
  // tomorrow has 35 left of its 135; the day after is free
  assertEquals(recovery(300, 1350, 700, 1200, [], [-100]).tomorrowDelta, [-35, -135, -130]);
  // 1,300: the minimum leaves 100 a day, less what is there
  assertEquals(recovery(300, 1300, 700, 1200, [], [-60, 0, 0]).tomorrowDelta, [-40, -100, -100]);
  // the room counts the day's 10% and 500 kcal together with what is there
  assertEquals(recovery(1200, 6000, 1200, 1500, [], [-300]).tomorrowDelta, [-200, -500, -500]);
});

Deno.test("validateAdvice: accepts the rules' own advice, names what is wrong otherwise", () => {
  assertEquals(validateAdvice(PLATE, [1, 0.5, 0, 1, 1], 650), "ok");
  assertEquals(validateAdvice(PLATE, [1, 0.5, 0, 1], 650), "shape");
  assertEquals(validateAdvice(PLATE, [1, 0.5, 0.25, 1, 1], 650), "not_a_step");
  assertEquals(validateAdvice(PLATE, [1, 1, 1, 1, 1], 650), "over_budget");
  assertEquals(validateAdvice(PLATE, [0, 1, 0, 1, 1], 650), "below_lowest_step");
  assertEquals(validateAdvice(PLATE, [1, 0, 1, 1, 1], 700), "out_of_order");
  // D53: never less than the rule advises; fitPlate keeps 585 of this plate at 650
  assertEquals(validateAdvice(PLATE, [1, 0, 0, 1, 1], 650), "below_fit"); // 490
  assertEquals(validateAdvice(PLATE, [1, 0.5, 0, 1, 1], 900), "below_fit"); // the plate fits
  assertEquals(validateAdvice(PLATE, [1, 1, 0, 1, 1], 900), "below_fit"); // 680 of 850
  assertEquals(validateAdvice(PLATE, [1, 1, 1, 1, 1], 900), "ok");
  assertEquals(validateAdvice(PLATE, [1, 1, 0, 0.5, 1], 650), "ok"); // 642.5: more than 585
  const big: PlateItem[] = [{ kcal: 800, category: "protein" }, {
    kcal: 100,
    category: "vegetable",
  }];
  assertEquals(fitPlate(big, 300), {
    fractions: [0.5, 0.5],
    advisedKcal: 450,
    overBudgetMinimum: true,
  });
  assertEquals(validateAdvice(big, [0.5, 0.5], 300), "ok");
  assertEquals(validateAdvice(big, [1, 0.5], 300), "over_budget");
  const water: PlateItem[] = [{ kcal: 0, category: "drink" }, { kcal: 900, category: "sweet" }];
  assertEquals(fitPlate(water, 300).fractions, [1, 0]);
});

Deno.test("underEating: the two most recent fully logged days under 70%", () => {
  const d = (date: IsoDate, kcal: number, plannedMeals: number) => ({ date, kcal, plannedMeals });
  assert(underEating([d("2026-12-27", 1400, 4), d("2026-12-26", 1300, 3)], 2050));
  assert(!underEating([d("2026-12-26", 1300, 3), d("2026-12-27", 1435, 4)], 2050)); // 70% exactly
  assert(
    !underEating(
      [d("2026-12-25", 2000, 4), d("2026-12-26", 1300, 3), d("2026-12-27", 900, 2)],
      2050,
    ),
  );
  assert(!underEating([d("2026-12-27", 900, 3)], 2050));
  // D156: and under the minimum intake less 200, whichever is higher: on 1,200 that is 1,000, not 840
  assert(underEating([d("2026-12-27", 950, 3), d("2026-12-26", 990, 4)], 1200));
  assert(!underEating([d("2026-12-27", 1000, 3), d("2026-12-26", 990, 4)], 1200));
  assert(underEating([d("2026-12-27", 1250, 3), d("2026-12-26", 1290, 4)], 1500, 1500)); // a man
  assert(!underEating([d("2026-12-27", 1250, 3), d("2026-12-26", 1290, 4)], 1500)); // default 1,200
});

Deno.test("guarantee: claimable (board 112), met (114), not eligible (115), closed, keep", () => {
  const weekly = (lastKg10: number, weeks: number[]) => [
    { date: day(1), weightKg10: 920 },
    ...weeks.map((w, i) => ({ date: day(w), weightKg10: i === weeks.length - 1 ? lastKg10 : 915 })),
  ];
  const claimable = guarantee(
    DENIZ_PLAN,
    START,
    920,
    logged(range(5, 30)),
    weekly(916, [8, 15, 29]),
    day(30),
  );
  assertEquals(claimable, {
    status: "claimable",
    day: 30,
    loggedDays: 26,
    weeksWeighed: 4,
    changeKg: 0.4,
    predictedKg: 2.1,
    thresholdKg: 1.1,
    onTrack: false,
    claimOpensInDays: 0,
    claimDaysLeft: 15,
  });
  const met = guarantee(
    DENIZ_PLAN,
    START,
    920,
    logged(range(4, 30)),
    weekly(897, [8, 15, 29]),
    day(30),
  );
  assertEquals([met.status, met.loggedDays, met.weeksWeighed, met.changeKg], ["met", 27, 4, 2.3]);
  const notMet = guarantee(
    DENIZ_PLAN,
    START,
    920,
    logged(range(12, 30)),
    weekly(914, [8, 29]),
    day(30),
  );
  assertEquals([notMet.status, notMet.loggedDays, notMet.weeksWeighed, notMet.changeKg], [
    "not_eligible",
    19,
    3,
    0.6,
  ]);
  // weigh-ins after day 30 and days after day 30 do not count; the claim closes after day 45
  const later = guarantee(
    DENIZ_PLAN,
    START,
    920,
    logged(range(5, 40)),
    [...weekly(916, [8, 15, 29]), { date: day(31), weightKg10: 880 }],
    day(45),
  );
  assertEquals([later.status, later.loggedDays, later.changeKg, later.claimDaysLeft], [
    "claimable",
    26,
    0.4,
    0,
  ]);
  assertEquals(
    guarantee(DENIZ_PLAN, START, 920, logged(range(1, 30)), weekly(916, [8, 15, 29]), day(46))
      .status,
    "closed",
  );
  // keeping weight: on track while within 1.5 kg of the start
  const keep: Plan = { ...DENIZ_PLAN, targetWeightKg10: null, deficitKcal: 0 };
  const kept = guarantee(keep, START, 920, logged(range(1, 30)), weekly(934, [8, 15, 29]), day(30));
  assertEquals([kept.status, kept.changeKg, kept.thresholdKg, kept.predictedKg], [
    "met",
    1.4,
    1.5,
    0,
  ]);
  const drifted = guarantee(
    keep,
    START,
    920,
    logged(range(1, 30)),
    weekly(904, [8, 15, 29]),
    day(30),
  );
  assertEquals([drifted.status, drifted.changeKg], ["claimable", 1.6]);
});

Deno.test("guarantee: the edges of the period, of the user's part and of the threshold", () => {
  const weighIns = (lastKg10: number) => [
    { date: day(1), weightKg10: 920 },
    { date: day(8), weightKg10: 917 },
    { date: day(15), weightKg10: 916 },
    { date: day(22), weightKg10: lastKg10 },
  ];
  const at = (n: number, days = logged(range(7, 30)), last = 916) =>
    guarantee(DENIZ_PLAN, START, 920, days, weighIns(last), day(n));
  // Day 29 still runs, day 30 opens the claim, day 45 is its last day, day 46 closes it.
  assertEquals([at(29).status, at(29).claimOpensInDays], ["running", 1]);
  assertEquals([at(30).status, at(30).claimDaysLeft], ["claimable", 15]);
  assertEquals([at(45).status, at(45).claimDaysLeft], ["claimable", 0]);
  assertEquals(at(46).status, "closed");
  // 24 logged days are the user's part; 23 are not; a day with one planned meal does not count.
  assertEquals([at(30).loggedDays, at(30).status], [24, "claimable"]);
  assertEquals(at(30, logged(range(8, 30))).status, "not_eligible");
  const oneMeal = [{ date: day(7), plannedMeals: 1 }, ...logged(range(8, 30))];
  assertEquals([at(30, oneMeal).loggedDays, at(30, oneMeal).status], [23, "not_eligible"]);
  // A weigh-in on day 22 counts for the fourth week (days 22 to 30); none there misses it.
  const noFourth = guarantee(DENIZ_PLAN, START, 920, logged(range(1, 30)), [
    { date: day(1), weightKg10: 920 },
    { date: day(8), weightKg10: 917 },
    { date: day(21), weightKg10: 916 },
  ], day(30));
  assertEquals([noFourth.weeksWeighed, noFourth.status], [3, "not_eligible"]);
  // Exactly the threshold (1.1 kg) is on track: the plan worked.
  assertEquals([at(30, undefined, 909).changeKg, at(30, undefined, 909).status], [1.1, "met"]);
  assertEquals(at(30, undefined, 910).status, "claimable");
  // Gaining: the change counts upwards, against half of the 30 days' surplus.
  const gain: Plan = { ...DENIZ_PLAN, targetWeightKg10: 700, deficitKcal: -275 };
  const gained = guarantee(gain, START, 650, logged(range(1, 30)), [
    { date: day(1), weightKg10: 650 },
    { date: day(8), weightKg10: 652 },
    { date: day(15), weightKg10: 654 },
    { date: day(29), weightKg10: 656 },
  ], day(30));
  assertEquals([gained.predictedKg, gained.thresholdKg, gained.changeKg, gained.status], [
    1.1,
    0.5,
    0.6,
    "met",
  ]);
});

Deno.test("dayLogs: a date's planned meals are its distinct breakfast, lunch, snack and dinner", () => {
  const meals = [
    { local_date: "2026-12-27", slot: "breakfast" },
    { local_date: "2026-12-27", slot: "breakfast" }, // a second breakfast is not a second meal
    { local_date: "2026-12-27", slot: "evening_snack" }, // not a planned meal
    { local_date: "2026-12-28", slot: "breakfast" },
    { local_date: "2026-12-28", slot: "lunch" },
    { local_date: "2026-12-28", slot: "snack" },
    { local_date: "2026-12-29", slot: "evening_snack" },
  ] as const;
  assertEquals(dayLogs(meals, new Map([["2026-12-28", 1280]])), [
    { date: "2026-12-27", plannedMeals: 1, kcal: 0 },
    { date: "2026-12-28", plannedMeals: 3, kcal: 1280 },
    { date: "2026-12-29", plannedMeals: 0, kcal: 0 },
  ]);
  assertEquals(dayLogs([], new Map()), []);
});

Deno.test("dayLogs (D80): a day with a sahur or an iftar counts sahur, iftar and the evening snack", () => {
  const on = (date: string, ...slots: MealSlot[]) =>
    slots.map((slot) => ({ local_date: date, slot }));
  const meals = [
    ...on("2027-02-15", "sahur", "iftar"), // counts (two)
    ...on("2027-02-16", "iftar", "evening_snack"), // counts (two)
    ...on("2027-02-17", "iftar"), // one: not a logged day
    ...on("2027-02-18", "sahur", "iftar", "evening_snack", "iftar"), // fully logged (three)
    ...on("2027-02-19", "breakfast", "lunch", "evening_snack"), // a normal day keeps its rule
    ...on("2027-02-20", "lunch", "iftar"), // a fasting day: the lunch is not one of its meals
  ];
  assertEquals(dayLogs(meals, new Map()).map((d) => [d.date, d.plannedMeals]), [
    ["2027-02-15", 2],
    ["2027-02-16", 2],
    ["2027-02-17", 1],
    ["2027-02-18", 3],
    ["2027-02-19", 2],
    ["2027-02-20", 1],
  ]);
  // the guarantee counts a fasting day with two of its meals; the under-eating rule a fully
  // logged one (three)
  const days = dayLogs(meals, new Map());
  assertEquals(
    days.filter((d) => d.plannedMeals >= PARAMS.guarantee.mealsPerLoggedDay).length,
    4,
  );
  assertEquals(days.filter((d) => d.plannedMeals >= PARAMS.fullyLoggedMeals).length, 1);
});

Deno.test("guaranteeStart: the plan in force on day 1 and the start weight", () => {
  const plan = (startDate: string, startWeightKg10: number, deficitKcal: number) => ({
    startDate,
    startWeightKg10,
    deficitKcal,
  });
  const plans = [ // in the order they were created
    plan("2026-12-17", 920, 550),
    plan("2026-12-28", 909, 750), // a weigh-in changed the plan
    plan("2026-12-28", 909, 275), // and was changed again the same day: the later one counts
  ];
  const weighIns = [
    { date: "2026-12-17", weightKg10: 920 },
    { date: "2026-12-26", weightKg10: 910 },
    { date: "2026-12-28", weightKg10: 909 },
  ];
  // The latest plan started on or before day 1, and the last weigh-in on or before it.
  assertEquals(guaranteeStart(plans, weighIns, "2026-12-17"), { deficitKcal: 550, startKg10: 920 });
  assertEquals(guaranteeStart(plans, weighIns, "2026-12-27"), { deficitKcal: 550, startKg10: 910 });
  assertEquals(guaranteeStart(plans, weighIns, "2026-12-28"), { deficitKcal: 275, startKg10: 909 });
  // Day 1 before every plan: the first plan; no weigh-in by then: that plan's start weight.
  assertEquals(guaranteeStart(plans, weighIns, "2026-12-01"), { deficitKcal: 550, startKg10: 920 });
  assertEquals(
    guaranteeStart([plan("2026-12-20", 915, 550), plan("2026-12-17", 921, 275)], [], "2026-12-01"),
    { deficitKcal: 275, startKg10: 921 },
    "the first plan is the one that starts first",
  );
  assertEquals(guaranteeStart([plan("2026-12-17", 921, 550)], weighIns, "2026-12-10"), {
    deficitKcal: 550,
    startKg10: 921,
  });
  assertEquals(guaranteeStart([], weighIns, "2026-12-17"), null);
});

Deno.test("streak: consecutive days ending today, or yesterday when today has no meal", () => {
  const dates = range(1, 11).map((n) => addDays("2026-12-17", n)); // 18 to 28 December
  assertEquals(streak(dates, STORY), 11); // board 37
  assertEquals(streak(dates.slice(0, -1), STORY), 10);
  assertEquals(streak(["2026-12-20", "2026-12-22", "2026-12-23", "2026-12-23"], "2026-12-23"), 2);
  assertEquals(streak(["2026-12-20"], STORY), 0);
  assertEquals(streak([], STORY), 0);
});

Deno.test("mondayOf: the Monday of a date's week, the date itself on a Monday", () => {
  assertEquals(mondayOf("2026-12-28"), "2026-12-28"); // a Monday: the story day
  assertEquals(mondayOf("2026-12-27"), "2026-12-21"); // a Sunday: six days before
  assertEquals(mondayOf("2027-01-03"), "2026-12-28"); // across the year's end
  assertEquals(mondayOf("2027-01-01"), "2026-12-28");
  assertEquals(mondayOf("1969-12-31"), "1969-12-29"); // before day 0 of the date arithmetic
  for (let n = 0; n < 400; n++) { // every weekday over a year: a Monday, at most six days before
    const date = addDays("2026-12-01", n);
    const monday = mondayOf(date);
    assertEquals(new Date(`${monday}T00:00:00Z`).getUTCDay(), 1, date);
    assert(daysBetween(monday, date) >= 0 && daysBetween(monday, date) <= 6, date);
  }
});

Deno.test("season and themeFor (boards 21, 28 to 31)", () => {
  const months = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
  assertEquals(months.map((m) => season(`2027-${m}-15`)), [
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
  ]);
  assertEquals(themeFor(STORY, "snow", "auto"), { season: "winter", weather: "snow" });
  assertEquals(themeFor("2027-04-13", "rain", "auto"), { season: "spring", weather: "rain" });
  assertEquals(themeFor(STORY, "snow", "summer"), { season: "summer", weather: null });
  assertEquals(themeFor(STORY, null, "auto"), { season: "winter", weather: null });
});

Deno.test("healthChecks and healthScore: five checks of two points (first version)", () => {
  const plan = { targetKcal: 2050, proteinG: 140 };
  const ALL: MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
  // A whole day logged (every slot, share 1) with board 54's fibre, sugar and sodium: fibre 18 of
  // 30 g is 60%, one point.
  const full = {
    kcal: 2050,
    proteinG: 140,
    fiberG: 18,
    sugarG: 32,
    sodiumMg: 1450,
    vegFruitItems: 1,
  };
  assertEquals(healthChecks(full, plan, ALL), {
    protein: 2,
    fibre: 1,
    sugar: 2,
    sodium: 2,
    vegFruit: 0,
  });
  assertEquals(healthScore(full, plan, ALL), 7);
  assertEquals(healthScore({ ...full, fiberG: 30, vegFruitItems: 2 }, plan, ALL), 10);
  assertEquals(healthChecks({ ...full, sugarG: 50, sodiumMg: 2300, proteinG: 80 }, plan, ALL), {
    protein: 0,
    fibre: 1,
    sugar: 0,
    sodium: 0,
    vegFruit: 0,
  });
  assertEquals(healthScore({ ...full, sugarG: 50, sodiumMg: 2300, proteinG: 80 }, plan, ALL), 1);
  // breakfast and lunch logged: goals are scaled by their shares, 53.5% (protein 74.9 g, fibre
  // 16.05 g); 60 g of protein is 80%, one point
  const half = {
    kcal: 1025,
    proteinG: 60,
    fiberG: 14,
    sugarG: 20,
    sodiumMg: 900,
    vegFruitItems: 2,
  };
  assertEquals(healthScore(half, plan, ["breakfast", "lunch"]), 9);
  // The story day before dinner, as day_totals gives it for the reference fixture (board 21 and
  // board 54's figures): breakfast, lunch and snack logged, 62.5% of the day, so protein 78 g
  // meets 85% of 87.5 g and fibre 18 g meets 85% of 18.75 g. The rule gives 8; board 54 draws 7
  // (decisions.md, notes).
  const story = {
    kcal: 1280,
    proteinG: 78,
    fiberG: 18,
    sugarG: 32,
    sodiumMg: 1450,
    vegFruitItems: 1,
  };
  const before: MealSlot[] = ["breakfast", "lunch", "snack"];
  assertEquals(healthChecks(story, plan, before), {
    protein: 2,
    fibre: 2,
    sugar: 2,
    sodium: 2,
    vegFruit: 0,
  });
  assertEquals(healthScore(story, plan, before), 8);
  // Nothing eaten yet: nothing to be short of.
  const empty = { kcal: 0, proteinG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0, vegFruitItems: 0 };
  assertEquals(healthScore(empty, plan, []), 8);
  // f111 (f107 3e): a 400 kcal day with its four planned meals logged no longer scores 10; by the
  // calories eaten (share 0.195) it did
  const tiny = { kcal: 400, proteinG: 25, fiberG: 6, sugarG: 10, sodiumMg: 600, vegFruitItems: 2 };
  const four: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];
  assertEquals(healthChecks(tiny, plan, four), {
    protein: 0,
    fibre: 0,
    sugar: 2,
    sodium: 2,
    vegFruit: 2,
  });
  assertEquals(healthScore(tiny, plan, four), 6);
  // a fasting day counts by the Ramadan shares: iftar and sahur are 83%
  assertEquals(healthChecks(tiny, plan, ["iftar", "sahur", "iftar"]).protein, 0);
  assertEquals(healthChecks(story, plan, ["sahur"]).protein, 2); // 39%: 54.6 g, 78 g is enough
});

Deno.test("waterGoal: 2,000 ml, 500 more when the day's high is 30 °C or more (boards 53, 54)", () => {
  assertEquals(waterGoal(null), 2000, "no weather");
  assertEquals(waterGoal(2), 2000, "the story day: 2° and snow");
  assertEquals(waterGoal(29.9), 2000);
  assertEquals(waterGoal(30), 2500);
  assertEquals(waterGoal(38), 2500);
  // Board 54: 5 of 8 glasses, 1,250 ml; spec US6 scenario 7: one more glass, 1,500 of 2,000.
  assertEquals([waterGoal(2) / 250, 1250 / 250, 1250 + 250], [8, 5, 1500]);
});

const TIMES = { breakfast: "08:00", lunch: "13:00", snack: "16:30", dinner: "19:30" };
const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const none = new Set<never>();

Deno.test("chooseSlot: the open planned meal nearest in time, or a snack (FR-030)", () => {
  const story = new Set(["breakfast", "lunch", "snack"] as const);
  assertEquals(chooseSlot(at("19:34"), TIMES, story), "dinner", "the story day");
  assertEquals(chooseSlot(at("06:30"), TIMES, none), "breakfast", "an hour and a half early");
  assertEquals(chooseSlot(at("12:10"), TIMES, new Set(["breakfast"] as const)), "lunch");
  assertEquals(chooseSlot(at("14:40"), TIMES, new Set(["breakfast"] as const)), "lunch", "late");
  assertEquals(
    chooseSlot(at("15:10"), TIMES, new Set(["breakfast"] as const)),
    "snack",
    "lunch closed 120 minutes after its time; the snack is nearer",
  );
  assertEquals(
    chooseSlot(at("10:30"), TIMES, new Set(["breakfast"] as const)),
    "snack",
    "nothing within 120 minutes: a snack",
  );
  assertEquals(chooseSlot(at("22:45"), TIMES, new Set(["dinner"] as const)), "evening_snack");
  assertEquals(chooseSlot(at("23:30"), TIMES, none), "evening_snack", "after dinner's window");
  assertEquals(
    chooseSlot(at("13:10"), TIMES, new Set(["breakfast", "lunch"] as const)),
    "snack",
    "lunch already logged",
  );
});

Deno.test("openSlots: no meal logged and not past their window; the evening snack stays open", () => {
  const story = new Set(["breakfast", "lunch", "snack"] as const);
  assertEquals(openSlots(at("19:34"), TIMES, story), ["dinner", "evening_snack"]);
  assertEquals(openSlots(at("10:30"), TIMES, new Set(["breakfast"] as const)), [
    "lunch",
    "snack",
    "dinner",
    "evening_snack",
  ]);
  assertEquals(openSlots(at("21:31"), TIMES, story), ["evening_snack"], "dinner closed at 21:30");
  assertEquals(openSlots(at("21:30"), TIMES, story), ["dinner", "evening_snack"]);
  assertEquals(openSlots(at("23:00"), TIMES, new Set(["evening_snack"] as const)), []);
});

// Test times, not official ones: imsak 06:00, iftar 18:00.
const FAST = { imsak: "06:00", iftar: "18:00" };

Deno.test("Ramadan day (D78): sahur, iftar, evening snack; their times from imsak and iftar", () => {
  assertEquals(RAMADAN_DAY, ["sahur", "iftar", "evening_snack"]);
  assertEquals(ramadanMealTimes(FAST), { sahur: "05:15", iftar: "18:00", evening_snack: "20:00" });
  // ramadan_times rows come as "HH:MM:SS"
  assertEquals(ramadanMealTimes({ imsak: "05:07:00", iftar: "19:41:00" }), {
    sahur: "04:22",
    iftar: "19:41",
    evening_snack: "21:41",
  });
  // no city, or a day outside the table: the stand-ins 05:30 and 18:30
  assertEquals(PARAMS.ramadanStandIn, { imsak: "05:30", iftar: "18:30" });
  assertEquals(ramadanMealTimes(null), { sahur: "04:45", iftar: "18:30", evening_snack: "20:30" });
  // the shares and the reference split stay those of dayPlan
  assertEquals(dayPlan(2050, true), { iftar: 900, evening_snack: 350, sahur: 800 });
});

Deno.test("chooseRamadanSlot (D78): sahur until imsak + 30, iftar until iftar + 120, else snack", () => {
  assertEquals(chooseRamadanSlot(at("03:30"), FAST, none), "sahur");
  assertEquals(chooseRamadanSlot(at("00:20"), FAST, none), "sahur", "after midnight");
  assertEquals(chooseRamadanSlot(at("06:30"), FAST, none), "sahur", "imsak + 30");
  assertEquals(chooseRamadanSlot(at("06:31"), FAST, none), "iftar", "a day without the fast");
  assertEquals(chooseRamadanSlot(at("11:00"), FAST, new Set(["sahur"] as const)), "iftar");
  assertEquals(chooseRamadanSlot(at("18:05"), FAST, new Set(["sahur"] as const)), "iftar");
  assertEquals(chooseRamadanSlot(at("20:00"), FAST, none), "iftar", "iftar + 120");
  assertEquals(chooseRamadanSlot(at("20:01"), FAST, none), "evening_snack");
  assertEquals(
    chooseRamadanSlot(at("18:40"), FAST, new Set(["sahur", "iftar"] as const)),
    "evening_snack",
    "iftar already logged",
  );
  assertEquals(
    chooseRamadanSlot(at("04:40"), FAST, new Set(["sahur"] as const)),
    "sahur",
    "a second entry before imsak + 30 is the same sahur",
  );
  // its budget: what is left of the day (1,250 after an 800 kcal sahur) over sahur, iftar and
  // the snack by their shares (39 / 100), so iftar keeps its part
  const afterSahur = openRamadanSlots(at("04:40"), FAST, new Set(["sahur"] as const));
  assertEquals(afterSahur, ["iftar", "evening_snack"]);
  assertEquals(mealBudget(2050, 800, afterSahur, "sahur", true), 490);
  // the stand-ins: imsak 05:30, iftar 18:30
  assertEquals(chooseRamadanSlot(at("06:00"), null, none), "sahur");
  assertEquals(chooseRamadanSlot(at("06:01"), null, none), "iftar");
  assertEquals(chooseRamadanSlot(at("20:31"), null, none), "evening_snack");
});

Deno.test("openRamadanSlots: in the day's order, not logged, sahur until imsak + 30", () => {
  assertEquals(openRamadanSlots(at("04:00"), FAST, none), ["sahur", "iftar", "evening_snack"]);
  assertEquals(openRamadanSlots(at("06:30"), FAST, none), ["sahur", "iftar", "evening_snack"]);
  assertEquals(openRamadanSlots(at("06:31"), FAST, none), ["iftar", "evening_snack"]);
  assertEquals(openRamadanSlots(at("17:00"), FAST, new Set(["sahur"] as const)), [
    "iftar",
    "evening_snack",
  ]);
  assertEquals(openRamadanSlots(at("20:01"), FAST, none), ["evening_snack"], "iftar closed");
  assertEquals(openRamadanSlots(at("23:00"), FAST, new Set(["evening_snack"] as const)), []);
  assertEquals(openRamadanSlots(at("06:01"), null, none), ["iftar", "evening_snack"]);
  // the budgets of a fasting day (mealBudget, ramadan = true)
  const story = new Set(["sahur"] as const);
  assertEquals(
    mealBudget(2050, 800, openRamadanSlots(at("18:00"), FAST, story), "iftar", true),
    900,
  );
  assertEquals(mealBudget(2050, 0, openRamadanSlots(at("17:00"), FAST, none), "iftar", true), 1350);
  assertEquals(mealBudget(2050, 0, openRamadanSlots(at("04:00"), FAST, none), "sahur", true), 800);
});

Deno.test("servedIn: the food list's serving slots, and what they allow on a fasting day (D78)", () => {
  const food = (menu_slots: MealSlot[]) => ({ slug: "test", menu_slots });
  assert(servedIn(food(["lunch", "dinner"]), "dinner", false));
  assert(!servedIn(food(["breakfast", "snack"]), "evening_snack", false));
  assert(!servedIn(food(["lunch", "dinner"]), "iftar", false), "no iftar on a normal day");
  assert(servedIn(food(["lunch", "dinner"]), "iftar", true));
  assert(servedIn(food(["dinner"]), "iftar", true));
  assert(!servedIn(food(["breakfast"]), "iftar", true));
  assert(servedIn(food(["breakfast"]), "sahur", true));
  assert(servedIn(food(["lunch", "dinner"]), "sahur", true), "a home dish at sahur");
  assert(!servedIn(food(["dinner"]), "sahur", true));
  assert(servedIn(food(["snack"]), "evening_snack", true), "the afternoon snack's foods too");
  assert(servedIn(food(["evening_snack"]), "evening_snack", true));
  assert(!servedIn(food(["lunch", "dinner"]), "evening_snack", true));
  assert(!servedIn(food(["breakfast", "snack"]), "lunch", true), "no lunch on a fasting day");
  assert(!servedIn(food([]), "iftar", true));
});

Deno.test("servedIn: iftar also serves PARAMS.ramadanIftarExtras, dates to open the fast (D80)", () => {
  assertEquals(PARAMS.ramadanIftarExtras, ["hurma"]);
  const hurma = { slug: "hurma", menu_slots: ["snack", "evening_snack"] as MealSlot[] };
  assert(servedIn(hurma, "iftar", true));
  assert(servedIn(hurma, "evening_snack", true));
  assert(!servedIn(hurma, "sahur", true));
  assert(!servedIn(hurma, "dinner", false), "a normal day keeps the list's slots");
});

Deno.test("minutesOf: minutes after midnight", () => {
  assertEquals([minutesOf("00:00"), minutesOf("08:00"), minutesOf("19:34")], [0, 480, 1174]);
});

// ------------------------------------------------------------------- safety property tests

/** mulberry32: a small seeded generator, so every run checks the same inputs. */
function generator(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = generator(20261217);
const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
const pick = <T>(xs: readonly T[]): T => xs[int(0, xs.length - 1)] as T;
const pad = (n: number) => String(n).padStart(2, "0");

const CONDITIONS: readonly HealthCondition[] = [
  "diabetes",
  "hypertension",
  "heart_kidney",
  "thyroid",
  "pregnancy_breastfeeding",
  "eating_disorder_history",
];

/** Every limit of the Parameters table that a plan option can break. */
function checkOptions(p: Profile, kg10: number, target: number | null, on: IsoDate): PlanOption[] {
  const options = paceOptions(p, kg10, target, on);
  const floor = minimumTargetKg10(p.heightCm);
  if (p.goal !== "keep" && target !== null && target < floor) {
    assertEquals(options, [], "no plan towards a target under the lowest body mass index");
    return options;
  }
  checkEach(p, kg10, on, options);
  // the screens tell the options apart by their pace (D134)
  assertEquals(new Set(options.map((o) => o.pace)).size, options.length, "distinct pace names");
  if (p.goal !== "keep" && target !== null && Math.abs(kg10 - target) < 10) {
    assertEquals(options.map((o) => [o.pace, o.deficitKcal]), [["keep", 0]], "under 1 kg away");
  } else if (p.goal === "lose" && target !== null && kg10 > target) {
    assertEquals(options.filter((o) => o.deficitKcal > 0).length > 0, wantsDeficit(p, kg10, on));
  }
  return options;
}

const ageOf = (p: Profile, on: IsoDate) =>
  Number(on.slice(0, 4)) - Number(p.birthDate.slice(0, 4)) -
  (on.slice(5) < p.birthDate.slice(5) ? 1 : 0);

function wantsDeficit(p: Profile, kg10: number, on: IsoDate): boolean {
  const md = Math.min(
    PARAMS.maxDeficitKcal,
    energyNeed(p, kg10, on) - PARAMS.minIntakeKcal[p.sex],
    p.healthConditions.length > 0 ? PARAMS.restrictedMaxDeficitKcal : Infinity,
  );
  return md >= PARAMS.minDeficitKcal &&
    !p.healthConditions.some((c) => PARAMS.noDeficitConditions.includes(c));
}

function checkEach(p: Profile, kg10: number, on: IsoDate, options: readonly PlanOption[]): void {
  const need = energyNeed(p, kg10, on);
  const min = PARAMS.minIntakeKcal[p.sex];
  const noDeficit = p.healthConditions.some((c) => PARAMS.noDeficitConditions.includes(c));
  assert(options.length > 0, "a valid profile always gets a plan");
  assertEquals(options.filter((o) => o.recommended).length, 1, "exactly one option is preselected");
  assertEquals(new Set(options.map((o) => o.deficitKcal)).size, options.length, "distinct options");
  for (const o of options) {
    const at = `${JSON.stringify(p)} ${kg10} ${on} ${JSON.stringify(o)}`;
    assertEquals(o.kcal, need - o.deficitKcal, at);
    assertEquals(o.pace, paceForDeficit(o.deficitKcal, p.healthConditions.length > 0), at);
    if (o.deficitKcal > 0) {
      assertEquals(p.goal, "lose", at);
      assert(o.kcal >= min, `intake under the minimum: ${at}`);
      assert(o.deficitKcal <= PARAMS.maxDeficitKcal, `deficit over the maximum: ${at}`);
      assert(o.deficitKcal >= PARAMS.minDeficitKcal, `deficit too small to plan: ${at}`);
      assert(!noDeficit, `deficit despite pregnancy or eating-disorder history: ${at}`);
      if (p.healthConditions.length > 0) {
        assert(o.deficitKcal <= PARAMS.restrictedMaxDeficitKcal, `restricted mode broken: ${at}`);
      }
      // D156: 1% of body weight a week (at least 550), and 550 from 65 or under a BMI of 25
      assert(o.deficitKcal <= Math.max(550, 11 * kg10 / 10), `over 1% a week: ${at}`);
      if (ageOf(p, on) >= 65 || kg10 * 1000 < 25 * p.heightCm * p.heightCm) {
        assert(o.deficitKcal <= 550, `over 550 from 65 or under BMI 25: ${at}`);
      }
    } else if (o.deficitKcal < 0) {
      assertEquals(p.goal, "gain", at);
      assert(-o.deficitKcal <= PARAMS.gainPaceKcal.balanced, `surplus over the maximum: ${at}`);
    } else {
      assertEquals([o.pace, o.days, o.targetDate, o.weeklyKg], ["keep", null, null, null], at);
    }
    if (o.days !== null) {
      assert(o.days >= 1 && o.targetDate === addDays(on, o.days), at);
      assert(o.weeklyKg !== null && o.weeklyKg > 0 && o.weeklyKg <= 0.9, at);
    }
  }
}

Deno.test("safety: 5,000 generated profiles, every pace and weigh-in option within the limits", () => {
  const goals: readonly Goal[] = ["lose", "keep", "gain"];
  let checked = 0;
  let near = 0;
  for (let i = 0; i < 5000; i++) {
    const age = int(PARAMS.minAge, 80);
    const p: Profile = {
      sex: pick(SEXES),
      birthDate: `${2026 - age}-${pad(int(1, 11))}-${pad(int(1, 28))}`, // birthday already passed
      heightCm: int(140, 210),
      workouts: pick(WORKOUTS),
      goal: pick(goals),
      healthConditions: random() < 0.3 ? [pick(CONDITIONS)] : [],
    };
    const kg10 = int(400, 2000);
    const floor = minimumTargetKg10(p.heightCm);
    const direction = p.goal === "lose" ? -1 : 1;
    const target = p.goal === "keep" ? null : random() < 0.2 // one in five within 1.5 kg, to cover the 1 kg rule
      ? kg10 + direction * int(0, 15)
      : p.goal === "lose"
      ? int(Math.max(300, floor - 50), kg10)
      : int(Math.max(300, Math.min(kg10, floor) - 50), 2100);
    if (target !== null && target >= floor && Math.abs(kg10 - target) < 10) near += 1;
    const options = checkOptions(p, kg10, target, START);
    checked += options.length;
    const chosen = options.find((o) => o.recommended);
    if (!chosen) continue; // refused: target under the lowest body mass index
    // a weigh-in some weeks later, with a plan built from the preselected option
    const plan: Plan = {
      startDate: START,
      startWeightKg10: kg10,
      targetWeightKg10: chosen.pace === "keep" ? null : target,
      deficitKcal: chosen.deficitKcal,
    };
    const on = addDays(START, int(7, 200));
    const now = Math.max(400, kg10 + int(-80, 40));
    const history = [{ date: START, weightKg10: kg10 }, {
      date: addDays(on, -7),
      weightKg10: now + int(0, 30),
    }];
    const w = weighInOptions(plan, p, now, on, history);
    const offered = [w.same, w.faster, w.slower].filter((o): o is PlanOption => o !== undefined);
    checkEach(p, now, on, offered);
    if (w.faster) assert(Math.abs(w.faster.deficitKcal) > Math.abs(w.same.deficitKcal));
    if (w.slower) assert(Math.abs(w.slower.deficitKcal) < Math.abs(w.same.deficitKcal));
    checked += offered.length;
  }
  assert(checked > 10000, `${checked} options checked`);
  assert(near > 300, `${near} profiles less than 1 kg from a valid target`);
});

Deno.test("safety: recovery never under the minimum, never over 10% or 500 kcal, 3 days", () => {
  for (let i = 0; i < 5000; i++) {
    const min = PARAMS.minIntakeKcal[pick(SEXES)];
    const target = int(1000, 7000);
    const over = int(-100, 2000);
    // f111: what is already on the next days counts; stacked, a day never goes under the minimum
    const there = [-int(0, 300), -int(0, 300), 0];
    const r = recovery(over, target, int(400, 2000), min, [], there);
    assert(r.tomorrowDelta.length <= PARAMS.carryOverMaxDays && r.none);
    assert(r.tomorrowDelta.reduce((a, b) => a + b, 0) >= -Math.max(0, over));
    r.tomorrowDelta.forEach((delta, day) => {
      const total = delta + there[day]!;
      assert(delta < 0 && -total <= target * 0.1 && target + total >= min, `${target} ${total}`);
      assert(-delta <= 500, `${target} ${delta}: over the limit of day_adjustments`);
    });
    if (r.walkMinutes !== undefined) {
      assert(r.walkMinutes > 0 && r.walkMinutes <= 60 && r.walkMinutes % 5 === 0);
    }
  }
});

Deno.test("safety: plate advice and meal budgets over generated plates", () => {
  const categories: readonly FoodCategory[] = [...PARAMS.reductionOrder, "drink"];
  const slots: readonly MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
  for (let i = 0; i < 5000; i++) {
    const items: PlateItem[] = Array.from({ length: int(1, 6) }, () => {
      const category = pick(categories);
      return { category, kcal: category === "drink" ? 0 : int(0, 900) };
    });
    const budget = int(100, 1500);
    const fit = fitPlate(items, budget);
    const total = items.reduce((sum, item, k) => sum + item.kcal * (fit.fractions[k] ?? NaN), 0);
    assertEquals(fit.advisedKcal, total);
    assert(fit.advisedKcal <= budget || fit.overBudgetMinimum);
    items.forEach((item, k) => {
      const f = fit.fractions[k] ?? NaN;
      assert(PARAMS.portionSteps.includes(f));
      if (item.category === "protein" || item.category === "vegetable") assert(f >= 0.5);
      if (item.category === "drink") assertEquals(f, 1);
    });
    assertEquals(validateAdvice(items, fit.fractions, budget), "ok");

    const target = int(1200, 4000);
    const slot = pick(slots);
    const later = slots.slice(slots.indexOf(slot) + 1).filter(() => random() < 0.7);
    const b = mealBudget(target, int(0, target + 500), later, slot);
    const planned = dayPlan(target, false)[slot] ?? NaN;
    if (PARAMS.mainMeals.includes(slot)) assert(b >= PARAMS.minMainMealKcal, `${slot} ${b}`);
    const largest = roundTo(1.5 * planned, PARAMS.mealStepKcal);
    assert(b >= 0 && b <= Math.max(PARAMS.minMainMealKcal, largest), `${slot} ${b}`);
    assertEquals(b % PARAMS.mealStepKcal, 0, `${slot} ${b}: a budget is a multiple of 10`);
  }
});

Deno.test("paceForDeficit: the pace of a daily deficit, with the boundaries of the options", () => {
  const cases: [number, Pace][] = [
    [0, "keep"],
    [275, "slow"],
    [549, "slow"],
    [550, "slow"], // D134: up to 550 is slow
    [551, "balanced"],
    [700, "balanced"],
    [750, "balanced"],
    [751, "fast"],
    [1000, "fast"],
    [-275, "slow"], // a surplus, as the gain options name it
    [-549, "slow"],
    [-550, "balanced"],
  ];
  assertEquals(cases.map(([d]) => [d, paceForDeficit(d, false)]), cases);
  // restricted mode (a health condition) keeps the names from before D134; a surplus is the same
  const restricted: [number, Pace][] = [
    [0, "keep"],
    [275, "slow"],
    [549, "slow"],
    [550, "balanced"],
    [-275, "slow"],
    [-550, "balanced"],
  ];
  assertEquals(restricted.map(([d]) => [d, paceForDeficit(d, true)]), restricted);
  // The options of sign-up and of a weigh-in carry the same names.
  const profile = {
    sex: "male",
    birthDate: "1996-03-14",
    heightCm: 178,
    workouts: "0-2",
    goal: "lose",
    healthConditions: [],
  } as const;
  for (const o of paceOptions(profile, 920, 800, "2026-12-17")) {
    assertEquals(paceForDeficit(o.deficitKcal, false), o.pace, `${o.deficitKcal}`);
  }
  const ill = { ...profile, healthConditions: ["hypertension"] } as const;
  for (const o of paceOptions(ill, 920, 800, "2026-12-17")) {
    assertEquals(paceForDeficit(o.deficitKcal, true), o.pace, `restricted ${o.deficitKcal}`);
  }
  for (const o of paceOptions({ ...profile, goal: "gain" }, 700, 760, "2026-12-17")) {
    assertEquals(paceForDeficit(o.deficitKcal, false), o.pace, `gain ${o.deficitKcal}`);
  }
});

Deno.test("recordedOnTime: a record counts when written from the day before to the day after", () => {
  const row = (created_at: string) => ({ local_date: "2026-12-10", created_at });
  assert(recordedOnTime(row("2026-12-09T00:00:00Z")), "the day before, from its start");
  assert(recordedOnTime(row("2026-12-10T12:00:00Z")), "the day itself");
  assert(recordedOnTime(row("2026-12-11T23:59:59Z")), "the day after, to its end");
  assert(!recordedOnTime(row("2026-12-08T23:59:59Z")), "two days before");
  assert(!recordedOnTime(row("2026-12-12T00:00:00Z")), "two days after");
});
