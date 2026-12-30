// context.ts: the user context of contracts/agent.md for the reference user on the story day
// (the database part needs the local stack with 0002_meals.sql and the story day of
// supabase/tests/fixtures/reference.ts). The slot rules it uses are tested in rules.test.ts.
//
//   deno test -A _shared/context.test.ts

import { assert, assertEquals, assertObjectMatch, assertThrows } from "@std/assert";
import {
  ageOn,
  contextFrom,
  type ContextRows,
  type MealRow,
  summarize,
  underEatingOf,
} from "./context.ts";
import { HttpError } from "./guard.ts";
import { macros, openSlots, PARAMS } from "./rules.ts";

const TIMES = { breakfast: "08:00", lunch: "13:00", snack: "16:30", dinner: "19:30" };
const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

Deno.test("contextFrom: the context from rows, without the database", () => {
  const plan = {
    start_date: "2026-12-17",
    start_weight_kg: 92,
    deficit_kcal: 550,
    target_kcal: 2050,
    target_date: "2027-06-03",
    ...(({ protein, carbs, fat }) => ({ protein_g: protein, carbs_g: carbs, fat_g: fat }))(
      macros(2050, 80),
    ),
  };
  const meal = (local_date: string, slot: MealRow["slot"], title: string, kcal: number) => ({
    local_date,
    slot,
    title,
    budget_kcal: null,
    advised_kcal: null,
    ate_as_advised: true,
    meal_items: [{ kcal, eaten_fraction: 1 }],
  });
  const rows: ContextRows = {
    profile: {
      sex: "male",
      birth_date: "1996-03-14",
      height_cm: 178,
      workouts: "0-2",
      goal: "lose",
      target_weight_kg: 80,
      health_conditions: [],
      obstacles: ["portions"],
      exclusions: ["seafood"],
      meal_times: TIMES,
      language: "tr",
      ramadan_mode: false,
      tone: "gentle",
    },
    plans: [{ ...plan, active: true }],
    weighIns: [{ local_date: "2026-12-28", weight_kg: 90.9 }, {
      local_date: "2026-12-26",
      weight_kg: 91,
    }],
    meals: [
      meal("2026-12-27", "dinner", "Köfte", 900),
      meal("2026-12-28", "breakfast", "Menemen, peynir, ekmek", 480),
      meal("2026-12-28", "lunch", "Mercimek çorbası, ızgara tavuk", 620),
      meal("2026-12-28", "snack", "Yoğurt, ceviz", 180),
    ],
    totals: [
      { local_date: "2026-12-27", kcal: 900, protein_g: 40, carbs_g: 60, fat_g: 50 },
      { local_date: "2026-12-28", kcal: 1280, protein_g: 78, carbs_g: 150, fat_g: 41 },
    ],
    dayTarget: 2050,
    ownFoods: [],
    explained: [{ slot: "dinner", advice_text: "Lavaşı bırak." }],
    notes: [],
  };
  const context = contextFrom(rows, "2026-12-28T19:34:00+03:00");
  assertEquals(context.today.next_meal, { slot: "dinner", time: "19:30", budget_kcal: 650 });
  assertEquals([context.today.eaten_kcal, context.today.left_kcal], [1280, 770]);
  assertEquals(context.today.water_ml, 0, "rows without water");
  assertEquals(context.weather, null, "rows without weather");
  // D74: a row fetched six hours ago is the weather; one older counts as none.
  const snow = { temp_c: 2, condition: "snow" } as const;
  const fetched = (at: string) =>
    contextFrom({ ...rows, weather: { ...snow, fetched_at: at } }, "2026-12-28T19:34:00+03:00")
      .weather;
  assertEquals(PARAMS.weatherMaxAgeHours, 6);
  assertEquals(fetched("2026-12-28T13:34:00+03:00"), snow, "six hours old");
  assertEquals(fetched("2026-12-28T10:34:00Z"), snow, "the same moment in UTC");
  assertEquals(fetched("2026-12-28T13:33:59+03:00"), null, "a second older");
  assertEquals(fetched("2026-12-28T19:40:00+03:00"), snow, "fetched after the phone's clock");
  assertEquals(
    contextFrom({ ...rows, waterMl: 1250 }, "2026-12-28T19:34:00+03:00").today.water_ml,
    1250,
  );
  assertEquals([context.plan.day, context.plan.ahead_kg, context.profile.age], [12, 0.3, 30]);
  assertEquals(context.weigh_ins.map((w) => w.kg), [91, 90.9]);
  assertEquals(context.last_7_days.over_budget_by_slot, { dinner: 1 });
  assertEquals(context.recent_explanations, { dinner: ["Lavaşı bırak."] });
  assertEquals(contextFrom(rows, "2026-12-28T19:34:00+03:00", "evening_snack").today.next_meal, {
    slot: "evening_snack",
    time: null,
    budget_kcal: 120,
  });
  assertEquals(ageOn("1996-03-14", "2026-03-13"), 29);
});

Deno.test("contextFrom in Ramadan mode: the fasting day's meal, time and budget (D78)", () => {
  const grams = macros(2050, 80);
  const meal = (local_date: string, slot: MealRow["slot"], kcal: number) => ({
    local_date,
    slot,
    title: slot,
    budget_kcal: null,
    advised_kcal: null,
    ate_as_advised: true,
    meal_items: [{ kcal, eaten_fraction: 1 }],
  });
  const rows: ContextRows = {
    profile: {
      sex: "male",
      birth_date: "1996-03-14",
      height_cm: 178,
      workouts: "0-2",
      goal: "lose",
      target_weight_kg: 80,
      health_conditions: [],
      obstacles: [],
      exclusions: [],
      meal_times: TIMES,
      language: "tr",
      ramadan_mode: true,
      tone: "gentle",
    },
    plans: [{
      active: true,
      start_date: "2026-12-17",
      start_weight_kg: 92,
      deficit_kcal: 550,
      target_kcal: 2050,
      target_date: "2027-06-03",
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
    }],
    weighIns: [],
    meals: [meal("2027-02-14", "iftar", 900), meal("2027-02-15", "sahur", 800)],
    totals: [
      { local_date: "2027-02-14", kcal: 900, protein_g: 40, carbs_g: 90, fat_g: 30 },
      { local_date: "2027-02-15", kcal: 800, protein_g: 40, carbs_g: 80, fat_g: 30 },
    ],
    dayTarget: 2050,
    ownFoods: [],
    explained: [],
    notes: [],
    // test values, not the official times
    ramadanTimes: { imsak: "06:14:00", iftar: "18:16:00" },
  };
  const at = (time: string, r: ContextRows = rows, slot: MealRow["slot"] | null = null) =>
    contextFrom(r, `2027-02-15T${time}:00+03:00`, slot);
  assertEquals(at("18:20").profile.ramadan, true);
  // the spec's split (US10): after an 800 kcal sahur, iftar gets its 900
  assertEquals(at("18:20").today.next_meal, { slot: "iftar", time: "18:16", budget_kcal: 900 });
  assertEquals(at("11:00").today.next_meal.slot, "iftar", "not fasting today: daytime is iftar");
  const fresh = { ...rows, meals: [], totals: [] };
  assertEquals(at("04:50", fresh).today.next_meal, {
    slot: "sahur",
    time: "05:29", // imsak − 45
    budget_kcal: 800,
  });
  const iftarDone = {
    ...rows,
    meals: [...rows.meals, meal("2027-02-15", "iftar", 900)],
    totals: [rows.totals[0]!, { ...rows.totals[1]!, kcal: 1700 }],
  };
  assertEquals(at("21:00", iftarDone).today.next_meal, {
    slot: "evening_snack",
    time: "20:16", // iftar + 120
    budget_kcal: 350,
  });
  // iftar missed: the snack takes what is left, up to 1.5 × its 350 (D53)
  assertEquals(at("21:00").today.next_meal.budget_kcal, 530);
  // No times (no city, a day outside the table): the stand-ins choose, no time is told.
  assertEquals(at("18:20", { ...rows, ramadanTimes: null }).today.next_meal, {
    slot: "iftar",
    time: null,
    budget_kcal: 900,
  });
  assertEquals(at("18:20", { ...rows, ramadanTimes: undefined }).today.next_meal.time, null);
  // A slot of the other day plan is refused.
  assertThrows(() => at("18:20", rows, "dinner"), HttpError, "not a meal of the Ramadan day");
  const normal = { ...rows, profile: { ...rows.profile, ramadan_mode: false } };
  assertThrows(() => at("18:20", normal, "iftar"), HttpError, "not a meal of the normal day");
  // The seven days before are fasting days: three planned meals each (rules.md adherence), and
  // yesterday's iftar was on plan.
  assertObjectMatch(at("18:20").last_7_days, { logged_days: 1, on_plan: 1, planned: 21 });
  // A day with an iftar or a sahur is a fasting day also after the mode is switched off.
  assertObjectMatch(at("18:20", normal).last_7_days, { on_plan: 1, planned: 6 * 4 + 3 });
});

Deno.test("underEatingOf: a list user's own day and the user's own minimum (f111)", () => {
  const d = (date: string, kcal: number) => ({ date, kcal, plannedMeals: 4 });
  const days = [d("2026-12-26", 1250), d("2026-12-27", 1250)];
  // maintenance 2,200 (a list user keeps the weight): 70% is 1,540, so a faithful 1,400 list warned
  assert(underEatingOf(days, { target_kcal: 2200 }, null, "female"));
  assert(!underEatingOf(days, { target_kcal: 2200 }, 1400, "female")); // 980 or 1,000
  // a man's minimum 1,500 less 200: 1,300 (the default was the women's 1,000)
  assert(underEatingOf(days, { target_kcal: 1500 }, null, "male"));
  assert(!underEatingOf(days, { target_kcal: 1500 }, null, "female"));
});

Deno.test("summarize: today's meals still to come are not planned yet (finding 6)", () => {
  const meal = (local_date: string, slot: MealRow["slot"], kcal: number) => ({
    local_date,
    slot,
    title: slot,
    budget_kcal: null,
    advised_kcal: null,
    ate_as_advised: null,
    meal_items: [{ kcal, eaten_fraction: 1 }],
  });
  const meals = [
    meal("2026-12-27", "breakfast", 450),
    meal("2026-12-27", "dinner", 600),
    meal("2026-12-28", "breakfast", 480),
    meal("2026-12-28", "lunch", 620),
  ];
  const kcal = new Map([["2026-12-27", 1050], ["2026-12-28", 1100]]);
  const plan = { start_date: "2026-12-17", target_kcal: 2050 };
  const logged = new Set(["breakfast", "lunch"] as const);
  // 19:34: the snack's window has passed (missed); dinner and the evening snack are still open
  const open = { date: "2026-12-28", slots: openSlots(at("19:34"), TIMES, logged) };
  assertEquals(summarize(meals, kcal, "2026-12-27", "2026-12-28", plan), {
    avg_kcal: 1080,
    logged_days: 2,
    on_plan: 4,
    planned: 8,
    over_budget_by_slot: {},
  });
  assertObjectMatch(summarize(meals, kcal, "2026-12-27", "2026-12-28", plan, open), {
    on_plan: 4,
    planned: 7, // tonight's dinner is not missed yet
  });
  // a day that is over keeps all four: the open slots apply to their own date only
  assertObjectMatch(summarize(meals, kcal, "2026-12-27", "2026-12-27", plan, open), {
    planned: 4,
  });
});

Deno.test("user context of the reference user on the story day, without identity", async () => {
  const { createReference, removeUser, REFERENCE } = await import(
    "../../tests/fixtures/reference.ts"
  );
  const { buildUserContext } = await import("./context.ts");
  const email = `context-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email);
    const context = await buildUserContext(id, "2026-12-28T19:34:00+03:00");
    assertEquals(context.now, {
      local_time: "2026-12-28T19:34",
      weekday: "monday",
      language: "tr",
      season: "winter",
    });
    assertEquals(context.profile, {
      sex: "male",
      age: 30,
      height_cm: 178,
      weight_kg: 90.9,
      goal: "lose",
      target_weight_kg: 80,
      workouts: "0-2",
      obstacles: ["portions"],
      exclusions: ["seafood"],
      conditions: [],
      restricted: false,
      ramadan: false,
      tone: "gentle",
    });
    assertEquals(context.plan, {
      target_kcal: 2050,
      protein_g: 140,
      carbs_g: 220,
      fat_g: 68,
      pace: "slow", // 550 since D134
      target_date: "2027-06-03",
      day: 12,
      ahead_kg: 0.3,
    });
    assertEquals(
      { ...context.today, meals: context.today.meals.map((m) => [m.slot, m.kcal]) },
      {
        eaten_kcal: 1280,
        left_kcal: 770,
        protein_g: 78,
        carbs_g: 150,
        fat_g: 41,
        meals: [["breakfast", 480], ["lunch", 620], ["snack", 180]],
        next_meal: { slot: "dinner", time: "19:30", budget_kcal: 650 },
        water_ml: 1250, // the fixture's five glasses (boards 53, 54)
      },
    );
    assertEquals(context.weigh_ins, [
      { date: "2026-12-21", kg: 91.5 },
      { date: "2026-12-24", kg: 91.4 },
      { date: "2026-12-26", kg: 91 },
      { date: "2026-12-28", kg: 90.9 },
    ]);
    assertEquals(context.my_foods, []);
    assertEquals(context.notes, []);
    assertEquals(context.last_7_days.under_eating, false);
    assertEquals(context.weather, null, "no city chosen");

    // Active notes are in the context with their kind and key (FR-046), a deleted one is not.
    const { admin } = await import("../../tests/fixtures/reference.ts");
    const notes = [
      {
        kind: "pattern",
        key: "dinner_over_budget",
        text: "Akşam yemeklerinde porsiyonu aşmaya yatkın (12 günde 4 kez).",
        evidence: { count: 4, period_days: 12 },
      },
      {
        kind: "action",
        key: "action_dinner_over_budget", // reviewNotes.ts storedKey
        text: "Akşam yemeğinden 15 dakika önce hatırlatıyorum.",
      },
      { kind: "preference", key: null, text: "Tavuğu kırmızı ete tercih ediyor." },
      { kind: "preference", key: "chat_b", text: "Silinen not.", deleted_at: new Date() },
    ];
    for (const note of notes) { // one by one, so that created_at gives their order
      const inserted = await admin.from("dietitian_notes").insert({ user_id: id, ...note });
      if (inserted.error) throw inserted.error;
    }
    const noted = await buildUserContext(id, "2026-12-28T19:34:00+03:00");
    assertEquals(
      noted.notes,
      notes.slice(0, 3).map(({ kind, key, text }) => ({ kind, key, text })),
    );
    const withNotes = JSON.stringify(noted);
    for (const identity of [REFERENCE.profile.display_name, email, id, "@"]) {
      assert(!withNotes.includes(identity), `the context contains ${identity}`);
    }

    // Two fully logged days under 70% of the target before today: under_eating (FR-175).
    for (const date of ["2026-12-26", "2026-12-27"]) {
      for (const slot of ["breakfast", "lunch", "snack", "dinner"]) {
        const meal = await admin.from("meals").insert({
          user_id: id,
          local_date: date,
          eaten_at: `${date}T12:00:00+03:00`,
          slot,
          source: "manual",
          title: "Az",
        }).select("id").single();
        if (meal.error) throw meal.error;
        const item = await admin.from("meal_items").insert({
          user_id: id,
          meal_id: meal.data.id,
          name: "Az",
          grams: 100,
          category: "mixed",
          kcal: 300, // 1,200 a day, under 70% of 2,050
          protein_g: 10,
          carbs_g: 30,
          fat_g: 10,
          fiber_g: 1,
          sugar_g: 1,
          sodium_mg: 100,
        });
        if (item.error) throw item.error;
      }
    }
    const thin = await buildUserContext(id, "2026-12-28T19:34:00+03:00");
    assertEquals(thin.last_7_days.under_eating, true);
    assertEquals(thin.last_7_days.logged_days, 2);

    // A slot named by the request replaces the chosen one.
    const snack = await buildUserContext(id, "2026-12-28T19:34:00+03:00", "evening_snack");
    assertEquals(snack.today.next_meal, { slot: "evening_snack", time: null, budget_kcal: 120 });

    const text = JSON.stringify(context);
    for (const identity of [REFERENCE.profile.display_name, email, id, "@"]) {
      assert(!text.includes(identity), `the context contains ${identity}`);
    }
    assert(text.length < 1400 * 3, `about ${Math.round(text.length / 3)} tokens`);
  } finally {
    await removeUser(email);
  }
});

Deno.test("after a plan change at a weigh-in, the week and the day number carry on (D51)", async () => {
  const { admin, createReference, removeUser } = await import(
    "../../tests/fixtures/reference.ts"
  );
  const { buildUserContext } = await import("./context.ts");
  const email = `context-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email, { history: true, storyDayWeighIn: false });
    const at = "2026-12-28T19:34:00+03:00";
    const before = await buildUserContext(id, at);

    // 90.9 kg on the story day and "faster" (rules.md, weighInOptions), as the weigh-in function
    // writes it: the new plan starts that day.
    const grams = macros(1850, 80);
    const { error } = await admin.rpc("weigh_in", {
      p_user_id: id,
      p_local_date: "2026-12-28",
      p_weight_kg: 90.9,
      p_plan: {
        start_date: "2026-12-28",
        start_weight_kg: 90.9,
        target_weight_kg: 80,
        energy_need_kcal: 2600,
        deficit_kcal: 750,
        target_kcal: 1850,
        protein_g: grams.protein,
        carbs_g: grams.carbs,
        fat_g: grams.fat,
        target_date: "2027-04-19",
      },
    });
    if (error) throw error;
    const after = await buildUserContext(id, at);

    // The seven days before still count (from the first plan), the day number carries on, and
    // "ahead" is measured against the new plan's line, which starts at this weigh-in.
    assertEquals(after.last_7_days, before.last_7_days);
    const week = after.last_7_days;
    assertEquals([week.logged_days, week.on_plan, week.planned], [7, 23, 28]);
    assertEquals(week.over_budget_by_slot, { dinner: 3 });
    assertEquals(after.plan, {
      target_kcal: 1850,
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      pace: "balanced", // 750 since D134
      target_date: "2027-04-19",
      day: 12,
      ahead_kg: 0,
    });
    assertEquals(before.plan.day, 12);
  } finally {
    await removeUser(email);
  }
});

Deno.test("the weather of the user's city, as agent.md's context carries it (story 9)", async () => {
  const { createReference, removeUser } = await import("../../tests/fixtures/reference.ts");
  const { buildUserContext } = await import("./context.ts");
  const email = `context-${crypto.randomUUID()}@example.com`;
  try {
    // İstanbul, 2° and snow on the story day (board 21: "2° karlı").
    const id = await createReference(email, { weather: true });
    const context = await buildUserContext(id, "2026-12-28T19:34:00+03:00");
    assertEquals(context.weather, { temp_c: 2, condition: "snow" });
  } finally {
    await removeUser(email);
  }
});
