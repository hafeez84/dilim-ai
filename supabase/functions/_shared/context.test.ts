// context.ts: the slot of a scan, the open slots of the budget, and the user context of
// contracts/agent.md for the reference user on the story day (the database part needs the local
// stack with 0002_meals.sql and the story day of supabase/tests/fixtures/reference.ts).
//
//   deno test -A _shared/context.test.ts

import { assert, assertEquals, assertObjectMatch } from "@std/assert";
import {
  ageOn,
  chooseSlot,
  contextFrom,
  type ContextRows,
  type MealRow,
  openSlots,
  summarize,
} from "./context.ts";
import { macros } from "./rules.ts";

const TIMES = { breakfast: "08:00", lunch: "13:00", snack: "16:30", dinner: "19:30" };
const at = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const none = new Set<never>();

Deno.test("the slot of a scan: the open planned meal nearest in time, or a snack (FR-030)", () => {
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

Deno.test("the open slots: no meal logged and not past their window; the evening snack stays open", () => {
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
      pace: "balanced",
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
      pace: "fast",
      target_date: "2027-04-19",
      day: 12,
      ahead_kg: 0,
    });
    assertEquals(before.plan.day, 12);
  } finally {
    await removeUser(email);
  }
});
