// menuCheck.ts without the database (contracts/agent.md, WeekMenu): the checks of a menu against
// the food list as data/foods/foods_tr.csv holds it (the seed of the foods table), the scaling of
// a nearly valid day, and the canned weeks of the stub (D48) for the reference user.
//
//   deno test -A _shared/menuCheck.test.ts

import { assert, assertEquals } from "@std/assert";
import { scaled } from "./foods.ts";
import {
  type Exclusion,
  mainDish,
  MENU_RULES,
  type MenuFood,
  menuFoods,
  type MenuMeal,
  type MenuRequest,
  normalize,
  scaleDays,
  violations,
} from "./menuCheck.ts";
import { dayPlan, macros, type MealSlot, PARAMS, RAMADAN_DAY } from "./rules.ts";
import type { WeekMenu } from "./schemas.ts";
import { cannedMenu, STUB_WEEKS, stubFoods } from "./stub.ts";
import { menuLines, type MenuPrompt, menuSystem } from "./prompts/menu.ts";

// The food list --------------------------------------------------------------------------------

const CSV = new URL("../../../data/foods/foods_tr.csv", import.meta.url);

/** foods_tr.csv as the foods table holds it; the id stands for the row's uuid. */
function loadFoods(): MenuFood[] {
  const [head, ...rows] = Deno.readTextFileSync(CSV).trim().split("\n");
  const columns = head!.split(";");
  return rows.map((row) => {
    const v = Object.fromEntries(row.split(";").map((cell, i) => [columns[i], cell]));
    const list = (cell: string) => cell.split(" ").filter(Boolean);
    return {
      id: `id-${v.slug}`,
      slug: v.slug!,
      name_tr: v.name_tr!,
      name_en: v.name_en || null,
      name_de: v.name_de || null,
      category: v.category as MenuFood["category"],
      portion_label_tr: v.portion_label_tr!,
      portion_label_en: v.portion_label_en || null,
      portion_label_de: v.portion_label_de || null,
      portion_g: Number(v.portion_g),
      kcal: Number(v.kcal),
      protein_g: Number(v.protein_g),
      carbs_g: Number(v.carbs_g),
      fat_g: Number(v.fat_g),
      fiber_g: Number(v.fiber_g),
      sugar_g: Number(v.sugar_g),
      sodium_mg: Number(v.sodium_mg),
      contains: list(v.contains!) as Exclusion[],
      in_season: v.in_season ? list(v.in_season).map(Number) : null,
      menu_slots: list(v.menu_slots!) as MealSlot[],
    };
  });
}

const FOODS = menuFoods(loadFoods());
const food = (slug: string) => FOODS.get(slug)!;

// The reference user ---------------------------------------------------------------------------

const TARGET = 2050;
const PROTEIN = 140;
const SLOTS: MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
const WEEK = [
  "2026-12-28",
  "2026-12-29",
  "2026-12-30",
  "2026-12-31",
  "2027-01-01",
  "2027-01-02",
  "2027-01-03",
];
const PLAN = dayPlan(TARGET, false);

/** The whole story week to fill, each meal at its share of the day (rules.ts dayPlan). */
const FULL_WEEK = WEEK.flatMap((date) => SLOTS.map((slot) => ({ date, slot, kcal: PLAN[slot]! })));

function request(over: Partial<MenuRequest> = {}): MenuRequest {
  return {
    kind: "week",
    targetKcal: TARGET,
    proteinG: PROTEIN,
    fill: FULL_WEEK,
    kept: [],
    previousMains: [],
    exclusions: ["seafood"],
    avoid: [],
    ...over,
  };
}

/** The prompt request the stub reads for `req` (what prompts/menu.ts sends). */
function prompt(req: MenuRequest): MenuPrompt {
  return {
    kind: req.kind,
    month: 12,
    protein_g: req.proteinG,
    meals_to_fill: req.fill,
    kept: req.kept.map((m) => ({
      date: m.date,
      slot: m.slot,
      title: m.title,
      kcal: m.kcal,
      main_dish: mainDish(m, FOODS).key,
    })),
    previous_main_dishes: req.previousMains,
    exclusions: req.exclusions,
    avoid: req.avoid,
    notes: [],
    ...(req.ramadan ? { ramadan: true as const } : {}),
  };
}

type Item = WeekMenu["days"][number]["meals"][number]["items"][number];

/** A reply item naming a food of the list; the model's numbers are replaced by the list's. */
const listed = (slug: string, grams: number): Item => ({
  food_id: slug,
  name: slug,
  portion_label: "",
  grams,
  kcal: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
});

/** A reply item outside the list: the model's own estimate. */
const unlisted = (name: string, grams: number, kcal: number, protein_g: number): Item => ({
  food_id: null,
  name,
  portion_label: `${grams} g`,
  grams,
  kcal,
  protein_g,
  carbs_g: 0,
  fat_g: 0,
});

/** One meal of a reply on `date`. */
function reply(date: string, slot: MealSlot, ...items: Item[]): WeekMenu {
  return { days: [{ date, meals: [{ slot, title: "Test", note: "", items }] }] };
}

/** The canned week A for the whole story week, checked. */
function weekA(req = request()) {
  const meals = normalize(cannedMenu(prompt(req)), req, FOODS, "tr");
  return { meals, problems: violations(meals, req, FOODS) };
}

const daySum = (meals: MenuMeal[], date: string) =>
  meals.filter((m) => m.date === date).reduce((s, m) => s + m.kcal, 0);

// normalize ------------------------------------------------------------------------------------

Deno.test("a listed food takes the list's name, numbers and portion; the model's are dropped", () => {
  const req = request({ fill: [{ date: WEEK[0]!, slot: "dinner", kcal: 650 }] });
  const [meal] = normalize(
    reply(WEEK[0]!, "dinner", { ...listed("izgara_kofte", 120), kcal: 999, name: "Köfte" }, {
      ...listed("cacik", 150),
    }),
    req,
    FOODS,
    "en",
  );
  const kofte = scaled(food("izgara_kofte"), 120);
  const cacik = scaled(food("cacik"), 150);
  assertEquals(meal!.items[0], {
    food_id: "id-izgara_kofte",
    name: "Grilled meatballs",
    portion_label: "4 pieces (120 g)",
    grams: 120,
    kcal: kofte.kcal,
    protein_g: kofte.protein_g,
    carbs_g: kofte.carbs_g,
    fat_g: kofte.fat_g,
  });
  assertEquals(meal!.items[1]!.portion_label, "150 g", "grams other than the portion: in grams");
  assertEquals(meal!.kcal, kofte.kcal + cacik.kcal, "the meal is the sum of its items");
});

Deno.test("an id that is not in the list leaves the item unlisted, with the model's numbers", () => {
  const req = request({ fill: [{ date: WEEK[0]!, slot: "snack", kcal: 180 }] });
  const [meal] = normalize(
    reply(WEEK[0]!, "snack", { ...unlisted("Kızarmış nohut", 40, 150, 7), food_id: "invented" }),
    req,
    FOODS,
    "tr",
  );
  assertEquals(meal!.items[0]!.food_id, null);
  assertEquals(meal!.items[0]!.kcal, 150);
});

Deno.test("meals that were not asked for are left out; a note with a calorie number is emptied", () => {
  const req = request({ fill: [{ date: WEEK[0]!, slot: "snack", kcal: 180 }] });
  const menu: WeekMenu = {
    days: [{
      date: WEEK[0]!,
      meals: [
        {
          slot: "snack",
          title: "Yoğurt",
          note: "Bu ara öğün 180 kcal.",
          items: [listed("yogurt", 200)],
        },
        { slot: "dinner", title: "Fazla", note: "", items: [listed("izgara_tavuk", 130)] },
      ],
    }],
  };
  const meals = normalize(menu, req, FOODS, "tr");
  assertEquals(meals.map((m) => m.slot), ["snack"]);
  assertEquals(meals[0]!.note, "");
  const kept = normalize(
    { days: [{ ...menu.days[0]!, meals: [{ ...menu.days[0]!.meals[0]!, note: "Ceviz ekle." }] }] },
    req,
    FOODS,
    "tr",
  );
  assertEquals(kept[0]!.note, "Ceviz ekle.");
});

Deno.test("the main dish of a meal is its item with the most protein", () => {
  const req = request({ fill: [{ date: WEEK[0]!, slot: "lunch", kcal: 620 }] });
  const [meal] = normalize(
    reply(
      WEEK[0]!,
      "lunch",
      listed("mercimek_corbasi", 250),
      listed("izgara_tavuk", 130),
      listed("bulgur_pilavi", 150),
    ),
    req,
    FOODS,
    "tr",
  );
  assertEquals(mainDish(meal!, FOODS), { key: "izgara_tavuk", name: "Izgara tavuk göğsü" });
});

// The checks -----------------------------------------------------------------------------------

Deno.test("the canned week A is valid for the reference user: 2,050 kcal and 140 g protein", () => {
  const { meals, problems } = weekA();
  assertEquals(problems, []);
  assertEquals(meals.length, 35);
  for (const date of WEEK) {
    const kcal = daySum(meals, date);
    assert(Math.abs(kcal - TARGET) <= TARGET * 0.05, `${date}: ${kcal}`);
  }
});

Deno.test("every requested meal must be there", () => {
  const req = request();
  const meals = weekA(req).meals.filter((m) => !(m.date === WEEK[2] && m.slot === "dinner"));
  const problems = violations(meals, req, FOODS);
  assert(problems.some((p) => p.includes("dinner") && p.includes(WEEK[2]!)), problems.join("\n"));
});

Deno.test(`a day must total the target within ${MENU_RULES.dayTolerancePercent}%`, () => {
  const req = request({ fill: SLOTS.map((slot) => ({ date: WEEK[0]!, slot, kcal: PLAN[slot]! })) });
  const meals = weekA(request()).meals.filter((m) => m.date === WEEK[0]);
  const at = (factor: number) => meals.map((m) => m.slot === "dinner" ? scaleMeal(m, factor) : m);
  const total = (ms: MenuMeal[]) => ms.reduce((s, m) => s + m.kcal, 0);
  // Inside the tolerance with a smaller dinner, outside with a much smaller one.
  const inside = at(0.9);
  assert(Math.abs(total(inside) - TARGET) <= TARGET * 0.05, `${total(inside)}`);
  assertEquals(violations(inside, req, FOODS), []);
  const outside = at(0.5);
  assert(total(outside) < TARGET * 0.95);
  const problems = violations(outside, req, FOODS);
  assert(problems.some((p) => p.includes(WEEK[0]!) && p.includes("kcal")), problems.join("\n"));
});

/** A meal with every item's grams times `factor`, recomputed from the list. */
function scaleMeal(meal: MenuMeal, factor: number): MenuMeal {
  const items = meal.items.map((i) => {
    const f = FOODS.get(i.food_id!)!;
    const grams = Math.round(i.grams * factor);
    const n = scaled(f, grams);
    return {
      ...i,
      grams,
      kcal: n.kcal,
      protein_g: n.protein_g,
      carbs_g: n.carbs_g,
      fat_g: n.fat_g,
    };
  });
  return { ...meal, items, kcal: items.reduce((s, i) => s + i.kcal, 0) };
}

Deno.test(`a day needs at least ${MENU_RULES.minProteinPercent}% of the protein target`, () => {
  const req = request({ proteinG: 200, fill: FULL_WEEK.slice(0, 5) });
  const meals = weekA(request()).meals.filter((m) => m.date === WEEK[0]);
  const problems = violations(meals, req, FOODS);
  assert(problems.some((p) => p.includes("protein")), problems.join("\n"));
  assertEquals(violations(meals, { ...req, proteinG: PROTEIN }, FOODS), []);
});

Deno.test(`heart_kidney (D62): a day gives ${MENU_RULES.minProteinPercent}% to ${MENU_RULES.maxProteinPercentHeartKidney}% of the protein target`, () => {
  const protein = macros(TARGET, 80, ["heart_kidney"]).protein; // D54: the lowered target
  const kidney = (fill = FULL_WEEK) => request({ proteinG: protein, fill, heartKidney: true });
  // The canned week A carries about 140 g a day: far above the range, and said so.
  const { meals } = weekA();
  const over = violations(meals, kidney(), FOODS);
  assert(over.length > 0 && over.every((p) => p.includes("protein")), over.join("\n"));
  assert(over[0]!.includes("too much protein"), over[0]);
  assert(over[0]!.includes(`at most ${protein * MENU_RULES.maxProteinPercentHeartKidney / 100} g`));
  // A day of grains, legumes and vegetables inside the range passes.
  const fill = SLOTS.map((slot) => ({ date: WEEK[0]!, slot, kcal: PLAN[slot]! }));
  const day: WeekMenu = {
    days: [{
      date: WEEK[0]!,
      meals: [
        {
          slot: "breakfast",
          title: "Simit, peynir",
          note: "",
          items: [
            listed("simit", 100),
            listed("beyaz_peynir", 30),
            listed("domates_salatalik", 150),
            listed("yesil_zeytin", 20),
            listed("bal", 21),
          ],
        },
        {
          slot: "lunch",
          title: "Mercimek, pırasa, pilav",
          note: "",
          items: [
            listed("mercimek_corbasi", 250),
            listed("zeytinyagli_pirasa", 200),
            listed("pirinc_pilavi", 120),
          ],
        },
        {
          slot: "snack",
          title: "Yoğurt, elma",
          note: "",
          items: [listed("yarim_yagli_yogurt", 200), listed("elma", 100)],
        },
        {
          slot: "dinner",
          title: "Kuru fasulye, pilav",
          note: "",
          items: [
            listed("kuru_fasulye_etsiz", 250),
            listed("pirinc_pilavi", 150),
            listed("coban_salata", 150),
          ],
        },
        {
          slot: "evening_snack",
          title: "Mandalina, ceviz",
          note: "",
          items: [listed("mandalina", 150), listed("ceviz", 6)],
        },
      ],
    }],
  };
  const inside = normalize(day, kidney(fill), FOODS, "tr");
  assertEquals(violations(inside, kidney(fill), FOODS), []);
  // The same low-protein day is too little for an ordinary plan, and says which way.
  const low = violations(inside, request({ fill }), FOODS);
  assert(low.length === 1 && low[0]!.includes("too little protein"), low.join("\n"));
  // Without the condition there is no upper limit: week A passes at the lowered target too.
  assertEquals(violations(meals, request({ proteinG: protein }), FOODS), []);
  // Scaling cannot help a day whose calories fit and whose protein is over: it stays refused.
  assertEquals(scaleDays(meals, kidney(), FOODS), meals);
});

Deno.test("an excluded food never passes: by the list's contains, or by name outside the list", () => {
  const fill = [{ date: WEEK[0]!, slot: "dinner" as const, kcal: 650 }];
  const kept = weekA().meals.filter((m) => m.date === WEEK[0] && m.slot !== "dinner");
  const req = request({ fill, kept });
  const check = (...items: Item[]) =>
    violations(normalize(reply(WEEK[0]!, "dinner", ...items), req, FOODS, "tr"), req, FOODS);
  const fish = check(listed("izgara_levrek", 360), listed("bulgur_pilavi", 150));
  assert(fish.some((p) => p.includes("seafood")), fish.join("\n"));
  const named = check(unlisted("Fırında levrek", 300, 450, 60), listed("bulgur_pilavi", 150));
  assert(named.some((p) => p.includes("seafood")), named.join("\n"));
  const balik = check(unlisted("Ton balığı salatası", 300, 450, 60), listed("bulgur_pilavi", 150));
  assert(balik.some((p) => p.includes("seafood")), balik.join("\n"));
  // Every exclusion has words: a meat-free user and a chicken dish outside the list.
  const vegetarian = { ...req, exclusions: ["meat_poultry"] as Exclusion[] };
  const tavuk = violations(
    normalize(
      reply(WEEK[0]!, "dinner", unlisted("Tavuklu güveç", 400, 600, 50)),
      vegetarian,
      FOODS,
      "tr",
    ),
    vegetarian,
    FOODS,
  );
  assert(tavuk.some((p) => p.includes("meat_poultry")), tavuk.join("\n"));
  // "Etsiz" says the dish has no meat: it is not read as meat.
  const etsiz = violations(
    normalize(
      reply(WEEK[0]!, "dinner", unlisted("Etsiz sebze güveci", 400, 600, 50)),
      vegetarian,
      FOODS,
      "tr",
    ),
    vegetarian,
    FOODS,
  );
  assert(!etsiz.some((p) => p.includes("meat_poultry")), etsiz.join("\n"));
});

Deno.test("no pork: pork words in any language fail, ordinary words that contain them do not", () => {
  const fill = [{ date: WEEK[0]!, slot: "breakfast" as const, kcal: 480 }];
  const req = request({ fill, exclusions: [] });
  const pork = (name: string) =>
    violations(
      normalize(reply(WEEK[0]!, "breakfast", unlisted(name, 100, 300, 20)), req, FOODS, "tr"),
      req,
      FOODS,
    )
      .some((p) => p.includes("pork"));
  for (
    const name of [
      "Domuz pastırması",
      "Jambonlu tost",
      "Bacon",
      "Ham sandwich",
      "Schweinebraten",
      "Schinken",
    ]
  ) {
    assert(pork(name), name);
  }
  for (const name of ["Hamur işi", "Hamsi", "Peynirli poğaça"]) assert(!pork(name), name);
});

Deno.test("a food on the avoid list never passes", () => {
  const fill = [{ date: WEEK[0]!, slot: "breakfast" as const, kcal: 480 }];
  const req = request({ fill, avoid: ["menemen"] });
  const problems = violations(
    normalize(
      reply(WEEK[0]!, "breakfast", listed("menemen", 220), listed("cokelek", 100)),
      req,
      FOODS,
      "tr",
    ),
    req,
    FOODS,
  );
  assert(problems.some((p) => p.includes("avoid")), problems.join("\n"));
});

Deno.test("a listed food only in the slots the list allows", () => {
  const fill = [{ date: WEEK[0]!, slot: "breakfast" as const, kcal: 480 }];
  const req = request({ fill });
  const problems = violations(
    normalize(reply(WEEK[0]!, "breakfast", listed("izgara_tavuk", 260)), req, FOODS, "tr"),
    req,
    FOODS,
  );
  assert(
    problems.some((p) => p.includes("breakfast") && p.includes("not served")),
    problems.join("\n"),
  );
});

Deno.test("a fasting day (D78): iftar takes lunch and dinner foods, sahur breakfast and lunch", () => {
  const date = WEEK[0]!;
  const fasting = (slot: MealSlot, kcal: number, ...items: Item[]) => {
    const req = request({ ramadan: true, fill: [{ date, slot, kcal }] });
    return violations(normalize(reply(date, slot, ...items), req, FOODS, "tr"), req, FOODS)
      .filter((p) => p.includes("not served"));
  };
  assertEquals(
    fasting("iftar", 900, listed("mercimek_corbasi", 250), listed("tas_kebabi", 250)),
    [],
  );
  assertEquals(fasting("sahur", 800, listed("menemen", 220), listed("kuru_fasulye", 250)), []);
  assertEquals(fasting("evening_snack", 350, listed("cokelek", 110), listed("hurma", 30)), []);
  assertEquals(fasting("iftar", 900, listed("menemen", 220)), [
    `${date} iftar: Menemen is not served at iftar (food list, slots)`,
  ]);
  assertEquals(fasting("evening_snack", 350, listed("tas_kebabi", 250)).length, 1);
  // D80: dates open the fast, so iftar also serves PARAMS.ramadanIftarExtras; the task says so
  assertEquals(fasting("iftar", 900, listed("hurma", 30), listed("mercimek_corbasi", 250)), []);
  assertEquals(fasting("sahur", 800, listed("hurma", 30)).length, 1);
  assert(menuSystem([]).includes("at iftar also hurma"), "the menu task names the extras");
  // a normal day keeps the list's own slots: no iftar there
  const normal = request({ fill: [{ date, slot: "iftar", kcal: 900 }] });
  const problems = violations(
    normalize(reply(date, "iftar", listed("tas_kebabi", 250)), normal, FOODS, "tr"),
    normal,
    FOODS,
  );
  assert(problems.some((p) => p.includes("not served at iftar")), problems.join("\n"));
});

Deno.test("the stub's canned Ramadan week is valid for the reference user (D78)", () => {
  const contains = stubFoods(menuLines([...new Set(FOODS.values())]));
  const plan = dayPlan(TARGET, true);
  const fill = WEEK.flatMap((date) =>
    RAMADAN_DAY.map((slot) => ({ date, slot, kcal: plan[slot]! }))
  );
  for (let start = 0; start < 7; start++) {
    const req = request({ ramadan: true, fill: fill.filter((t) => t.date >= WEEK[start]!) });
    const meals = normalize(cannedMenu(prompt(req), contains), req, FOODS, "tr");
    assertEquals(violations(meals, req, FOODS), [], WEEK[start]);
    assertEquals(meals.length, (7 - start) * 3);
  }
  // sahur from the breakfasts, iftar from the lunches (soup first), the snack from the snacks
  const req = request({ ramadan: true, fill });
  const monday = normalize(cannedMenu(prompt(req), contains), req, FOODS, "tr")
    .filter((m) => m.date === WEEK[0]);
  assertEquals(monday.map((m) => [m.slot, m.title]), [
    ["sahur", STUB_WEEKS.A[0]!.breakfast.title],
    ["iftar", STUB_WEEKS.A[0]!.lunch.title],
    ["evening_snack", STUB_WEEKS.A[0]!.snack.title],
  ]);
});

Deno.test("an item outside the list with an impossible amount fails", () => {
  const fill = [{ date: WEEK[0]!, slot: "snack" as const, kcal: 180 }];
  const req = request({ fill });
  const problems = violations(
    normalize(reply(WEEK[0]!, "snack", unlisted("Kuruyemiş", 10, 180, 4)), req, FOODS, "tr"),
    req,
    FOODS,
  );
  assert(problems.some((p) => p.includes("amount")), problems.join("\n"));
});

Deno.test(`no main dish more than ${MENU_RULES.maxMainRepeats} times a week, kept meals included`, () => {
  const req = request();
  const { meals } = weekA(req);
  // Monday's dinner on Tuesday's and Wednesday's too is more than twice (a breakfast would not
  // count, see below).
  const monday = meals.find((m) => m.date === WEEK[0] && m.slot === "dinner")!;
  const third = meals.map((m) =>
    m.slot === "dinner" && (m.date === WEEK[1] || m.date === WEEK[2])
      ? { ...monday, date: m.date }
      : m
  );
  const problems = violations(third, req, FOODS);
  assert(problems.some((p) => p.includes("main dish")), problems.join("\n"));
  // The same when Monday is kept and the rest of the week is new.
  const rest = {
    ...req,
    fill: FULL_WEEK.filter((f) => f.date !== WEEK[0]),
    kept: third.filter((m) => m.date === WEEK[0]),
  };
  const later = third.filter((m) => m.date !== WEEK[0]);
  assert(violations(later, rest, FOODS).some((p) => p.includes("main dish")));
});

Deno.test("breakfast does not count toward the repetition limit (D138)", () => {
  const req = request();
  const { meals } = weekA(req);
  const monday = meals.find((m) => m.date === WEEK[0] && m.slot === "breakfast")!;
  const same = meals.map((m) => m.slot === "breakfast" ? { ...monday, date: m.date } : m);
  const problems = violations(same, req, FOODS);
  assert(!problems.some((p) => p.includes("main dish")), problems.join("\n"));
});

Deno.test(`a change replaces at least ${MENU_RULES.minChangedPercent}% of the main dishes`, () => {
  const before = weekA().meals;
  const previous = [
    ...new Set(
      before.filter((m) => PARAMS.mainMeals.includes(m.slot)).map((m) => mainDish(m, FOODS).key),
    ),
  ];
  const change = request({ kind: "change", previousMains: previous });
  // The same week again: nothing differs.
  const same = violations(before, change, FOODS);
  assert(same.some((p) => p.includes("differ")), same.join("\n"));
  // The canned week B: everything differs.
  const b = normalize(cannedMenu(prompt(change)), change, FOODS, "tr");
  assertEquals(violations(b, change, FOODS), []);
  const bMains = b.filter((m) => PARAMS.mainMeals.includes(m.slot)).map((m) =>
    mainDish(m, FOODS).key
  );
  assertEquals(bMains.filter((k) => previous.includes(k)), [], "week B shares no main dish with A");
  // A week and the rule's own edge: 15 of 21 main meals new (71%) passes, 14 (67%) does not.
  const mix = (n: number) => {
    const mains = b.filter((m) => PARAMS.mainMeals.includes(m.slot));
    const keepOld = new Set(mains.slice(n).map((m) => `${m.date}/${m.slot}`));
    return b.map((m) =>
      keepOld.has(`${m.date}/${m.slot}`)
        ? before.find((x) => x.date === m.date && x.slot === m.slot)!
        : m
    );
  };
  assert(!violations(mix(15), change, FOODS).some((p) => p.includes("differ")));
  assert(violations(mix(14), change, FOODS).some((p) => p.includes("differ")));
});

Deno.test("a day partly eaten outside the menu is held to the rest of the day only", () => {
  // The story day at 17:00: breakfast, lunch and snack were logged (1,280 kcal, board 21), so the
  // menu fills dinner and the evening snack with what mealBudget leaves: 650 and 120.
  const day = weekA(request()).meals.filter((m) => m.date === WEEK[0]);
  const rest = day.filter((m) => m.slot === "dinner" || m.slot === "evening_snack");
  const fill = [
    { date: WEEK[0]!, slot: "dinner" as const, kcal: 650 },
    { date: WEEK[0]!, slot: "evening_snack" as const, kcal: 120 },
  ];
  const whole = request({ fill });
  assert(violations(rest, whole, FOODS).some((p) => p.includes("kcal")), "not a whole day");
  const eaten = request({ fill, eatenDays: [WEEK[0]!] });
  assertEquals(violations(rest, eaten, FOODS), []);
  // Far off what is left: refused, and scaled when it is near enough.
  const big = rest.map((m) => scaleMeal(m, 1.3));
  assert(violations(big, eaten, FOODS).some((p) => p.includes("kcal")));
  const smaller = rest.map((m) => scaleMeal(m, 1.15));
  assert(violations(smaller, eaten, FOODS).some((p) => p.includes("kcal")));
  assertEquals(violations(scaleDays(smaller, eaten, FOODS), eaten, FOODS), []);
});

// Scaling --------------------------------------------------------------------------------------

Deno.test(`a day off by a little is scaled by ${MENU_RULES.scale.min} to ${MENU_RULES.scale.max}, every number from the list`, () => {
  const req = request({ fill: SLOTS.map((slot) => ({ date: WEEK[0]!, slot, kcal: PLAN[slot]! })) });
  const day = weekA(request()).meals.filter((m) => m.date === WEEK[0]);
  const small = day.map((m) => scaleMeal(m, 0.88)); // about 12% under the target
  assert(violations(small, req, FOODS).some((p) => p.includes("kcal")));
  const fixed = scaleDays(small, req, FOODS);
  assertEquals(violations(fixed, req, FOODS), []);
  for (const meal of fixed) {
    for (const item of meal.items) {
      const n = scaled(FOODS.get(item.food_id!)!, item.grams);
      assertEquals(
        [item.kcal, item.protein_g, item.carbs_g, item.fat_g],
        [n.kcal, n.protein_g, n.carbs_g, n.fat_g],
        "scaled portions, never retyped nutrition",
      );
      assert(item.portion_label.includes(String(item.grams)), item.portion_label);
    }
  }
  // Too far off to scale: the day stays as it was, and invalid.
  const tiny = day.map((m) => scaleMeal(m, 0.7));
  assertEquals(scaleDays(tiny, req, FOODS), tiny);
});

Deno.test("scaling a day with kept meals scales only the new ones", () => {
  const day = weekA(request()).meals.filter((m) => m.date === WEEK[0]);
  const kept = day.filter((m) => m.slot === "breakfast" || m.slot === "lunch");
  const fill = (["snack", "dinner", "evening_snack"] as const).map((slot) => ({
    date: WEEK[0]!,
    slot,
    kcal: PLAN[slot]!,
  }));
  const req = request({ fill, kept });
  const newMeals = day.filter((m) => !kept.includes(m)).map((m) => scaleMeal(m, 1.25));
  assert(violations(newMeals, req, FOODS).some((p) => p.includes("kcal")));
  const fixed = scaleDays(newMeals, req, FOODS);
  assertEquals(violations(fixed, req, FOODS), []);
  assertEquals(fixed.map((m) => m.slot), ["snack", "dinner", "evening_snack"]);
});

// The stub's weeks (D48) -----------------------------------------------------------------------

Deno.test("the canned weeks: each meal's main dish is its first item, and A and B share none", () => {
  const req = request();
  for (const [name, week] of Object.entries(STUB_WEEKS)) {
    week.forEach((day, d) => {
      for (const [slot, meal] of Object.entries(day)) {
        const fill = [{ date: WEEK[d]!, slot: slot as MealSlot, kcal: PLAN[slot as MealSlot]! }];
        const [m] = normalize(
          reply(WEEK[d]!, slot as MealSlot, ...meal.items.map(([s, g]) => listed(s, g))),
          { ...req, fill },
          FOODS,
          "tr",
        );
        assertEquals(mainDish(m!, FOODS).key, meal.items[0]![0], `${name} ${d} ${slot}`);
        // Each meal near its share of the day and with its share of the protein, so that any
        // mix of A and B, and any part of a day, stays valid.
        const share = PLAN[slot as MealSlot]!;
        assert(Math.abs(m!.kcal - share) <= share * 0.03, `${name} ${d} ${slot}: ${m!.kcal} kcal`);
        const protein = m!.items.reduce((s, i) => s + i.protein_g, 0);
        assert(protein >= PROTEIN * 0.9 * share / TARGET, `${name} ${d} ${slot}: ${protein} g`);
      }
    });
  }
  // Snacks may be the same; the dishes of the main meals differ.
  const mainMealsOf = (week: typeof STUB_WEEKS.A) =>
    week.flatMap((day) => [day.breakfast, day.lunch, day.dinner].map((m) => m.items[0]![0]));
  assertEquals(mainMealsOf(STUB_WEEKS.A).filter((s) => mainMealsOf(STUB_WEEKS.B).includes(s)), []);
});

Deno.test("the canned weeks stay valid when a change or a dislike mixes them within a day", () => {
  const a = weekA().meals;
  const b = normalize(
    cannedMenu(prompt(request({
      kind: "change",
      previousMains: [...new Set(a.map((m) => mainDish(m, FOODS).key))],
    }))),
    request(),
    FOODS,
    "tr",
  );
  for (const date of WEEK) {
    const dayA = SLOTS.map((s) => a.find((m) => m.date === date && m.slot === s)!);
    const dayB = SLOTS.map((s) => b.find((m) => m.date === date && m.slot === s)!);
    const mixes: MenuMeal[][] = [];
    for (let k = 0; k <= 5; k++) {
      mixes.push([...dayA.slice(0, k), ...dayB.slice(k)], [...dayB.slice(0, k), ...dayA.slice(k)]);
    }
    for (let i = 0; i < 5; i++) {
      mixes.push(
        dayA.map((m, j) => (j === i ? dayB[i]! : m)),
        dayB.map((m, j) => (j === i ? dayA[i]! : m)),
      );
    }
    for (const day of mixes) {
      const kcal = day.reduce((s, m) => s + m.kcal, 0);
      const protein = day.reduce((s, m) => s + m.items.reduce((p, i) => p + i.protein_g, 0), 0);
      assert(Math.abs(kcal - TARGET) <= TARGET * 0.05, `${date}: ${kcal} kcal`);
      assert(protein >= PROTEIN * 0.9, `${date}: ${protein} g protein`);
    }
  }
});

Deno.test("the stub leaves out meals with a food the user excludes: nuts as well as seafood", () => {
  const req = request({ exclusions: ["seafood", "nuts"] });
  const contains = stubFoods(menuLines([...new Set(FOODS.values())]));
  const meals = normalize(cannedMenu(prompt(req), contains), req, FOODS, "tr");
  assertEquals(violations(meals, req, FOODS), []);
  assertEquals(meals.length, 35);
});

Deno.test("the stub's first menu is valid from every weekday, for every mix of seafood and nuts", () => {
  const contains = stubFoods(menuLines([...new Set(FOODS.values())]));
  const combos: Exclusion[][] = [[], ["seafood"], ["nuts"], ["seafood", "nuts"]];
  for (let start = 0; start < 7; start++) {
    for (const exclusions of combos) {
      const req = request({ exclusions, fill: FULL_WEEK.filter((t) => t.date >= WEEK[start]!) });
      const meals = normalize(cannedMenu(prompt(req), contains), req, FOODS, "tr");
      assertEquals(violations(meals, req, FOODS), [], `${WEEK[start]} ${exclusions}`);
    }
  }
});

Deno.test("the stub aims each meal at its calories: days partly eaten, a new target", () => {
  const contains = stubFoods(menuLines([...new Set(FOODS.values())]));
  // The walk of 18 December: only the snacks are left, with what mealBudget leaves for them.
  const fill = [
    { date: WEEK[0]!, slot: "evening_snack" as const, kcal: 180 },
    { date: WEEK[1]!, slot: "snack" as const, kcal: 90 },
    { date: WEEK[1]!, slot: "evening_snack" as const, kcal: 40 },
    { date: WEEK[2]!, slot: "snack" as const, kcal: 270 },
    { date: WEEK[2]!, slot: "evening_snack" as const, kcal: 180 },
  ];
  const eaten = request({ fill, eatenDays: WEEK.slice(0, 3), exclusions: ["seafood", "nuts"] });
  const meals = normalize(cannedMenu(prompt(eaten), contains), eaten, FOODS, "tr");
  assertEquals(violations(meals, eaten, FOODS), []);
  // A plan of 1,850 kcal after a weigh-in (rules.md, weighInOptions "faster").
  const plan = dayPlan(1850, false);
  const lower = request({
    targetKcal: 1850,
    fill: FULL_WEEK.map((t) => ({ ...t, kcal: plan[t.slot]! })),
  });
  const rebuilt = normalize(cannedMenu(prompt(lower), contains), lower, FOODS, "tr");
  assertEquals(violations(rebuilt, lower, FOODS), []);
});

Deno.test("the stub fills exactly the meals asked for, and skips avoided and replaced dishes", () => {
  // A dislike of Tuesday's dinner of week A: one meal, without the disliked dish.
  const a = weekA().meals;
  const tuesdayDinner = a.find((m) => m.date === WEEK[1] && m.slot === "dinner")!;
  const disliked = mainDish(tuesdayDinner, FOODS).key;
  const req = request({
    kind: "dislike",
    fill: [{ date: WEEK[1]!, slot: "dinner", kcal: tuesdayDinner.kcal }],
    kept: a.filter((m) => m !== tuesdayDinner),
    previousMains: [disliked],
    avoid: [disliked],
  });
  const meals = normalize(cannedMenu(prompt(req)), req, FOODS, "tr");
  assertEquals(meals.map((m) => `${m.date}/${m.slot}`), [`${WEEK[1]}/dinner`]);
  assert(mainDish(meals[0]!, FOODS).key !== disliked);
  assertEquals(violations(meals, req, FOODS), []);
});
