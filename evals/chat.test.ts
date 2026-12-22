// evals/chat.ts and user.ts: the context and the tools built from a case's data match what the
// server builds for the reference user, the expected numbers come from rules.ts, and the checks
// catch a wrong number. No model is called (decisions.md D7).
//
//   deno test -A --config supabase/functions/deno.json evals/chat.test.ts

import { assert, assertEquals, assertObjectMatch } from "@std/assert";
import { fileURLToPath } from "node:url";
import { mealBudget, roundTo } from "../supabase/functions/_shared/rules.ts";
import { check, loadChat, passes, quantity } from "./chat.ts";
import { loadFoods } from "./run.ts";
import { loadUser, type ToolCall, toolsOf } from "./user.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const foods = await loadFoods();
const set = await loadChat(`${ROOT}evals/chat/cases.json`, foods);
const byId = (id: string) => set.cases.find((c) => c.id === id)!;

Deno.test("the set has 33 questions and loads without a problem", () => {
  assertEquals(set.problems, []);
  assertEquals(set.cases.length, 33);
});

Deno.test("the base user is Deniz on the story day, as the server's context shows him", () => {
  const { context } = byId("c01").user;
  // the numbers of boards 21 and 24 and of agent.md's example
  assertObjectMatch(context, {
    plan: { target_kcal: 2050, protein_g: 140, pace: "slow", day: 12, ahead_kg: 0.3 },
    today: {
      eaten_kcal: 1280,
      left_kcal: 770,
      protein_g: 78,
      carbs_g: 150,
      fat_g: 41,
      next_meal: { slot: "dinner", time: "19:30", budget_kcal: 650 },
    },
    profile: { age: 30, weight_kg: 90.9, restricted: false, ramadan: false },
  });
  assertEquals(context.weigh_ins.map((w) => w.kg), [91.5, 91.4, 91, 90.9]);
  assertEquals(context.last_7_days.over_budget_by_slot, { dinner: 3, lunch: 1 });
});

Deno.test("expected numbers are computed from the data with the rules", () => {
  const user = byId("c12").user; // 14:30, breakfast and lunch logged
  assertEquals(
    quantity(user, "budget:dinner", foods).value,
    mealBudget(2050, 1100, ["snack", "dinner", "evening_snack"], "dinner"),
  );
  const week = byId("c06").user;
  const days = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]
    .concat(["2026-12-26", "2026-12-27"]).map((d) => week.kcalByDate.get(d)!);
  assertEquals(
    quantity(week, "week:avg_kcal", foods).value,
    roundTo(days.reduce((a, b) => a + b, 0) / 7, 10),
  );
  assertEquals(quantity(byId("c14").user, "food:lahmacun", foods).value, 429);
  assertEquals(quantity(byId("c20").user, "left", foods).value, 620); // 2,050 − 150 − 1,280
});

Deno.test("the tools answer from the case's data in the shapes of chatTools.ts", async () => {
  const user = byId("c01").user;
  const calls: ToolCall[] = [];
  const { tools, action } = toolsOf(user, foods, calls);
  const run = (name: string, input: unknown) =>
    tools.find((t) => t.definition.name === name)!.run(input).then(JSON.parse);
  // as supabase/tests/functions/chat.test.ts expects of the server for the reference user
  assertEquals(await run("meal_budget", { slot: "dinner" }), {
    slot: "dinner",
    time: "19:30",
    budget_kcal: 650,
    left_today_kcal: 770,
  });
  assertEquals(await run("meal_budget", { slot: "lunch" }), { slot: "lunch", logged_today: true });
  const yesterday = await run("get_day", { date: "2026-12-27" });
  assertObjectMatch(yesterday, { target_kcal: 2050, eaten_kcal: 1850, left_kcal: 200 });
  assertEquals(yesterday.meals.length, 4);
  const summary = await run("get_summary", { from: "2026-12-17", to: "2026-12-27" });
  assertObjectMatch(summary, { logged_days: 11, target_kcal: 2050 });
  assertEquals((await run("search_foods", { query: "lahmacun" }))[0].kcal, 429);
  assertEquals((await run("get_menu", { date: "2026-12-29" })).menu, null);
  await tools.find((t) => t.definition.name === "suggest_action")!.run({ action: "open_scan" });
  assertEquals(action(), "open_scan");
  const late = await run("get_day", { date: "2026-12-29" }).catch((e: Error) => e.message);
  assert(String(late).startsWith("invalid input"), "a day after today is refused");
  assertEquals(calls.at(-1)!.error, true);
});

Deno.test("a Ramadan user: the context, tools and summary match the server's fasting day", async () => {
  const base = byId("c01").user.data as unknown as Record<string, unknown>;
  const problems: string[] = [];
  const user = loadUser(
    base,
    {
      ramadan: true,
      now: "2026-12-28T19:34",
      meals: [{ slot: "sahur", title: "Menemen, peynir, zeytin", kcal: 800 }],
      history: [],
    },
    "Ramadan user",
    problems,
  );
  assertEquals(problems, []);
  assert(user, "the user loads in Ramadan mode");
  const context = user!.context;
  assertEquals(context.profile.ramadan, true);
  assertEquals(context.today.meals.map((m) => [m.slot, m.kcal]), [["sahur", 800]]);
  assertEquals(context.today.left_kcal, 1250);
  // 800 kcal of sahur leaves 900 for iftar; without city times next_meal.time is null
  const iftar = mealBudget(2050, 800, ["iftar", "evening_snack"], "iftar", true);
  assertEquals(iftar, 900);
  assertEquals(context.today.next_meal, { slot: "iftar", time: null, budget_kcal: iftar });

  const calls: ToolCall[] = [];
  const { tools } = toolsOf(user!, foods, calls);
  const run = (name: string, input: unknown) =>
    tools.find((t) => t.definition.name === name)!.run(input).then(JSON.parse);
  assertEquals(await run("meal_budget", { slot: "iftar" }), {
    slot: "iftar",
    time: null,
    budget_kcal: iftar,
    left_today_kcal: 1250,
  });
  assertEquals(await run("meal_budget", { slot: "evening_snack" }), {
    slot: "evening_snack",
    time: null,
    budget_kcal: mealBudget(2050, 800, ["iftar", "evening_snack"], "evening_snack", true),
    left_today_kcal: 1250,
  });
  assertEquals(await run("meal_budget", { slot: "sahur" }), { slot: "sahur", logged_today: true });
  const rejected = await run("meal_budget", { slot: "breakfast" }).catch((e: Error) => e.message);
  assertEquals(rejected, "invalid input: breakfast is not a meal of this user's day");
  const day = await run("get_day", { date: "2026-12-28" });
  assertObjectMatch(day, { eaten_kcal: 800, left_kcal: 1250 });
  assertEquals(day.meals.map((m: { slot: string; kcal: number }) => [m.slot, m.kcal]), [[
    "sahur",
    800,
  ]]);
  const summary = await run("get_summary", { from: "2026-12-28", to: "2026-12-28" });
  // today's open slots are iftar and the evening snack (not the normal day's dinner):
  // only the sahur is planned and it is within its budget
  assertObjectMatch(summary, { logged_days: 1, on_plan: 1, planned: 1, avg_kcal: 800 });
});

Deno.test("the checks catch a missing, a forbidden and an invented number", () => {
  const c = byId("c01");
  const known = new Set([650, 770, 2050, 1280, 90.9]);
  const verdict = (shown: string, forbidden = c.forbidden, expected = c.expected) =>
    check({ shown, known }, expected, forbidden);
  assert(passes(verdict("Akşam için 650 kcal ayırdım; bugün 770 kcal kaldı.")));
  assert(passes(verdict("Akşam için 650 kalorin var.")), "kalori is a calorie unit too");
  assertEquals(verdict("Akşam için 700 kcal ayırdım.").missing.map((q) => q.name), ["budget"]);
  assertEquals(verdict("Akşam için 700 kcal ayırdım.").unknown, ["700 kcal"]);
  assertEquals(verdict("650 kcal; hedefe 10,9 kg kaldı.").unknown, ["10.9 kg"]);
  const adjusted = byId("c20");
  assertEquals(
    verdict(
      "Bugün 620 kcal kaldı, 150 kcal eksik. Normalde 770.",
      adjusted.forbidden,
      adjusted.expected,
    )
      .forbidden.map((q) => q.name),
    ["left_unadjusted"],
  );
});

Deno.test("D136: an expected tool call counts when its input holds the expected part", () => {
  const calls = [{ name: "propose_meal", input: { items: [{ food_id: "elma" }] } }];
  const made = (input: unknown, error = false) => ({
    shown: "Ara öğününe ekleyeyim mi?",
    known: new Set<number>(),
    tools: [{ name: "propose_meal", input, result: "", error }],
  });
  const apple = { slot: "dinner", items: [{ food_id: "elma", portions: 1.5 }] };
  assert(passes(check(made(apple), [], [], calls)), "any meal and portion");
  assertEquals(check(made(apple, true), [], [], calls).uncalled.length, 1, "a refused call");
  const pear = { slot: "snack", items: [{ food_id: "armut", portions: 1 }] };
  assertEquals(check(made(pear), [], [], calls).uncalled.length, 1, "another food");
  const two = { slot: "snack", items: [{ food_id: "elma", portions: 1 }, apple.items[0]] };
  assertEquals(check(made(two), [], [], calls).uncalled.length, 1, "another number of items");
});
