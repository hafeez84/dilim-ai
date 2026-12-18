// evals/menus.ts: the set and its requests as the menu function builds them, the canned weeks of
// stub.ts through menuCheck.ts for every profile (free), and the measures. No model is called
// (decisions.md D7).
//
//   deno test -A --config supabase/functions/deno.json evals/menus.test.ts

import { assert, assertEquals } from "@std/assert";
import { fileURLToPath } from "node:url";
import { dayPlan, mealBudget } from "../supabase/functions/_shared/rules.ts";
import { cannedLayer, loadMenus, rulesOf } from "./menus.ts";
import { loadFoods } from "./run.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const set = await loadMenus(`${ROOT}evals/menus/set.json`, await loadFoods());
const byId = (id: string) => set.profiles.find((p) => p.id === id)!;
const layer = await cannedLayer(set.profiles, set.foods!, set.stub!);
const cannedOf = (id: string) => layer.find((c) => c.profile.id === id)!;

Deno.test("30 profiles: every exclusion alone and in combinations, Ramadan listed not run", () => {
  assertEquals(set.problems, []);
  assertEquals(set.profiles.length, 30);
  const exclusions = set.profiles.map((p) => p.user.data.person.exclusions.join("+"));
  for (const e of ["meat_poultry", "seafood", "gluten", "lactose", "nuts"]) {
    assert(exclusions.includes(e), `${e} alone`);
  }
  assert(exclusions.filter((e) => e.includes("+")).length >= 5, "combinations");
  const ramadan = set.profiles.filter((p) => p.ramadan);
  assertEquals(ramadan.length, 4);
  assert(ramadan.every((p) => p.req === null), "the Ramadan profiles are not run (story 10)");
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

Deno.test("the canned weeks pass for every profile they can serve, except the 1,200 kcal plan", () => {
  for (const c of layer.filter((c) => c.profile.servable)) {
    if (c.profile.id === "m17") continue;
    assert(c.settled.stage !== "failed", `${c.profile.id}: ${c.settled.last.join("; ")}`);
    assertEquals(c.measured.excluded, [], c.profile.id);
    for (const d of c.measured.days) assert(Math.abs(d.off_pct) <= 5, `${c.profile.id} ${d.date}`);
    for (const p of c.measured.protein) assert(p.pct >= 90, `${c.profile.id} ${p.date}`);
    assert(c.measured.max_repeat <= 2, c.profile.id);
  }
  // A finding, kept as it is: the lowest plan's protein target is capped at 35% of its calories,
  // so 90% of it is 31.5%; the canned weeks, made for 2,050 kcal, miss it.
  assertEquals(rulesOf(cannedOf("m17").settled.last), ["protein"]);
  // The others hold a food the user excludes, and the checks refuse it.
  for (const c of layer.filter((c) => !c.profile.servable)) {
    assertEquals(c.settled.stage, "failed", c.profile.id);
    assert(rulesOf(c.settled.last).includes("exclusion"), c.profile.id);
  }
});

Deno.test("the measures: protein over the lower target, how new a change is", () => {
  // heart or kidney disease: the canned weeks give far more than the 65 g target
  const kidney = cannedOf("m14").measured;
  assert(Math.max(...kidney.protein.map((p) => p.pct)) > 150, "no upper limit on protein yet");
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
      "2026-12-28: the day has 80 g protein; it needs at least 126 g",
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
      "repetition",
      "change",
    ],
  );
});
