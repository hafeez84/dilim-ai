// stats.ts: the statistics sheet of the weekly review (contracts/agent.md, WeekReview), one test per
// pattern key from hand-made rows, and T062 on the reference fixture with its history (D39; the
// database part needs the local stack).
//
//   deno test -A _shared/stats.test.ts

import { assertEquals } from "@std/assert";
import type { FoodCategory, MealSlot } from "./rules.ts";
import { loadStats, type StatsItem, type StatsMeal, statsSheet } from "./stats.ts";

const PLAN = { start_date: "2026-12-01", target_kcal: 2050, protein_g: 140 };
const TO = "2026-12-28";
const TZ = "Europe/Istanbul";
const TIMES: Record<MealSlot, string> = {
  breakfast: "08:15",
  lunch: "13:00",
  snack: "16:30",
  dinner: "19:30",
  evening_snack: "21:00",
  iftar: "17:00",
  sahur: "05:00",
};

const item = (kcal: number, change: Partial<StatsItem> = {}): StatsItem => ({
  name: "Ev yemeği",
  category: "mixed",
  kcal,
  protein_g: Math.round(kcal / 20), // 20% of the calories
  eaten_fraction: 1,
  ...change,
});

function meal(
  date: string,
  slot: MealSlot,
  items: StatsItem[],
  { budget = 700, time = TIMES[slot] }: { budget?: number | null; time?: string } = {},
): StatsMeal {
  return {
    local_date: date,
    eaten_at: `${date}T${time}:00+03:00`,
    slot,
    budget_kcal: budget,
    meal_items: items,
  };
}

/** A day logged within its budgets: four meals, 1,800 kcal, 90 g protein. */
const day = (date: string): StatsMeal[] => [
  meal(date, "breakfast", [item(450)]),
  meal(date, "lunch", [item(600)]),
  meal(date, "snack", [item(150)]),
  meal(date, "dinner", [item(600)]),
];

const sheet = (meals: StatsMeal[], plans = [PLAN], to = TO) =>
  statsSheet({ to, timezone: TZ, plans, meals });

Deno.test("the period: from the plan's start, at most 28 days; earlier meals do not count", () => {
  const over = (date: string) => meal(date, "dinner", [item(800)], { budget: 650 });
  assertEquals(
    sheet([over("2026-12-17"), over("2026-12-28")], [{
      ...PLAN,
      start_date: "2026-12-17",
    }]).dinner_over_budget,
    { count: 2, period_days: 12 },
  );
  const longAgo = [{ ...PLAN, start_date: "2026-09-01" }];
  assertEquals(
    sheet([over("2026-11-30"), over("2026-12-01"), over("2026-12-28")], longAgo)
      .dinner_over_budget,
    { count: 2, period_days: 28 },
    "30 November is the 29th day back",
  );
  assertEquals(sheet([over("2026-12-20")], []), {}, "no plan, no sheet");
});

Deno.test("lunch_over_budget: eaten above the meal's budget, or above its share of the day", () => {
  const meals = [
    meal("2026-12-20", "lunch", [item(700)], { budget: 650 }), // over
    meal("2026-12-21", "lunch", [item(650)], { budget: 650 }), // at the budget
    meal("2026-12-22", "lunch", [item(1000, { eaten_fraction: 0.5 })], { budget: 650 }), // 500
    meal("2026-12-23", "lunch", [item(630)], { budget: null }), // over dayPlan's 620
    meal("2026-12-24", "lunch", [item(620)], { budget: null }),
    meal("2026-12-25", "dinner", [item(900)], { budget: 650 }),
  ];
  assertEquals(sheet(meals).lunch_over_budget, { count: 2, period_days: 28 });
  assertEquals(sheet(meals).dinner_over_budget, { count: 1, period_days: 28 });
});

Deno.test("breakfast_skipped: a logged day without breakfast; a day with nothing does not count", () => {
  const meals = [
    ...day("2026-12-20"),
    ...day("2026-12-21").filter((m) => m.slot !== "breakfast"),
    meal("2026-12-22", "dinner", [item(600)]),
  ];
  assertEquals(sheet(meals).breakfast_skipped, { count: 2, period_days: 28 });
});

/** A fasting day logged within its budgets (D78): sahur, iftar and the evening snack, 2,050 kcal. */
const fastingDay = (date: string): StatsMeal[] => [
  meal(date, "sahur", [item(800)], { budget: 800 }),
  meal(date, "iftar", [item(900)], { budget: 900 }),
  meal(date, "evening_snack", [item(350)], { budget: 350, time: "22:30" }),
];

Deno.test("a fasting day (D80): never a skipped breakfast; sahur_skipped and iftar_over_budget", () => {
  const meals = [
    ...fastingDay("2026-12-20"),
    ...fastingDay("2026-12-21").filter((m) => m.slot !== "sahur"), // sahur skipped
    meal("2026-12-22", "iftar", [item(950)], { budget: 900 }), // sahur skipped, iftar over
    meal("2026-12-23", "iftar", [item(1000)], { budget: null }), // over dayPlan's 900, no sahur
    meal("2026-12-24", "sahur", [item(800)], { budget: 800 }), // iftar not logged: not skipped
    ...day("2026-12-25").filter((m) => m.slot !== "breakfast"), // a normal day without breakfast
  ];
  const s = sheet(meals);
  assertEquals(s.breakfast_skipped, { count: 1, period_days: 28 }, "only the normal day");
  assertEquals(s.sahur_skipped, { count: 3, period_days: 28 });
  assertEquals(s.iftar_over_budget, { count: 2, period_days: 28 });
  // the evening snack after iftar at 22:30 is the fasting day's plan, not a late-evening snack
  assertEquals(s.late_evening_snacks, undefined);
  assertEquals(sheet(day("2026-12-20")).sahur_skipped, undefined, "not on a normal day");
});

Deno.test("weekend_logging_drop: weekend days with fewer meals than the average weekday", () => {
  // A week from Monday 21 to Sunday 27 December: four meals on each weekday, two on Saturday.
  const week = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]
    .flatMap(day);
  const plan = [{ ...PLAN, start_date: "2026-12-21" }];
  const saturday = day("2026-12-26").slice(0, 2);
  assertEquals(
    sheet([...week, ...saturday, ...day("2026-12-27")], plan, "2026-12-27").weekend_logging_drop,
    { count: 1, period_days: 7 },
  );
  assertEquals(
    sheet([...week, ...day("2026-12-26"), ...day("2026-12-27")], plan, "2026-12-27")
      .weekend_logging_drop,
    undefined,
    "as many meals as on a weekday",
  );
});

Deno.test("late_evening_snacks: days with a snack from 22:00 to 04:00, in the user's time zone", () => {
  const meals = [
    meal("2026-12-20", "evening_snack", [item(150)], { time: "22:30" }),
    meal("2026-12-20", "evening_snack", [item(100)], { time: "23:15" }), // the same day
    meal("2026-12-21", "evening_snack", [item(150)], { time: "21:30" }), // not late
    meal("2026-12-22", "snack", [item(200)], { time: "01:10" }), // after midnight
    meal("2026-12-23", "dinner", [item(600)], { time: "23:00" }), // a late dinner, not a snack
  ];
  assertEquals(sheet(meals).late_evening_snacks, { count: 2, period_days: 28 });
  // In Lisbon the four snacks were eaten at 19:30, 20:15, 18:30 and 22:10.
  const lisbon = statsSheet({ to: TO, timezone: "Europe/Lisbon", plans: [PLAN], meals });
  assertEquals(lisbon.late_evening_snacks, { count: 1, period_days: 28 }, "only 22:10 is late");
});

Deno.test("low_protein_days: under 60% of the protein for the planned meals logged (healthScore)", () => {
  const low = (date: string, protein: number, kcal = 2000) =>
    meal(date, "dinner", [item(kcal, { protein_g: protein })], { budget: 2050 });
  const meals = [
    // dinner only: 31.5% of the day, 60% of 140 × 0.315 = 26.5 g
    low("2026-12-20", 26),
    low("2026-12-21", 27, 600),
    low("2026-12-22", 25, 500), // by calories eaten (500/2050) this was 20.5 g and not low
    ...day("2026-12-23").map((m) => ({ ...m, meal_items: [item(100, { protein_g: 20 })] })),
    // four meals, 94% of the day: 60% of 140 × 0.94 = 79 g; 80 g is enough
    meal("2026-12-24", "dinner", [item(2000, { protein_g: 200, eaten_fraction: 0.25 })]),
    meal("2026-12-25", "iftar", [item(900, { protein_g: 36 })]), // 44%: 60% of 61.6 g = 37 g
  ];
  assertEquals(sheet(meals).low_protein_days, { count: 3, period_days: 28 });
});

Deno.test("low_water_days: days with water logged under the goal of 2,000 ml", () => {
  const water = [
    { local_date: "2026-12-20", ml: 1000 },
    { local_date: "2026-12-20", ml: 500 },
    { local_date: "2026-12-21", ml: 2000 },
    { local_date: "2026-12-22", ml: 250 },
  ];
  const result = statsSheet({ to: TO, timezone: TZ, plans: [PLAN], meals: [], water });
  assertEquals(result.low_water_days, { count: 2, period_days: 28 });
  assertEquals(sheet([]).low_water_days, undefined, "no water logged is not known to be low");
});

Deno.test("prefers_ and avoids_<food group>: eaten on three in four logged days, or on one", () => {
  const with_ = (date: string, ...categories: FoodCategory[]) =>
    meal(date, "lunch", categories.map((category) => item(100, { category })));
  const meals = [
    with_("2026-12-20", "vegetable", "bread", "fruit", "mixed"),
    with_("2026-12-21", "vegetable", "bread", "mixed"),
    with_("2026-12-22", "vegetable", "mixed", "drink"),
    with_("2026-12-23", "protein", "mixed", "drink"),
    meal("2026-12-24", "dinner", [item(100, { category: "dairy", eaten_fraction: 0 })]),
  ];
  const result = sheet(meals);
  const groups = Object.keys(result).filter((key) => /^(prefers|avoids)_/.test(key)).sort();
  const period = 28;
  assertEquals(
    Object.fromEntries(groups.map((key) => [key, result[key]])),
    {
      // logged on five days; dairy left on its plate on the fifth
      avoids_dairy: { count: 5, period_days: period },
      avoids_fat: { count: 5, period_days: period },
      avoids_fruit: { count: 4, period_days: period },
      avoids_grain: { count: 5, period_days: period },
      avoids_protein: { count: 4, period_days: period },
      avoids_sugary_drink: { count: 5, period_days: period },
      avoids_sweet: { count: 5, period_days: period },
    },
    "vegetables on 3 of 5 days and bread on 2 are neither; mixed dishes and drinks are no group",
  );
  const daily = sheet(["2026-12-20", "2026-12-21", "2026-12-22"].map((d) => with_(d, "vegetable")));
  assertEquals(daily.prefers_vegetable, { count: 3, period_days: period });
});

Deno.test("eats_out_often: meals with a dish usually bought out (kebap, döner, pide, ...)", () => {
  const meals = [
    meal("2026-12-20", "dinner", [item(380, { name: "Adana kebap" }), item(170)]),
    meal("2026-12-21", "lunch", [item(480, { name: "Tavuk dürüm" })]),
    meal("2026-12-21", "dinner", [item(430, { name: "Et Döner" })]),
    meal("2026-12-22", "lunch", [item(350, { name: "Lahmacun" })]),
    meal("2026-12-23", "dinner", [item(320, { name: "Izgara köfte" })]),
    meal("2026-12-24", "dinner", [item(700, { name: "Pizza Margherita" })]),
  ];
  assertEquals(sheet(meals).eats_out_often, { count: 5, period_days: 28 });
});

Deno.test("sweets_frequent: days with a sweet or a sugary drink eaten", () => {
  const meals = [
    meal("2026-12-20", "snack", [item(330, { name: "Baklava", category: "sweet" })]),
    meal("2026-12-20", "dinner", [item(140, { name: "Kola", category: "sugary_drink" })]),
    meal("2026-12-21", "lunch", [item(140, { name: "Kola", category: "sugary_drink" })]),
    meal("2026-12-22", "snack", [item(330, { category: "sweet", eaten_fraction: 0 })]),
  ];
  assertEquals(sheet(meals).sweets_frequent, { count: 2, period_days: 28 });
});

Deno.test("a sheet holds only the patterns that happened", () => {
  const plan = [{ ...PLAN, start_date: TO }];
  assertEquals(sheet([], plan), {});
  const keys = Object.keys(sheet(day(TO), plan));
  assertEquals(keys.filter((key) => !key.startsWith("avoids_")), [], "a day within its budgets");
});

Deno.test("T062: the reference fixture's twelve days give dinner_over_budget 4 in 12", async () => {
  const { createReference, removeUser, STORY_DAY } = await import(
    "../../tests/fixtures/reference.ts"
  );
  const email = `stats-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email, { history: true });
    const result = await loadStats(id, STORY_DAY.date);
    assertEquals(result.dinner_over_budget, { count: 4, period_days: 12 });
    assertEquals(result.weekend_logging_drop, { count: 4, period_days: 12 }, "board 26");
    assertEquals(result.lunch_over_budget, undefined);
    assertEquals(result.breakfast_skipped, undefined);
  } finally {
    await removeUser(email);
  }
});
