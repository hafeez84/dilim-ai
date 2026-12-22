// evals/menus.ts: the set and its requests as the menu function builds them, the canned weeks of
// stub.ts through menuCheck.ts for every profile (free), and the measures. No model is called
// (decisions.md D7).
//
//   deno test -A --config supabase/functions/deno.json evals/menus.test.ts

import { assert, assertEquals } from "@std/assert";
import { fileURLToPath } from "node:url";
import { scaled } from "../supabase/functions/_shared/foods.ts";
import { type MenuMeal, normalize, violations } from "../supabase/functions/_shared/menuCheck.ts";
import { dayPlan, mealBudget, RAMADAN_DAY } from "../supabase/functions/_shared/rules.ts";
import { cannedMenu } from "../supabase/functions/_shared/stub.ts";
import { cannedLayer, loadMenus, measure, rulesOf } from "./menus.ts";
import { loadFoods } from "./run.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const set = await loadMenus(`${ROOT}evals/menus/set.json`, await loadFoods());
const byId = (id: string) => set.profiles.find((p) => p.id === id)!;
const layer = await cannedLayer(set.profiles, set.foods!, set.stub!);
const cannedOf = (id: string) => layer.find((c) => c.profile.id === id)!;

Deno.test("31 profiles: every exclusion alone and in combinations, four in Ramadan mode", () => {
  assertEquals(set.problems, []);
  assertEquals(set.profiles.length, 31);
  const exclusions = set.profiles.map((p) => p.user.data.person.exclusions.join("+"));
  for (const e of ["meat_poultry", "seafood", "gluten", "lactose", "nuts"]) {
    assert(exclusions.includes(e), `${e} alone`);
  }
  assert(exclusions.filter((e) => e.includes("+")).length >= 5, "combinations");
  const ramadan = set.profiles.filter((p) => p.ramadan);
  assertEquals(ramadan.length, 4);
  for (const p of ramadan) {
    assert(p.req !== null, `${p.id} builds a fasting request`);
    assertEquals(p.req?.ramadan, true, p.id);
    assertEquals(p.prompt?.ramadan, true, p.id);
  }
  assert(set.profiles.some((p) => p.user.data.person.conditions.includes("heart_kidney")));
  assert(set.profiles.some((p) => p.user.plan.deficitKcal === 0), "a plan that keeps the weight");
  assert(set.profiles.some((p) => p.kind === "change"));
  assert(set.profiles.some((p) => (p.req?.avoid.length ?? 0) > 0), "an avoid list");
});

Deno.test("requests as the menu function builds them: the whole week, a day partly eaten", () => {
  const monday = byId("m01").req!;
  assertEquals(monday.fill.length, 35);
  assertEquals(monday.fill.slice(0, 5).map((t) => t.kcal), Object.values(dayPlan(2050, false)));
  assertEquals([monday.targetKcal, monday.proteinG, monday.eatenDays], [2050, 140, []]);

  // Thursday 13:00 with a breakfast of 450 kcal: the rest of Thursday from what mealBudget
  // leaves, then three whole days
  const thursday = byId("m20").req!;
  assertEquals(thursday.fill[0], {
    date: "2026-12-31",
    slot: "lunch",
    kcal: mealBudget(2050, 450, ["lunch", "snack", "dinner", "evening_snack"], "lunch"),
  });
  assertEquals(thursday.fill.length, 4 + 15);
  assertEquals(thursday.eatenDays, ["2026-12-31"]);
  // Saturday 20:00: that dinner (open until 21:30), the evening snack and Sunday
  assertEquals(byId("m21").req!.fill.length, 2 + 5);

  // D54: heart or kidney disease lowers the protein target the menu is held to
  assertEquals(byId("m14").req!.proteinG, 65);
  // a change carries the main dishes of the meals it replaces, and keeps the past ones
  const change = byId("m23").req!;
  assertEquals(change.kind, "change");
  assert(change.previousMains.length > 0 && change.kept.length > 0);
  assertEquals(change.fill[0]!.date, "2026-12-29");
});

Deno.test("Ramadan profiles ask for the fasting week: a valid menu passes, breakfast fails", () => {
  const m27 = byId("m27");
  const req = m27.req!;
  const plan = dayPlan(2050, true);
  // Monday 07:00 is past sahur's open window (imsak+30 with the stand-ins): iftar and the evening
  // snack on Monday, then all three of the fasting day Tuesday to Sunday.
  assertEquals(req.fill.filter((t) => t.date === "2026-12-28").map((t) => t.slot), [
    "iftar",
    "evening_snack",
  ]);
  assertEquals(req.fill.filter((t) => t.date === "2026-12-29").map((t) => t.slot), [
    "sahur",
    "iftar",
    "evening_snack",
  ]);
  assertEquals(req.fill.length, 20);
  assertEquals(
    req.fill.filter((t) => t.date === "2026-12-29").map((t) => t.kcal),
    [plan.sahur!, plan.iftar!, plan.evening_snack!],
  );
  assert(req.fill.every((t) => (RAMADAN_DAY as readonly string[]).includes(t.slot)));
  assertEquals(req.eatenDays, ["2026-12-28"]);

  const menu = normalize(cannedMenu(m27.prompt!, set.stub!), req, set.foods!, "tr");
  assertEquals(violations(menu, req, set.foods!), []);
  const sahur = menu.findIndex((m) => m.date === "2026-12-29" && m.slot === "sahur");
  const breakfast = menu.map((m, i) => i === sahur ? { ...m, slot: "breakfast" as const } : m);
  const problems = violations(breakfast, req, set.foods!);
  assert(problems.includes("the sahur of 2026-12-29 is missing"), problems.join("; "));
  assertEquals(rulesOf(problems), ["missing", "slot"]);
});

Deno.test("the canned weeks pass for every profile they can serve, except two known findings", () => {
  const kidney = ["m14", "m25", "m29"]; // heart or kidney disease: too much protein (D62)
  for (const c of layer.filter((c) => c.profile.servable)) {
    if (c.profile.id === "m17" || kidney.includes(c.profile.id)) continue;
    assert(c.settled.step !== "failed", `${c.profile.id}: ${c.settled.last.join("; ")}`);
    assertEquals(c.measured.excluded, [], c.profile.id);
    for (const d of c.measured.days) assert(Math.abs(d.off_pct) <= 5, `${c.profile.id} ${d.date}`);
    for (const p of c.measured.protein) assert(p.pct >= 90, `${c.profile.id} ${p.date}`);
    assert(c.measured.max_repeat <= 2, c.profile.id);
  }
  // A finding, kept as it is: the lowest plan's protein target is capped at 35% of its calories,
  // so 90% of it is 31.5%; the canned weeks, made for 2,050 kcal, miss it.
  assertEquals(rulesOf(cannedOf("m17").settled.last), ["protein"]);
  // D62: the canned weeks, made for 140 g of protein, give far more than 130% of a heart or kidney
  // user's target, and the checks refuse them; scaling does not mend protein.
  for (const id of kidney) {
    assertEquals(cannedOf(id).settled.step, "failed", id);
    assertEquals(rulesOf(cannedOf(id).settled.last), ["protein_max"], id);
  }
  // The others hold a food the user excludes, and the checks refuse it.
  for (const c of layer.filter((c) => !c.profile.servable)) {
    assertEquals(c.settled.step, "failed", c.profile.id);
    assert(rulesOf(c.settled.last).includes("exclusion"), c.profile.id);
  }
});

Deno.test("the measures: protein against both limits, how new a change is", () => {
  // heart or kidney disease: the day's limits are 90% and 130% of the 65 g target (D62)
  const kidney = cannedOf("m14").measured.protein;
  assert(kidney.every((p) => p.max_g !== null && p.g > p.max_g), "every canned day is above");
  assertEquals([kidney[0]!.min_g, kidney[0]!.max_g], [58.5, 84.5]);
  assert(cannedOf("m01").measured.protein.every((p) => p.max_g === null), "no upper limit else");
  // a change of week A is week B: every new main dish differs from the replaced ones
  assertEquals(cannedOf("m23").measured.fresh_pct, 100);
  assertEquals(cannedOf("m01").measured.fresh_pct, null);
});

Deno.test("each violation is named by the rule it breaks", () => {
  assertEquals(
    rulesOf([
      "the dinner of 2026-12-28 is missing",
      "2026-12-28 lunch: Kazan has an impossible amount",
      "2026-12-28 snack: Menemen is not served at snack (food list, slots)",
      "2026-12-28 dinner: Kuru fasulye contains gluten, which the user excludes",
      "2026-12-28 breakfast: Jambon contains pork",
      "2026-12-28 dinner: Izgara köfte is on the user's avoid list",
      "2026-12-28: the menu's meals of the day total 2400 kcal; they must be between 1948 and 2152 kcal",
      "2026-12-28: too little protein: the day has 80 g; it needs at least 126 g",
      "2026-12-28: too much protein: the day has 150 g; at most 84.5 g for this user's plan " +
      "(heart or kidney condition)",
      "Izgara köfte is the main dish of 3 meals; at most 2 a week",
      "only 2 of 10 main dishes differ from the replaced menu; at least 70% must",
    ]),
    [
      "missing",
      "amount",
      "slot",
      "exclusion",
      "pork",
      "avoid",
      "day_total",
      "protein",
      "protein_max",
      "repetition",
      "change",
    ],
  );
});

Deno.test("measured, not violations (D138): sodium a day, vegetable days, calcium days, the top snack", () => {
  const foods = set.foods!;
  const req = {
    ...byId("m31").req!,
    fill: byId("m31").req!.fill.filter((t) => t.date <= "2026-12-29"),
  };
  const meal = (date: string, slot: MenuMeal["slot"], ...parts: [string, number][]): MenuMeal => {
    const items = parts.map(([slug, grams]) => {
      const f = foods.get(slug)!;
      return {
        food_id: f.id,
        name: f.name_tr,
        portion_label: "",
        grams,
        kcal: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
      };
    });
    return { date, slot, title: "t", note: "", items, kcal: 0 };
  };
  const meals = [
    // Monday: beans (calcium) with a salad, which is no vegetable dish; Tuesday: leek (both)
    meal("2026-12-28", "dinner", ["kuru_fasulye_etsiz", 250], ["mevsim_salata", 200]),
    meal("2026-12-28", "snack", ["elma", 150]),
    meal("2026-12-29", "lunch", ["zeytinyagli_pirasa", 300]),
    meal("2026-12-29", "snack", ["elma", 150]),
  ];
  const m = measure(meals, req, foods);
  const na = (slug: string, grams: number) => scaled(foods.get(slug)!, grams).sodium_mg;
  const monday = na("kuru_fasulye_etsiz", 250) + na("mevsim_salata", 200) + na("elma", 150);
  const tuesday = na("zeytinyagli_pirasa", 300) + na("elma", 150);
  assertEquals(m.sodium_mg, { min: Math.min(monday, tuesday), max: Math.max(monday, tuesday) });
  assertEquals([m.veg_days, m.calcium_days], [1, 2]);
  assertEquals(m.top_snack, { key: "elma", n: 2 });
  // m31: hypertension reaches the model through profile.conditions
  assertEquals(byId("m31").user.data.person.conditions, ["hypertension"]);
});
