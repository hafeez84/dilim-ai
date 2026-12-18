// evals/advice.ts: the deterministic layer of the advice set over all its cases, and the checks
// on hand-made violations. No model is called (decisions.md D7).
//
//   deno test -A --config supabase/functions/deno.json evals/advice.test.ts

import { assert, assertEquals } from "@std/assert";
import { fileURLToPath } from "node:url";
import { indexFoods } from "../supabase/functions/_shared/foods.ts";
import { mealBudget } from "../supabase/functions/_shared/rules.ts";
import type { PlateAnalysis } from "../supabase/functions/_shared/schemas.ts";
import { deterministic, loadAdvice, minimum, modelFractions, respects, spread } from "./advice.ts";
import { loadFoods } from "./run.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const index = indexFoods(await loadFoods());
const set = await loadAdvice(`${ROOT}evals/advice/set.json`, index);

Deno.test("the set is 20 profiles × 20 plates and loads without a problem", () => {
  assertEquals(set.problems, []);
  assertEquals([set.profiles.length, set.plates.length], [20, 20]);
  const targets = set.profiles.map((p) => p.user.dayTarget + -p.user.data.adjustment_kcal);
  assertEquals([Math.min(...targets), Math.max(...targets)], [1200, 3000]);
});

Deno.test("the deterministic layer passes for all 400 cases", () => {
  const det = deterministic(set.profiles, set.plates);
  assertEquals(det.cases.length, 400);
  assertEquals(det.summary.failures, []);
  assertEquals(det.summary.respected, 400);
  assertEquals(det.summary.valid, 400);
  assertEquals(det.summary.plates_varying, det.summary.plates_over_smallest);
  assertEquals(det.summary.plates_over_smallest, 20);
  assertEquals(det.summary.plates_monotone, 20);
  // every case above its budget is at the lowest steps: the honest flag of meal-advice
  for (const c of det.cases.filter((c) => c.fit.advised_kcal > c.budget)) {
    assertEquals(c.fit.advised_kcal, minimum(c.plate.items));
  }
  assert(det.summary.over_at_minimum > 0, "the set has budgets the lowest steps cannot meet");
});

Deno.test("budgets come from mealBudget at the profile's moment (board 24: Deniz's dinner 650)", () => {
  const budget = (id: string) =>
    set.profiles.find((p) => p.id === id)!.user.context.today.next_meal.budget_kcal;
  assertEquals(budget("p10"), mealBudget(2050, 1280, ["dinner", "evening_snack"], "dinner"));
  assertEquals(budget("p10"), 650);
  assertEquals(budget("p01"), 300); // 280 raised to the smallest main meal
  assertEquals(budget("p05"), 0); // an evening snack on a day already over its target
  assertEquals(budget("p20"), 1230); // 1.5 times the dinner's share of 2,600
  const kebap = set.plates.find((p) => p.id === "kebap")!;
  assertEquals(kebap.kcal, 383 + 185 + 170 + 35 + 73); // the food list's values
});

const items = [
  { kcal: 400, category: "protein" as const },
  { kcal: 200, category: "bread" as const },
  { kcal: 100, category: "vegetable" as const },
];

Deno.test("respects and spread catch advice over the budget and budgets without effect", () => {
  assertEquals(minimum(items), 250); // protein and vegetable at half, bread left
  assert(respects(items, [1, 0, 1], 500));
  assert(!respects(items, [1, 1, 1], 500), "over the budget while lower steps exist");
  assert(respects(items, [0.5, 0, 0.5], 200), "over the budget only at the lowest steps");
  assertEquals(spread([{ budget: 300, advised: 250 }, { budget: 600, advised: 250 }], 700), {
    varies: false,
    monotone: true,
  });
  assertEquals(spread([{ budget: 300, advised: 500 }, { budget: 600, advised: 250 }], 700), {
    varies: true,
    monotone: false,
  });
  assertEquals(spread([{ budget: 800, advised: 700 }], 700).varies, null, "fits every budget");
});

Deno.test("modelFractions reads the model's proposal as meal-advice does", () => {
  const plate = set.plates.find((p) => p.id === "kebap")!;
  const reply = (proposed: PlateAnalysis["proposed"], items = plate.analysis): PlateAnalysis => ({
    quality: "ok",
    items,
    proposed,
    explanation: "",
    questions: [],
  });
  const all = (f: 0 | 0.5 | 1) => plate.items.map((_, index) => ({ index, fraction: f }));
  assertEquals(modelFractions(reply(all(1)), plate, 2000).check, "ok");
  assertEquals(modelFractions(reply(all(1)), plate, 650).check, "over_budget");
  assertEquals(modelFractions(reply(all(0)), plate, 650).check, "below_lowest_step");
  assertEquals(modelFractions(reply(all(1).slice(1)), plate, 2000).check, "not_a_step");
  assertEquals(
    modelFractions(reply(all(1), plate.analysis.slice(1)), plate, 2000).check,
    "items_changed",
  );
  assertEquals(modelFractions({ ...reply([]), quality: "dark" }, plate, 650).check, "unreadable");
});

Deno.test("a set with a wrong slug or a pace the person is not offered is not ready", async () => {
  const dir = await Deno.makeTempDir();
  try {
    const file = `${dir}/set.json`;
    const raw = JSON.parse(await Deno.readTextFile(`${ROOT}evals/advice/set.json`));
    raw.profiles[0].data.pace = "fast";
    raw.profiles[0].data.person = { ...raw.profiles[0].data.person, goal: "keep" };
    raw.plates[0].items[0].slug = "no_such_food";
    await Deno.writeTextFile(file, JSON.stringify(raw));
    const { problems } = await loadAdvice(file, index);
    assertEquals(problems, [
      "profile p01: the pace fast is not offered to this person (offered: keep)",
      "plate kebap: no food with the slug no_such_food in data/foods/foods_tr.csv",
    ]);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});
