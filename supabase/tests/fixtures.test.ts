// The reference fixture's story day (fixtures/reference.ts): read as the user, the way the app
// reads it, `day_totals` and `day_target` give the numbers of board 21, and rules.ts gives the
// dinner budget of 650 kcal from them.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { daysBetween, mealBudget, streak } from "../functions/_shared/rules.ts";
import {
  admin,
  createReference,
  REFERENCE,
  removeUser,
  signIn,
  STORY_DAY,
} from "./fixtures/reference.ts";

async function asUser(email: string) {
  const token = await signIn(email);
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

/** The story day's totals before dinner: board 21, and board 54 for fibre, sugar and sodium. */
const STORY_TOTALS = {
  local_date: "2026-12-28",
  meals: 3,
  kcal: 1280,
  protein_g: 78,
  carbs_g: 150,
  fat_g: 41,
  fiber_g: 18,
  sugar_g: 32,
  sodium_mg: 1450,
  veg_fruit_items: 1,
};

Deno.test("reference fixture: the story day of board 21", async () => {
  const email = `story-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email); // the story day is the default
    const db = await asUser(email);

    const totals = await db.from("day_totals").select().eq("local_date", STORY_DAY.date).single();
    assertEquals(totals.data, { user_id: id, ...STORY_TOTALS });

    const target = await db.rpc("day_target", { p_date: STORY_DAY.date }).single();
    assertEquals(target.data, {
      target_kcal: 2050,
      plan_kcal: 2050,
      adjustment_kcal: 0,
      protein_g: 140,
      carbs_g: 220,
      fat_g: 68,
    });
    const targetKcal = (target.data as { target_kcal: number }).target_kcal;
    assertEquals(targetKcal - totals.data!.kcal, 770, "kcal left");
    assertEquals(
      mealBudget(targetKcal, totals.data!.kcal, ["dinner", "evening_snack"], "dinner"),
      650,
      "dinner budget",
    );

    const meals = await db.from("meals").select("slot, eaten_at, title, budget_kcal, advised_kcal")
      .eq("local_date", STORY_DAY.date).order("eaten_at");
    assertEquals(meals.data?.map((m) => ({ ...m, eaten_at: new Date(m.eaten_at).toISOString() })), [
      {
        slot: "breakfast",
        eaten_at: "2026-12-28T05:20:00.000Z", // 08:20 in Istanbul
        title: "Menemen, peynir, ekmek",
        budget_kcal: 480,
        advised_kcal: 480,
      },
      {
        slot: "lunch",
        eaten_at: "2026-12-28T10:20:00.000Z",
        title: "Mercimek çorbası, ızgara tavuk",
        budget_kcal: 620,
        advised_kcal: 620,
      },
      {
        slot: "snack",
        eaten_at: "2026-12-28T13:40:00.000Z",
        title: "Yoğurt, ceviz",
        budget_kcal: 180,
        advised_kcal: 180,
      },
    ]);

    const trial = await db.from("subscriptions").select("status, expires_at").single();
    assertEquals(trial.data?.status, "trial");
    assert(Date.parse(trial.data!.expires_at) > Date.now(), "the trial is running");
    const consent = await db.from("consents").select("granted").eq("kind", "health_data");
    assertEquals(consent.data, [{ granted: true }]);
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: without the story day's meals and weigh-in", async () => {
  const email = `weigh-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email, { storyDay: false, storyDayWeighIn: false });
    const { data } = await admin.from("weigh_ins").select("local_date").eq("user_id", id)
      .order("local_date");
    assertEquals(data?.map((w) => w.local_date).at(-1), "2026-12-26");
    assertEquals(data?.length, 5);
    const meals = await admin.from("meals").select("id").eq("user_id", id);
    assertEquals(meals.data, [], "no meals");
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: with the ten days before the story day (D39)", async () => {
  const email = `history-${crypto.randomUUID()}@example.com`;
  try {
    const id = await createReference(email, { history: true });
    const db = await asUser(email);

    const meals = await db.from("meals").select(
      "local_date, slot, budget_kcal, " +
        "meal_items(kcal, eaten_fraction)",
    ).overrideTypes<{
      local_date: string;
      slot: string;
      budget_kcal: number;
      meal_items: { kcal: number; eaten_fraction: number }[];
    }[], { merge: false }>();
    if (meals.error) throw meals.error;
    const dates = meals.data.map((m) => m.local_date);
    assertEquals(streak(dates, STORY_DAY.date), 11, "the streak pill of board 21");
    assertEquals(dates.toSorted()[0], "2026-12-18");
    assertEquals(daysBetween(REFERENCE.startDate, STORY_DAY.date) + 1, 12, "days since the start");

    const dinners = meals.data.filter((m) => m.slot === "dinner");
    const eaten = (m: (typeof dinners)[number]) =>
      m.meal_items.reduce((sum, i) => sum + i.kcal * i.eaten_fraction, 0);
    assertEquals(dinners.length, 10);
    assertEquals(dinners.filter((m) => eaten(m) > m.budget_kcal).length, 4, "dinners over budget");

    const totals = await db.from("day_totals").select().eq("local_date", STORY_DAY.date).single();
    assertEquals(totals.data, { user_id: id, ...STORY_TOTALS }, "the story day is unchanged");
  } finally {
    await removeUser(email);
  }
});
