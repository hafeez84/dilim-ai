// The reference fixture (fixtures/reference.ts), read as the user, the way the app reads it: the
// story day gives the numbers of board 21 through `day_totals` and `day_target`, and rules.ts the
// dinner budget of 650 kcal from them; the history gives the streak of 11 days through `streak`,
// as rules.ts counts it, and the badges of board 37; the review option is board 36 with the
// numbers rules.ts computes from the history; the menu option is boards 32 and 33 and meets the
// limits of the menu contract (contracts/agent.md, WeekMenu); the groups option is boards 67, 68 and
// 82 read through the views the screens use.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assert, assertEquals, assertRejects } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import {
  addDays,
  adherence,
  dayLogs,
  dayPlan,
  daysBetween,
  guarantee,
  mealBudget,
  openRamadanSlots,
  PARAMS,
  type PlannedMeal,
  RAMADAN_DAY,
  streak,
} from "../functions/_shared/rules.ts";
import {
  admin,
  createReference,
  GROUP,
  GROUP_COMMENTS,
  GROUP_MEMBERS,
  GROUP_POSTS,
  groupMemberEmail,
  type GuaranteeState,
  MENU_WEEK,
  RAMADAN_DATE,
  RAMADAN_TIMES,
  REFERENCE,
  removeUser,
  REVIEW_WEEK,
  signIn,
  STORY_DAY,
  type SubscriptionState,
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

    // Boards 53 and 54: 1,250 ml of water, a 35-minute walk of 200 kcal, 6,240 steps.
    const water = await db.from("water_logs").select("ml").eq("local_date", STORY_DAY.date);
    assertEquals(water.data!.reduce((sum, w) => sum + w.ml, 0), 1250);
    const walk = await db.from("exercise_logs").select("kind, minutes, intensity, kcal")
      .eq("local_date", STORY_DAY.date);
    assertEquals(walk.data, [{ kind: "walk", minutes: 35, intensity: "moderate", kcal: 200 }]);
    const activity = await db.from("activity_days").select("steps, exercise_minutes")
      .eq("local_date", STORY_DAY.date);
    assertEquals(activity.data, [{ steps: 6240, exercise_minutes: 35 }]);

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

    // The database's streak agrees with rules.ts on the same days.
    for (const today of [STORY_DAY.date, "2026-12-29", "2026-12-30", "2026-12-20"]) {
      const counted = await db.rpc("streak", { p_today: today });
      assertEquals(counted.data, streak(dates, today), `streak on ${today}`);
    }
    const badges = await db.from("badges").select().single();
    assertEquals(badges.data, {
      user_id: id,
      first_plate: true,
      streak_7: true,
      first_kg: true, // 92.0 to 90.9 kg
      streak_30: false,
      lost_5kg: false,
      portion_master: false, // no advice to eat less was followed
    }, "board 37: 3 of 6");
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: the weekly review of board 36, as rules.ts computes it", async () => {
  const email = `review-${crypto.randomUUID()}@example.com`;
  try {
    await createReference(email, { history: true, review: true });
    const db = await asUser(email);
    const review = await db.from("weekly_reviews").select().single();
    if (review.error) throw review.error;
    const end = addDays(REVIEW_WEEK, 6);

    const meals = await db.from("meals")
      .select("local_date, slot, budget_kcal, advised_kcal, meal_items(kcal, eaten_fraction)")
      .gte("local_date", REVIEW_WEEK).lte("local_date", end)
      .overrideTypes<{
        local_date: string;
        slot: string;
        budget_kcal: number;
        advised_kcal: number;
        meal_items: { kcal: number; eaten_fraction: number }[];
      }[], { merge: false }>();
    if (meals.error) throw meals.error;
    const eaten = (m: (typeof meals.data)[number]) =>
      m.meal_items.reduce((sum, i) => sum + i.kcal * i.eaten_fraction, 0);
    const slots = dayPlan(2050, false);
    const planned: PlannedMeal[] = [];
    for (let date = REVIEW_WEEK; date <= end; date = addDays(date, 1)) {
      for (const slot of PARAMS.plannedMeals.normal) {
        const m = meals.data.find((m) => m.local_date === date && m.slot === slot);
        planned.push(
          m
            ? { eatenKcal: eaten(m), advisedKcal: m.advised_kcal, budgetKcal: m.budget_kcal }
            : { eatenKcal: null, advisedKcal: null, budgetKcal: slots[slot]! },
        );
      }
    }
    const week = adherence(planned);
    assertEquals([review.data.meals_on_plan, review.data.meals_planned], [23, 28]);
    assertEquals([week.onPlan, week.planned], [23, 28], "adherence of rules.ts");
    assertEquals(Math.round(week.percent), 82, "board 36: %82");

    const days = await db.from("day_totals").select("kcal")
      .gte("local_date", REVIEW_WEEK).lte("local_date", end);
    assertEquals(days.data?.length, 7);
    const average = Math.round(days.data!.reduce((sum, d) => sum + d.kcal, 0) / 7);
    assertEquals([review.data.avg_kcal, average], [2010, 2010], "board 36: 2.010 kcal");

    const weights = await db.from("weigh_ins").select("local_date, weight_kg")
      .in("local_date", [REVIEW_WEEK, addDays(REVIEW_WEEK, 7)]).order("local_date");
    const [monday, next] = weights.data!.map((w) => w.weight_kg as number);
    assertEquals(review.data.weight_change_kg, Math.round((next! - monday!) * 10) / 10);
    assertEquals(review.data.weight_change_kg, -0.6, "board 36: -0,6 kg");

    // The texts are board 36's; what they say is what the week holds.
    const dinners = meals.data.filter((m) => m.slot === "dinner");
    assertEquals(dinners.filter((m) => eaten(m) > m.budget_kcal).length, 3, "3 kez bütçeyi aştın");
    const breakfasts = new Set(
      meals.data.filter((m) => m.slot === "breakfast").map((m) => m.local_date),
    );
    assertEquals(breakfasts.size, 7, "kahvaltıyı hiç atlamadın");
    assertEquals(review.data.went_well, [
      "Kahvaltıyı hiç atlamadın.",
      `${week.planned} öğünün ${week.onPlan}'ünde önerilen kadar yedin.`,
    ]);
    assertEquals(review.data.struggled, ["Akşam yemeklerinde 3 kez bütçeyi aştın."]);
    assertEquals(review.data.goal, "Akşam tabağını çekmeden yemeğe başlama.");
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: the review option needs the history", async () => {
  await assertRejects(() => createReference("never@example.com", { review: true }));
});

Deno.test("reference fixture: each subscription state, as subscription_access reads it", async () => {
  const states: Record<SubscriptionState, string> = {
    trial: "active",
    active: "active",
    cancelled: "active",
    expired: "none",
    grace: "grace",
    none: "none",
  };
  for (const [subscription, access] of Object.entries(states)) {
    const email = `fixture-subscription-${subscription}@example.com`;
    try {
      await createReference(email, {
        storyDay: false,
        subscription: subscription as SubscriptionState,
      });
      const { data, error } = await (await asUser(email)).rpc("subscription_access");
      assertEquals([error, data], [null, access], subscription);
    } finally {
      await removeUser(email);
    }
  }
});

Deno.test("reference fixture: the guarantee states of boards 112 to 115, read as the user", async () => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(
    new Date(),
  );
  const boards: Record<GuaranteeState, [string, number, number, number]> = {
    claimable: ["claimable", 26, 4, 0.4], // board 112
    claimed: ["claimable", 26, 4, 0.4], // board 113, with the claim
    met: ["met", 27, 4, 2.3], // board 114
    not_eligible: ["not_eligible", 19, 3, 0.6], // board 115
  };
  for (const [state, expected] of Object.entries(boards)) {
    const email = `fixture-guarantee-${state}@example.com`;
    try {
      await createReference(email, { guarantee: state as GuaranteeState });
      const db = await asUser(email);
      const sub = await db.from("subscriptions").select("started_at, first_amount, currency")
        .single();
      const startedOn = addDays(today, -29);
      assertEquals(sub.data, {
        started_at: `${startedOn}T06:00:00+00:00`,
        first_amount: 849.99,
        currency: "TRY",
      });
      const plan = await db.from("plans").select("start_date, deficit_kcal").single();
      assertEquals(plan.data, { start_date: startedOn, deficit_kcal: 550 });
      const weighIns = await db.from("weigh_ins").select("local_date, weight_kg");
      const meals = await db.from("meals").select("local_date, slot");
      const g = guarantee(
        { deficitKcal: 550 },
        startedOn,
        920,
        dayLogs(meals.data!, new Map()),
        weighIns.data!.map((w) => ({
          date: w.local_date,
          weightKg10: Math.round(w.weight_kg * 10),
        })),
        today,
      );
      assertEquals([g.status, g.loggedDays, g.weeksWeighed, g.changeKg], expected, state);
      assertEquals(g.day, 30);
      const claims = await db.from("guarantee_claims").select("status");
      assertEquals(claims.data, state === "claimed" ? [{ status: "requested" }] : [], state);
    } finally {
      await removeUser(email);
    }
  }
});

interface MenuRow {
  day: string;
  slot: string;
  title: string;
  note: string | null;
  kcal: number;
  items: {
    food_id: string | null;
    name: string;
    portion_label: string;
    grams: number;
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }[];
}

Deno.test("reference fixture: the menu of boards 32 and 33 meets the menu contract", async () => {
  const email = `menu-${crypto.randomUUID()}@example.com`;
  try {
    await createReference(email, { menu: true });
    const db = await asUser(email);
    const menu = await db.from("weekly_menus").select(
      "week_start, status, changes_used, target_kcal",
    )
      .single();
    assertEquals(menu.data, {
      week_start: MENU_WEEK,
      status: "ready",
      changes_used: 1, // board 32: "Bu hafta 2 hak kaldı"
      target_kcal: 2050,
    });
    const target = await db.rpc("day_target", { p_date: MENU_WEEK }).single<{
      target_kcal: number;
      protein_g: number;
    }>();
    const { target_kcal, protein_g } = target.data!;
    const rows = await db.from("menu_meals").select("day, slot, title, note, kcal, items")
      .order("day").overrideTypes<MenuRow[], { merge: false }>();
    if (rows.error) throw rows.error;
    const ids = [...new Set(rows.data.flatMap((m) => m.items.map((i) => i.food_id!)))];
    const foods = await db.from("foods")
      .select("id, slug, portion_g, kcal, protein_g, carbs_g, fat_g, contains").in("id", ids);
    const food = new Map(foods.data!.map((f) => [f.id as string, f]));
    const profile = await db.from("profiles").select("exclusions").single();
    const excluded: string[] = profile.data!.exclusions;
    assertEquals(excluded, ["seafood"]);

    const slots = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
    const mains = new Map<string, number>();
    for (let n = 0; n < 7; n++) {
      const date = addDays(MENU_WEEK, n);
      const day = rows.data.filter((m) => m.day === date);
      // the four planned meals and the evening snack (FR-050)
      assertEquals(day.map((m) => m.slot).toSorted(), slots.toSorted(), date);
      for (const meal of day) {
        for (const i of meal.items) {
          // every item is a food of the list, with the list's nutrition for its weight
          const f = food.get(i.food_id!);
          assert(f, `${date} ${meal.slot}: ${i.name} is in the food list`);
          const scale = i.grams / f.portion_g;
          assertEquals(i.kcal, Math.round(f.kcal * scale), `${date} ${i.name} kcal`);
          assertEquals(i.protein_g, Math.round(f.protein_g * scale * 10) / 10, i.name);
          const breaks = (f.contains as string[]).filter((c) => excluded.includes(c));
          assertEquals(breaks, [], `${date} ${i.name}: no excluded food`);
        }
        assertEquals(meal.kcal, meal.items.reduce((sum, i) => sum + i.kcal, 0), "meal = items");
        assert(meal.note && meal.note.length <= 200, "a cooking note");
        if (["breakfast", "lunch", "dinner"].includes(meal.slot)) {
          const main = meal.items.toSorted((a, b) => b.kcal - a.kcal)[0]!.food_id!;
          mains.set(main, (mains.get(main) ?? 0) + 1);
          const first = meal.items[0]!.food_id!;
          if (first !== main) mains.set(first, (mains.get(first) ?? 0) + 1);
        }
      }
      const kcal = day.reduce((sum, m) => sum + m.kcal, 0);
      const protein = day.flatMap((m) => m.items).reduce((sum, i) => sum + i.protein_g, 0);
      assert(Math.abs(kcal - target_kcal) <= target_kcal * 0.05, `${date}: ${kcal} kcal within 5%`);
      assert(protein >= protein_g * 0.9, `${date}: ${protein} g protein, at least 90%`);
    }
    for (const [id, times] of mains) {
      assert(times <= 2, `${food.get(id)!.slug} is a main dish ${times} times`);
    }

    // Monday: the titles of board 32, the dinner and note of board 33.
    const monday = rows.data.filter((m) => m.day === MENU_WEEK);
    const bySlot = (slot: string) => monday.find((m) => m.slot === slot)!;
    assertEquals(slots.map((slot) => bySlot(slot).title), [
      "Menemen, beyaz peynir, ekmek",
      "Mercimek çorbası, ızgara tavuk, bulgur",
      "Yoğurt, ceviz",
      "Izgara köfte, taze fasulye, cacık",
      "Kefir, mandalina",
    ]);
    const dinner = bySlot("dinner");
    assertEquals(dinner.items.map((i) => `${i.name}, ${i.portion_label}`), [
      "Izgara köfte, 4 adet (120 g)",
      "Zeytinyağlı taze fasulye, 200 g",
      "Cacık, 1 kase",
      "Tam buğday ekmeği, 1 ince dilim",
    ]);
    assertEquals(
      dinner.note,
      "Köfteyi yağsız tavada ya da ızgarada pişir. Fasulyeye bir yemek kaşığından fazla zeytinyağı koyma.",
    );
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: Ramadan mode on a day inside Ramadan 2027 (D78)", async () => {
  const email = `fixture-${crypto.randomUUID()}@example.com`;
  try {
    await createReference(email, { ramadan: true, storyDay: false });
    const user = await asUser(email);
    const profile = await user.from("profiles").select("ramadan_mode, city").single();
    assertEquals(profile.data, { ramadan_mode: true, city: "İstanbul" });
    // The week's test rows, read as the user reads today's imsak and iftar.
    const times = await user.from("ramadan_times").select("city, day, imsak, iftar")
      .eq("city", "İstanbul").gte("day", RAMADAN_DATE).lte("day", addDays(RAMADAN_DATE, 6))
      .order("day");
    assertEquals(
      times.data,
      RAMADAN_TIMES.map((t) => ({ ...t, imsak: `${t.imsak}:00`, iftar: `${t.iftar}:00` })),
    );
    // The sahur: 800 kcal, its whole budget; what is left gives iftar its 900 (spec US10).
    const meals = await user.from("meals").select("slot, budget_kcal, ate_as_advised")
      .eq("local_date", RAMADAN_DATE);
    assertEquals(meals.data, [{ slot: "sahur", budget_kcal: 800, ate_as_advised: true }]);
    const day = await user.from("day_totals").select("kcal").eq("local_date", RAMADAN_DATE)
      .single();
    assertEquals(day.data?.kcal, 800);
    const open = openRamadanSlots(18 * 60 + 20, times.data![0]!, new Set(["sahur"] as const));
    assertEquals(open, RAMADAN_DAY.slice(1));
    assertEquals(mealBudget(2050, 800, open, "iftar", true), 900);
  } finally {
    await removeUser(email);
  }
});

Deno.test("reference fixture: the group of boards 67, 68 and 82, read as the user", async () => {
  const email = `fixture-${crypto.randomUUID()}@example.com`;
  const members = GROUP_MEMBERS.map((_, n) => groupMemberEmail(email, n));
  try {
    await createReference(email, { groups: true, storyDay: false });
    const user = await asUser(email);
    // Board 67: the four public groups in its order, "Üyesin" on the last.
    const list = await user.from("group_list").select("id, name, is_member, member_count")
      .eq("is_private", false).order("created_at");
    assertEquals(list.data?.map((g) => [g.name, g.is_member]), [
      ["Yeni başlayanlar", false],
      ["Hafif Türk mutfağı", false],
      ["Ramazan'da dengeli beslenme", false],
      [GROUP, true],
    ]);
    const group = list.data![3]!;
    assert(group.member_count >= 13, "Deniz and the twelve others");

    // The group is shared with every user of the stack: this fixture's posts are its members'.
    const users = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (users.error) throw users.error;
    const ours = new Set(
      users.data.users.filter((u) => members.includes(u.email ?? "")).map((u) => u.id),
    );
    assertEquals(ours.size, GROUP_MEMBERS.length);

    // Board 68: Elif's post two hours ago with 12 likes, Deniz's among them, and 3 comments;
    // Murat's yesterday.
    const feed = await user.from("group_feed")
      .select("id, user_id, author_name, body, created_at, like_count, liked, comment_count")
      .eq("group_id", group.id).order("created_at", { ascending: false });
    const posts = feed.data!.filter((p) => ours.has(p.user_id));
    assertEquals(
      posts.map(({ author_name, body, like_count, liked, comment_count }) => ({
        author_name,
        body,
        like_count,
        liked,
        comment_count,
      })),
      [
        {
          author_name: "Elif",
          body: GROUP_POSTS[0]!.body,
          like_count: 12,
          liked: true,
          comment_count: 3,
        },
        {
          author_name: "Murat",
          body: GROUP_POSTS[1]!.body,
          like_count: 0,
          liked: false,
          comment_count: 0,
        },
      ],
    );
    const hoursAgo = (at: string) => (Date.now() - Date.parse(at)) / 3_600_000;
    assert(Math.abs(hoursAgo(posts[0]!.created_at) - 2) < 0.1, "2 saat önce");
    assert(hoursAgo(posts[1]!.created_at) > 24 && hoursAgo(posts[1]!.created_at) < 48, "Dün");

    // Board 82: the three comments on Elif's post, oldest first.
    const comments = await user.from("post_comments").select("author_name, body")
      .eq("post_id", posts[0]!.id).order("created_at");
    assertEquals(
      comments.data,
      GROUP_COMMENTS.map((c) => ({ author_name: c.author, body: c.body })),
    );
  } finally {
    for (const address of [email, ...members]) await removeUser(address);
  }
});
