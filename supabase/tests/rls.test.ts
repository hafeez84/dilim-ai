// Row-level security and table checks against the local stack (supabase start, supabase db reset).
//
//   deno test -A supabase/tests/rls.test.ts
//
// Reads SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or `supabase status` when
// they are not set. Two users sign in with an e-mail code; each gets a row in every table of
// TABLES; user A must not see, change or delete user B's rows, and may do to its own rows only
// what `user` lists. A new table is one more entry in TABLES (and its rules in REJECTS). The
// views day_totals and badges, the functions day_target, streak, menus_due, weigh_in,
// frequent_foods and frequent_meals, the shared foods, the bucket plates, meal_times as a setting
// (D40), deleting a dietitian note, the templated chat messages and a logged meal whose menu meal
// is replaced have their own steps after the rules, as have plan_update, export_user,
// expired_exports, subscription_access and the bucket exports, and the reference tables
// weather_cache and ramadan_times (read by every signed-in user, written by no session). The
// community tables of story 12, whose rows are shared within a group, have a test of their own
// at the end with three users.

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";

type Row = Record<string, unknown>;
type Op = "select" | "insert" | "update" | "delete";

interface Table {
  name: string;
  owner: "id" | "user_id" | "owner_id"; // the column that holds the user's id
  user: Op[]; // what a signed-in user may do with their own rows
  row: (userId: string) => Row; // a valid row for that user
  change: Row; // an update the user tries on rows
  before?: (userId: string) => Promise<void>; // creates what `row` refers to
}

const ALL: Op[] = ["select", "insert", "update", "delete"];

/** A meal of the story day (the reference plate before it is eaten). */
const meal = (user_id: string): Row => ({
  user_id,
  local_date: "2026-12-28",
  eaten_at: "2026-12-28T19:40:00+03:00",
  slot: "dinner",
  source: "photo",
  title: "Akşam yemeği",
  budget_kcal: 650,
  advised_kcal: 585,
  verdict: "eat_part",
});

/** An item of a meal: Adana kebap of the reference plate unless `change` says otherwise. */
const item = (user_id: string, meal_id: string, change: Row = {}): Row => ({
  user_id,
  meal_id,
  name: "Adana kebap",
  portion_label: "1 şiş, yaklaşık 150 g",
  grams: 150,
  category: "protein",
  kcal: 380,
  protein_g: 30,
  carbs_g: 2,
  fat_g: 28,
  fiber_g: 0,
  sugar_g: 0,
  sodium_mg: 620,
  advised_fraction: 1,
  eaten_fraction: 1,
  estimated: true,
  ...change,
});

/** One meal per user that meal_items and day_adjustments refer to. */
const parents = new Map<string, string>();
async function parentMeal(userId: string) {
  if (parents.has(userId)) return;
  const { data, error } = await admin.from("meals").insert(meal(userId)).select("id").single();
  if (error) throw error;
  parents.set(userId, data.id);
}

/** One menu per user, of the week after the story day's, that menu_meals refer to. */
const MENU_WEEK = "2027-01-04";
const menus = new Map<string, string>();
async function parentMenu(userId: string) {
  if (menus.has(userId)) return;
  const { data, error } = await admin.from("weekly_menus")
    .insert({ user_id: userId, week_start: MENU_WEEK, target_kcal: 2050, status: "ready" })
    .select("id").single();
  if (error) throw error;
  menus.set(userId, data.id);
}

/** The Monday dinner of board 33, in that menu's week. */
const menuMeal = (user_id: string): Row => ({
  user_id,
  menu_id: menus.get(user_id)!,
  day: MENU_WEEK,
  slot: "dinner",
  title: "Izgara köfte, taze fasulye, cacık",
  items: [{
    food_id: null,
    name: "Izgara köfte",
    portion_label: "4 adet (120 g)",
    grams: 120,
    kcal: 318,
    protein_g: 20.4,
    carbs_g: 5.9,
    fat_g: 22.9,
  }],
  kcal: 318,
  note: "Köfteyi yağsız tavada ya da ızgarada pişir.",
});

/** A user's own food, as a corrected dish is saved (FR-170). */
const food = (owner_id: string | null): Row => ({
  owner_id,
  name_tr: "Annemin kuru fasulyesi",
  category: "mixed",
  portion_label_tr: "1 kase",
  portion_g: 250,
  kcal: 310,
  protein_g: 15,
  carbs_g: 40,
  fat_g: 10,
  fiber_g: 12,
  sugar_g: 3,
  sodium_mg: 600,
  recognised_as: owner_id ? "kuru fasulye" : null,
});

/** A shared food written by the service role, as the seed and the barcode lookup do. */
const SHARED = { ...food(null), slug: "rls_test_food", barcode: "8690000000000" };

/** A city's weather and a Ramadan day as the service role writes them (weather-refresh, story
 * 10's seed). Kilis's row is put back afterwards; no Ramadan falls in July 2026. */
const WEATHER = {
  city: "Kilis",
  fetched_at: "2026-12-28T16:00:00+00:00",
  temp_c: 2,
  high_c: 4,
  condition: "snow",
};
const RAMADAN = { city: "Kilis", day: "2026-07-01", imsak: "04:12:00", iftar: "20:05:00" };

const TABLES: Table[] = [
  {
    name: "profiles",
    owner: "id",
    user: ["select", "update"],
    row: (id) => ({
      id,
      sex: "male",
      birth_date: "1996-03-14",
      height_cm: 178,
      workouts: "0-2",
      goal: "lose",
      target_weight_kg: 80.0,
    }),
    change: { display_name: "Değişti" },
  },
  {
    name: "consents",
    owner: "user_id",
    user: ["select", "insert"],
    row: (user_id) => ({
      user_id,
      kind: "health_data",
      granted: true,
      text_version: "2026-12",
    }),
    change: { granted: false },
  },
  {
    name: "plans",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      start_date: "2026-12-17",
      start_weight_kg: 92.0,
      target_weight_kg: 80.0,
      energy_need_kcal: 2600,
      deficit_kcal: 550,
      target_kcal: 2050,
      protein_g: 140,
      carbs_g: 220,
      fat_g: 68,
      target_date: "2027-06-03",
    }),
    change: { overridden: true },
  },
  {
    // A user deletes any weigh-in but the first (D55): the only row here is the first, so it
    // stays; the step "weigh_ins: a later weigh-in can be deleted" covers the rest.
    name: "weigh_ins",
    owner: "user_id",
    user: ["select", "insert"],
    row: (user_id) => ({
      user_id,
      local_date: "2026-12-17",
      weight_kg: 92.0,
      source: "manual",
    }),
    change: { weight_kg: 91.5 },
  },
  {
    name: "subscriptions",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({ user_id, status: "trial" }),
    change: { status: "active" },
  },
  {
    // 0015: a user reads only their own purchase id; the sign-up trigger gave one already.
    name: "purchase_ids",
    owner: "user_id",
    user: ["select"],
    before: async (id) => {
      await admin.from("purchase_ids").delete().eq("user_id", id);
    },
    row: (user_id) => ({ user_id }),
    change: { purchase_id: crypto.randomUUID() },
  },
  {
    name: "ai_calls",
    owner: "user_id",
    user: [],
    row: (user_id) => ({
      user_id,
      route: "plate",
      model: "claude-haiku-5-5",
      input_tokens: 1200,
      output_tokens: 300,
      latency_ms: 2400,
      ok: true,
      local_date: "2026-12-17",
    }),
    change: { ok: false },
  },
  {
    name: "foods",
    owner: "owner_id",
    user: ALL,
    row: food,
    change: { kcal: 300 },
  },
  {
    name: "meals",
    owner: "user_id",
    user: ALL,
    row: meal,
    change: { title: "Akşam yemeği, kebapçı" },
  },
  {
    name: "meal_items",
    owner: "user_id",
    user: ALL,
    before: parentMeal,
    row: (user_id) => item(user_id, parents.get(user_id)!),
    change: { eaten_fraction: 0.5 },
  },
  {
    name: "saved_meals",
    owner: "user_id",
    user: ALL,
    row: (user_id) => ({
      user_id,
      name: "Menemenli kahvaltı",
      items: [{ name: "Menemen", portion_label: "1 porsiyon", kcal: 280 }],
      kcal: 280,
    }),
    change: { name: "Pazar kahvaltısı" },
  },
  {
    name: "day_adjustments",
    owner: "user_id",
    user: ALL,
    before: parentMeal,
    row: (user_id) => ({
      user_id,
      local_date: "2026-12-29",
      delta_kcal: -80,
      source_meal_id: parents.get(user_id)!,
    }),
    change: { delta_kcal: -40 },
  },
  {
    name: "scan_cache",
    owner: "user_id",
    user: [],
    row: (user_id) => ({
      user_id,
      photo_hash: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      result: { items: [] },
    }),
    change: { result: {} },
  },
  {
    // The user deletes a note by setting deleted_at only; its own step covers that.
    name: "dietitian_notes",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      kind: "pattern",
      key: "dinner_over_budget",
      text: "Akşam yemeklerinde porsiyonu aşmaya yatkınsın. Son 12 günde 4 kez oldu.",
      evidence: { count: 4, period_days: 12 },
    }),
    change: { text: "Değişti" },
  },
  {
    name: "chat_messages",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      role: "assistant",
      content:
        "Akşam yemeğine 15 dakika var. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.",
      template: "pre_meal",
      local_date: "2026-12-28",
      slot: "dinner",
      action: "open_scan",
    }),
    change: { content: "Değişti" },
  },
  {
    // D136: a meal the chat proposed; the user logs it with log_meal_proposal, writes nothing.
    name: "meal_proposals",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      local_date: "2026-12-28",
      slot: "snack",
      title: "Elma",
      items: [{ name: "Elma", kcal: 94 }],
      kcal: 94,
    }),
    change: { kcal: 1 },
  },
  {
    name: "weekly_menus",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      week_start: "2026-12-28",
      target_kcal: 2050,
      changes_used: 1,
      status: "ready",
    }),
    change: { changes_used: 2 },
  },
  {
    name: "menu_meals",
    owner: "user_id",
    user: ["select"],
    before: parentMenu,
    row: menuMeal,
    change: { title: "Değişti" },
  },
  {
    name: "weekly_reviews",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      week_start: "2026-12-21",
      weight_change_kg: -0.6,
      avg_kcal: 2010,
      meals_on_plan: 23,
      meals_planned: 28,
      went_well: ["Kahvaltıyı hiç atlamadın.", "28 öğünün 23'ünde önerilen kadar yedin."],
      struggled: ["Akşam yemeklerinde 3 kez bütçeyi aştın."],
      goal: "Akşam tabağını çekmeden yemeğe başlama.",
    }),
    change: { goal: "Değişti." },
  },
  {
    name: "water_logs",
    owner: "user_id",
    user: ALL,
    row: (user_id) => ({ user_id, local_date: "2026-12-28", ml: 250 }),
    change: { ml: 500 },
  },
  {
    // Board 52: a 30-minute moderate walk, 170 kcal from rules.ts exerciseKcal at 90.9 kg.
    name: "exercise_logs",
    owner: "user_id",
    user: ALL,
    row: (user_id) => ({
      user_id,
      local_date: "2026-12-28",
      kind: "walk",
      minutes: 30,
      intensity: "moderate",
      kcal: 170,
    }),
    change: { minutes: 45, kcal: 260 },
  },
  {
    name: "activity_days",
    owner: "user_id",
    user: ALL,
    row: (user_id) => ({ user_id, local_date: "2026-12-28", steps: 6240, exercise_minutes: 35 }),
    change: { steps: 7000 },
  },
  {
    // A rejected claim, so that it does not end the user's access in the later steps
    // (subscription_access); the step of that function covers a requested one.
    name: "guarantee_claims",
    owner: "user_id",
    user: ["select"],
    row: (user_id) => ({
      user_id,
      started_on: "2026-12-17",
      amount: 849.99,
      currency: "TRY",
      status: "rejected",
      resolved_at: "2027-01-20T10:00:00+00:00",
    }),
    change: { status: "paid_directly" },
  },
  {
    name: "support_messages",
    owner: "user_id",
    user: ["select", "insert"],
    row: (user_id) => ({ user_id, body: "Aboneliğimi göremiyorum." }),
    change: { body: "Değişti" },
  },
];

const CHECK = "23514"; // check_violation
const UNIQUE = "23505"; // unique_violation
const FOREIGN = "23503"; // foreign_key_violation
const NOT_NULL = "23502"; // not_null_violation
const BAD_ENUM = "22P02"; // invalid_text_representation
const DENIED = "42501"; // insufficient_privilege, also "violates row-level security policy"

async function localEnv() {
  let url = Deno.env.get("SUPABASE_URL");
  let anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    const out = await new Deno.Command("supabase", {
      args: ["status", "-o", "json"],
      cwd: new URL(".", import.meta.url).pathname,
      stderr: "null",
    }).output();
    if (!out.success) {
      throw new Error("local stack not running: run `supabase start`");
    }
    const status = JSON.parse(new TextDecoder().decode(out.stdout));
    url ??= status.API_URL as string;
    anonKey ??= status.ANON_KEY as string;
    serviceKey ??= status.SERVICE_ROLE_KEY as string;
  }
  return { url, anonKey, serviceKey };
}

const env = await localEnv();
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.url, env.serviceKey, options);

// A user created through the admin API and signed in with the six-digit e-mail code, as the app
// does (the code comes from generateLink instead of the mail).
async function signedInUser(): Promise<{ id: string; db: SupabaseClient }> {
  const email = `rls-${crypto.randomUUID()}@example.com`;
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const link = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (link.error) throw link.error;
  assertEquals(link.data.properties.email_otp.length, 6);
  const db = createClient(env.url, env.anonKey, options);
  const session = await db.auth.verifyOtp({
    email,
    token: link.data.properties.email_otp,
    type: "email",
  });
  if (session.error) throw session.error;
  return { id: created.data.user.id, db };
}

async function rowsOf(table: Table, userId: string): Promise<Row[]> {
  const { data, error } = await admin.from(table.name).select().eq(
    table.owner,
    userId,
  );
  if (error) throw error;
  return data;
}

async function adminInsert(table: string, rows: Row | Row[]) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw error;
}

Deno.test("row-level security and checks of the core tables", async (t) => {
  const a = await signedInUser();
  const b = await signedInUser();
  const kilis = await admin.from("weather_cache").select().eq("city", WEATHER.city).maybeSingle();
  if (kilis.error) throw kilis.error;
  try {
    for (const table of TABLES) {
      const may = (op: Op) => table.user.includes(op);

      await t.step(
        `${table.name}: a user reaches only their own rows`,
        async () => {
          for (const user of [a, b]) await table.before?.(user.id);
          // A writes its own row where allowed; otherwise the service role does.
          const own = await a.db.from(table.name).insert(table.row(a.id));
          assertEquals(
            own.error?.code,
            may("insert") ? undefined : DENIED,
            "insert own row",
          );
          if (!may("insert")) await adminInsert(table.name, table.row(a.id));
          await adminInsert(table.name, table.row(b.id));
          const bRows = await rowsOf(table, b.id);

          const read = await a.db.from(table.name).select();
          assertEquals(read.error, null);
          // Shared foods have no owner and are everyone's; their own step covers them.
          const seen = read.data!.map((r) => r[table.owner]).filter((id) => id !== null);
          assertEquals(seen, may("select") ? [a.id] : [], "rows A can read");

          await a.db.from(table.name).update(table.change).eq(
            table.owner,
            b.id,
          );
          await a.db.from(table.name).delete().eq(table.owner, b.id);
          const forB = await a.db.from(table.name).insert(table.row(b.id));
          assertEquals(forB.error?.code, DENIED, "insert a row for B");
          assertEquals(
            await rowsOf(table, b.id),
            bRows,
            "B's rows after A's update and delete",
          );

          const aRows = await rowsOf(table, a.id);
          await a.db.from(table.name).update(table.change).eq(
            table.owner,
            a.id,
          );
          const changed = aRows.map((r) => ({ ...r, ...table.change }));
          assertEquals(
            await rowsOf(table, a.id),
            may("update") ? changed : aRows,
            "update own",
          );

          await a.db.from(table.name).delete().eq(table.owner, a.id);
          const left = (await rowsOf(table, a.id)).length;
          assertEquals(left, may("delete") ? 0 : aRows.length, "delete own");
        },
      );
    }

    // One case per rule of T010, each on rows that are valid but for that rule. B's rows from
    // the steps above are still there.
    const named = (name: string) => TABLES.find((table) => table.name === name)!;
    const updateB = (name: string, change: Row) =>
      admin.from(name).update(change).eq(named(name).owner, b.id);
    const insertB = (name: string, change: Row = {}) =>
      admin.from(name).insert({ ...named(name).row(b.id), ...change });
    const updateOwnProfile = (change: Row) => a.db.from("profiles").update(change).eq("id", a.id);
    const meals = { breakfast: "08:00", lunch: "13:00", snack: "16:30" };
    const reminders = { missed_meal: true, weigh_in: true, evening: true };
    await adminInsert("foods", SHARED);
    const weather = await admin.from("weather_cache").upsert(WEATHER);
    if (weather.error) throw weather.error;
    await adminInsert("ramadan_times", RAMADAN);
    const insertShared = (change: Row) => admin.from("foods").insert({ ...SHARED, ...change });
    const text = (length: number) => "a".repeat(length);
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    const itemNutrients = [
      "kcal",
      "protein_g",
      "carbs_g",
      "fat_g",
      "fiber_g",
      "sugar_g",
      "sodium_mg",
    ];

    type Reject = [
      rule: string,
      code: string,
      attempt: () => PromiseLike<{ error: { code: string } | null }>,
    ];
    const REJECTS: Reject[] = [
      [
        "profiles.display_name 1 to 40 characters",
        CHECK,
        () => updateB("profiles", { display_name: "" }),
      ],
      [
        "profiles.birth_date written only by functions",
        DENIED,
        () => updateOwnProfile({ birth_date: "2010-01-01" }),
      ],
      [
        "profiles.height_cm 120 to 230",
        CHECK,
        () => updateB("profiles", { height_cm: 119 }),
      ],
      [
        "profiles.target_weight_kg body mass index 18.5 or over",
        CHECK,
        () => updateB("profiles", { target_weight_kg: 58.0 }),
      ],
      [
        "profiles.target_weight_kg null when keeping",
        CHECK,
        () => updateB("profiles", { goal: "keep" }),
      ],
      [
        "profiles.meal_times four keys",
        CHECK,
        () => updateB("profiles", { meal_times: meals }),
      ],
      [
        "profiles.meal_times HH:MM",
        CHECK,
        () => updateB("profiles", { meal_times: { ...meals, dinner: "7:30" } }),
      ],
      [
        "profiles.reminders five switches",
        CHECK,
        () =>
          updateB("profiles", {
            reminders: { ...reminders, pre_meal: "yes", water: false },
          }),
      ],
      [
        "profiles.language tr, en or de",
        CHECK,
        () => updateB("profiles", { language: "fr" }),
      ],
      [
        "profiles.city one of the 81 provinces",
        CHECK,
        () => updateB("profiles", { city: "Paris" }),
      ],
      [
        "profiles.invite_code 8 characters",
        CHECK,
        () => updateB("profiles", { invite_code: "ABC" }),
      ],
      ["profiles.invite_code unique", UNIQUE, async () => {
        const { data } = await admin.from("profiles").select("invite_code").eq(
          "id",
          a.id,
        ).single();
        return updateB("profiles", { invite_code: data!.invite_code });
      }],
      [
        "profiles.tone gentle or direct",
        BAD_ENUM,
        () => updateB("profiles", { tone: "harsh" }),
      ],
      [
        "profiles.free_advice_used set only by the server",
        DENIED,
        () => updateOwnProfile({ free_advice_used: true }),
      ],
      [
        "plans.start_weight_kg 30.0 to 300.0",
        CHECK,
        () => insertB("plans", { active: false, start_weight_kg: 29.9 }),
      ],
      [
        "plans.deficit_kcal -550 to 1000",
        CHECK,
        () =>
          insertB("plans", {
            active: false,
            deficit_kcal: 1050,
            target_kcal: 1550,
          }),
      ],
      [
        "plans.target_kcal = energy_need_kcal - deficit_kcal",
        CHECK,
        () => insertB("plans", { active: false, target_kcal: 2000 }),
      ],
      [
        "plans.target_kcal not below the minimum intake",
        CHECK,
        () =>
          insertB("plans", {
            active: false,
            energy_need_kcal: 2100,
            deficit_kcal: 1000,
            target_kcal: 1100,
          }),
      ],
      ["plans.active one per user", UNIQUE, () => insertB("plans")],
      [
        "weigh_ins.weight_kg 30.0 to 300.0",
        CHECK,
        () => insertB("weigh_ins", { local_date: "2026-12-18", weight_kg: 300.1 }),
      ],
      [
        "weigh_ins.source manual or health",
        CHECK,
        () => insertB("weigh_ins", { local_date: "2026-12-18", source: "scale" }),
      ],
      ["weigh_ins.local_date one per day", UNIQUE, () => insertB("weigh_ins")],
      [
        "subscriptions.status none, trial, active or expired",
        BAD_ENUM,
        () => updateB("subscriptions", { status: "paused" }),
      ],
      [
        "subscriptions one row per user",
        UNIQUE,
        () => insertB("subscriptions"),
      ],
      [
        "subscriptions.first_amount above 0",
        CHECK,
        () => updateB("subscriptions", { first_amount: 0, currency: "TRY" }),
      ],
      [
        "subscriptions.currency an ISO code",
        CHECK,
        () => updateB("subscriptions", { first_amount: 849.99, currency: "TL" }),
      ],
      [
        "subscriptions.first_amount and currency together",
        CHECK,
        () => updateB("subscriptions", { first_amount: 849.99, currency: null }),
      ],
      [
        "guarantee_claims one per person",
        UNIQUE,
        () => insertB("guarantee_claims"),
      ],
      [
        "guarantee_claims.status requested, refunded_by_store, paid_directly or rejected",
        CHECK,
        () => updateB("guarantee_claims", { status: "approved" }),
      ],
      [
        "guarantee_claims.resolved_at set exactly when the claim is resolved",
        CHECK,
        () => updateB("guarantee_claims", { resolved_at: null }),
      ],
      [
        "guarantee_claims.amount above 0",
        CHECK,
        () => updateB("guarantee_claims", { amount: 0 }),
      ],
      [
        "guarantee_claims.currency an ISO code",
        CHECK,
        () => updateB("guarantee_claims", { currency: "TL" }),
      ],
      [
        "support_messages.body at least 1 character",
        CHECK,
        () => insertB("support_messages", { body: "" }),
      ],
      [
        "support_messages.body at most 2,000 characters",
        CHECK,
        () => insertB("support_messages", { body: text(2001) }),
      ],
      [
        "support_messages.answered_at set by support, not by a session",
        DENIED,
        () =>
          a.db.from("support_messages").insert({
            user_id: a.id,
            body: "Merhaba",
            answered_at: "2027-01-20T10:00:00+00:00",
          }),
      ],
      [
        "ai_calls.route one of the six routes",
        CHECK,
        () => insertB("ai_calls", { route: "vision" }),
      ],
      ["foods.portion_g greater than 0", CHECK, () => insertB("foods", { portion_g: 0 })],
      ["foods nutrients 0 or more", CHECK, () => insertB("foods", { sugar_g: -0.1 })],
      ["foods.in_season months 1 to 12", CHECK, () => insertB("foods", { in_season: [12, 13] })],
      ["foods.in_season null for all year", CHECK, () => insertB("foods", { in_season: [] })],
      [
        "foods.recognised_as only on a user's own food",
        CHECK,
        () => insertShared({ slug: "other", barcode: null, recognised_as: "kuru fasulye" }),
      ],
      [
        "foods.slug only on shared foods",
        CHECK,
        () => insertB("foods", { slug: "annemin_kuru_fasulyesi" }),
      ],
      [
        "foods.slug unique among shared foods",
        UNIQUE,
        () => insertShared({ barcode: null }),
      ],
      [
        "foods.barcode unique among shared foods",
        UNIQUE,
        () => insertShared({ slug: "other" }),
      ],
      ["meals.title 1 to 80 characters", CHECK, () => updateB("meals", { title: "" })],
      ["meals.title at most 80 characters", CHECK, () => updateB("meals", { title: text(81) })],
      [
        "meals.advice_text at most 300 characters",
        CHECK,
        () => updateB("meals", { advice_text: text(301) }),
      ],
      [
        "meals.photo_path null unless profiles.keep_photos",
        CHECK,
        () => updateB("meals", { photo_path: `${b.id}/plate.jpg` }),
      ],
      ["meal_items.grams greater than 0", CHECK, () => insertB("meal_items", { grams: 0 })],
      ...itemNutrients.map((field): Reject => [
        `meal_items.${field} 0 or more`,
        CHECK,
        () => insertB("meal_items", { [field]: -1 }),
      ]),
      [
        "meal_items.advised_fraction null, 0, 0.5 or 1",
        CHECK,
        () => insertB("meal_items", { advised_fraction: 0.3 }),
      ],
      [
        "meal_items.eaten_fraction 0 to 3",
        CHECK,
        () => insertB("meal_items", { eaten_fraction: 3.5 }),
      ],
      [
        "meal_items.meal_id a meal of the same user",
        FOREIGN,
        () => insertB("meal_items", { meal_id: parents.get(a.id) }),
      ],
      [
        "saved_meals.name 1 to 60 characters",
        CHECK,
        () => updateB("saved_meals", { name: text(61) }),
      ],
      ["saved_meals.items an array", CHECK, () => updateB("saved_meals", { items: {} })],
      [
        "day_adjustments.delta_kcal -500 or more",
        CHECK,
        () => insertB("day_adjustments", { delta_kcal: -501 }),
      ],
      [
        "day_adjustments.delta_kcal 0 or less",
        CHECK,
        () => insertB("day_adjustments", { delta_kcal: 1 }),
      ],
      [
        "day_adjustments.source_meal_id a meal of the same user",
        FOREIGN,
        () => insertB("day_adjustments", { source_meal_id: parents.get(a.id) }),
      ],
      [
        "scan_cache.photo_hash a SHA-256 in hex",
        CHECK,
        () => insertB("scan_cache", { photo_hash: "abc" }),
      ],
      ["scan_cache.photo_hash unique per user", UNIQUE, () => insertB("scan_cache")],
      [
        "profiles.meal_times four keys, also from the user's session (D40)",
        CHECK,
        () => updateOwnProfile({ meal_times: meals }),
      ],
      [
        "profiles.meal_times HH:MM, also from the user's session (D40)",
        CHECK,
        () => updateOwnProfile({ meal_times: { ...meals, dinner: "25:00" } }),
      ],
      [
        "dietitian_notes.kind pattern, preference or action",
        BAD_ENUM,
        () => insertB("dietitian_notes", { key: "lunch_over_budget", kind: "fact" }),
      ],
      [
        "dietitian_notes.key unique among the user's active notes",
        UNIQUE,
        () => insertB("dietitian_notes"),
      ],
      [
        "dietitian_notes.key required for a pattern or an action",
        CHECK,
        () => insertB("dietitian_notes", { kind: "action", key: null, evidence: null }),
      ],
      [
        "dietitian_notes.key a lower-case identifier",
        CHECK,
        () => insertB("dietitian_notes", { key: "Dinner over budget" }),
      ],
      [
        "dietitian_notes.key not written again within 30 days of the user's delete",
        CHECK,
        async () => {
          await adminInsert("dietitian_notes", {
            ...named("dietitian_notes").row(b.id),
            key: "breakfast_skipped",
            deleted_at: daysAgo(29),
          });
          return insertB("dietitian_notes", { key: "breakfast_skipped" });
        },
      ],
      [
        "dietitian_notes.text at most 160 characters",
        CHECK,
        () => insertB("dietitian_notes", { key: "lunch_over_budget", text: text(161) }),
      ],
      [
        "dietitian_notes.text not empty while the note is active",
        CHECK,
        () => insertB("dietitian_notes", { key: "lunch_over_budget", text: "" }),
      ],
      [
        "dietitian_notes.evidence required for a pattern",
        CHECK,
        () => insertB("dietitian_notes", { key: "lunch_over_budget", evidence: null }),
      ],
      [
        "dietitian_notes.evidence a count and a period in days",
        CHECK,
        () =>
          insertB("dietitian_notes", {
            key: "lunch_over_budget",
            evidence: { count: "4", period_days: 12 },
          }),
      ],
      [
        "dietitian_notes.evidence count 1 or more",
        CHECK,
        () =>
          insertB("dietitian_notes", {
            key: "lunch_over_budget",
            evidence: { count: 0, period_days: 12 },
          }),
      ],
      [
        "dietitian_notes.effect null or an object",
        CHECK,
        () => insertB("dietitian_notes", { key: "lunch_over_budget", effect: ["chicken"] }),
      ],
      [
        "chat_messages.role user or assistant",
        CHECK,
        () =>
          insertB("chat_messages", { role: "system", template: null, slot: null, action: null }),
      ],
      ["chat_messages.content 1 or more characters", CHECK, () =>
        updateB("chat_messages", {
          content: "",
        })],
      [
        "chat_messages.content at most 2,000 characters",
        CHECK,
        () => updateB("chat_messages", { content: text(2001) }),
      ],
      [
        "chat_messages.template one of the six templated messages",
        CHECK,
        () => insertB("chat_messages", { template: "lunch_tip", slot: null }),
      ],
      [
        "chat_messages.template only on the dietitian's messages",
        CHECK,
        () =>
          insertB("chat_messages", {
            role: "user",
            template: "morning",
            slot: null,
            action: null,
          }),
      ],
      [
        "chat_messages.slot set for pre_meal and missed_meal",
        CHECK,
        () => insertB("chat_messages", { template: "missed_meal", slot: null }),
      ],
      [
        "chat_messages.slot null for the other templates",
        CHECK,
        () => insertB("chat_messages", { template: "morning" }),
      ],
      [
        "chat_messages.slot null on a message that is not templated",
        CHECK,
        () => insertB("chat_messages", { template: null }),
      ],
      [
        "chat_messages.action one of the five buttons",
        CHECK,
        () => updateB("chat_messages", { action: "open_shop" }),
      ],
      [
        "chat_messages.water_glasses 1 to 4",
        CHECK,
        () => updateB("chat_messages", { water_glasses: 5 }),
      ],
      ["meal_proposals one open proposal per user", UNIQUE, () => insertB("meal_proposals")],
      [
        "meal_proposals.items 1 to 6",
        CHECK,
        () => insertB("meal_proposals", { state: "replaced", items: [] }),
      ],
      [
        "chat_messages.action only on the dietitian's messages",
        CHECK,
        () =>
          insertB("chat_messages", {
            role: "user",
            template: null,
            slot: null,
          }),
      ],
      [
        "chat_messages.local_date required",
        NOT_NULL,
        () => insertB("chat_messages", { local_date: null }),
      ],
      [
        "chat_messages a templated message once per day and slot",
        UNIQUE,
        () => insertB("chat_messages"),
      ],
      [
        "chat_messages a templated message without a slot once per day",
        UNIQUE,
        async () => {
          const evening = { template: "evening", slot: null, action: null };
          await insertB("chat_messages", evening);
          return insertB("chat_messages", evening);
        },
      ],
      [
        "weekly_menus.week_start a Monday",
        CHECK,
        () => insertB("weekly_menus", { week_start: "2026-12-29" }),
      ],
      ["weekly_menus.week_start once per user", UNIQUE, () => insertB("weekly_menus")],
      [
        "weekly_menus.changes_used 0 to 3",
        CHECK,
        () => updateB("weekly_menus", { changes_used: 4 }),
      ],
      [
        "weekly_menus.changes_used 0 or more",
        CHECK,
        () => updateB("weekly_menus", { changes_used: -1 }),
      ],
      [
        "weekly_menus.status preparing, ready or failed",
        CHECK,
        () => updateB("weekly_menus", { status: "done" }),
      ],
      [
        "menu_meals.day inside the menu's week",
        CHECK,
        () => insertB("menu_meals", { day: "2027-01-11" }),
      ],
      [
        "menu_meals.day not before the menu's week",
        CHECK,
        () => insertB("menu_meals", { day: "2027-01-03" }),
      ],
      ["menu_meals.slot once per menu and day", UNIQUE, () => insertB("menu_meals")],
      [
        "menu_meals.note at most 200 characters",
        CHECK,
        () => insertB("menu_meals", { slot: "lunch", note: text(201) }),
      ],
      [
        "menu_meals.title 1 to 80 characters, as meals.title",
        CHECK,
        () => insertB("menu_meals", { slot: "lunch", title: text(81) }),
      ],
      [
        "menu_meals.items an array",
        CHECK,
        () => insertB("menu_meals", { slot: "lunch", items: {} }),
      ],
      [
        "menu_meals.menu_id a menu of the same user",
        FOREIGN,
        () => insertB("menu_meals", { slot: "lunch", menu_id: menus.get(a.id) }),
      ],
      ["meals.menu_meal_id a menu meal of the same user", FOREIGN, async () => {
        const { data } = await admin.from("menu_meals").select("id").eq("user_id", a.id).single();
        return insertB("meals", { menu_meal_id: data!.id });
      }],
      [
        "weekly_reviews.week_start a Monday",
        CHECK,
        () => insertB("weekly_reviews", { week_start: "2026-12-27" }),
      ],
      ["weekly_reviews.week_start once per user", UNIQUE, () => insertB("weekly_reviews")],
      [
        "weekly_reviews.went_well at most 2",
        CHECK,
        () => updateB("weekly_reviews", { went_well: ["Bir.", "İki.", "Üç."] }),
      ],
      [
        "weekly_reviews.struggled at most 2",
        CHECK,
        () => updateB("weekly_reviews", { struggled: ["Bir.", "İki.", "Üç."] }),
      ],
      [
        "weekly_reviews.goal at most 120 characters",
        CHECK,
        () => updateB("weekly_reviews", { goal: text(121) }),
      ],
      ["weekly_reviews.goal not empty", CHECK, () => updateB("weekly_reviews", { goal: "" })],
      [
        "weekly_reviews.goal exactly one sentence",
        CHECK,
        () => updateB("weekly_reviews", { goal: "Su iç. Akşam yürüyüşe çık." }),
      ],
      [
        "weekly_reviews.avg_kcal null or 0 or more (D50)",
        CHECK,
        () => updateB("weekly_reviews", { avg_kcal: -1 }),
      ],
      [
        "weekly_reviews.meals_on_plan not more than meals_planned",
        CHECK,
        () => updateB("weekly_reviews", { meals_on_plan: 29 }),
      ],
      ["water_logs.ml 50 or more", CHECK, () => insertB("water_logs", { ml: 49 })],
      ["water_logs.ml 2,000 or less", CHECK, () => insertB("water_logs", { ml: 2001 })],
      [
        "water_logs.local_date required",
        NOT_NULL,
        () => insertB("water_logs", { local_date: null }),
      ],
      [
        "exercise_logs.kind walk, run, weights or other",
        CHECK,
        () => insertB("exercise_logs", { kind: "swim" }),
      ],
      ["exercise_logs.minutes 1 or more", CHECK, () => insertB("exercise_logs", { minutes: 0 })],
      [
        "exercise_logs.minutes 240 or less (f111)",
        CHECK,
        () => insertB("exercise_logs", { minutes: 241 }),
      ],
      [
        "exercise_logs.minutes 180 or less when intense (f111)",
        CHECK,
        () => insertB("exercise_logs", { minutes: 181, intensity: "intense" }),
      ],
      [
        "exercise_logs.intensity light, moderate or intense",
        CHECK,
        () => insertB("exercise_logs", { intensity: "extreme" }),
      ],
      ["exercise_logs.kcal 0 or more", CHECK, () => insertB("exercise_logs", { kcal: -1 })],
      ["exercise_logs.kcal required", NOT_NULL, () => insertB("exercise_logs", { kcal: null })],
      ["activity_days.local_date once per user", UNIQUE, () => insertB("activity_days")],
      [
        "activity_days.steps 0 or more",
        CHECK,
        () => insertB("activity_days", { local_date: "2026-12-29", steps: -1 }),
      ],
      [
        "activity_days.exercise_minutes 0 to 1,440",
        CHECK,
        () => insertB("activity_days", { local_date: "2026-12-29", exercise_minutes: 1441 }),
      ],
      [
        "foods.brand at most 60 characters",
        CHECK,
        () => insertShared({ slug: "branded", barcode: "8690000000036", brand: text(61) }),
      ],
      [
        "foods.brand not empty",
        CHECK,
        () => insertShared({ slug: "branded", barcode: "8690000000036", brand: "" }),
      ],
      [
        "weather_cache.city one of the 81 provinces",
        CHECK,
        () => admin.from("weather_cache").insert({ ...WEATHER, city: "Paris" }),
      ],
      ["weather_cache.city once", UNIQUE, () => admin.from("weather_cache").insert(WEATHER)],
      [
        "weather_cache.condition clear, cloudy, rain or snow",
        BAD_ENUM,
        () => admin.from("weather_cache").update({ condition: "fog" }).eq("city", WEATHER.city),
      ],
      [
        "ramadan_times.city one of the 81 provinces",
        CHECK,
        () => admin.from("ramadan_times").insert({ ...RAMADAN, city: "Paris" }),
      ],
      [
        "ramadan_times.day once per city",
        UNIQUE,
        () => admin.from("ramadan_times").insert(RAMADAN),
      ],
    ];
    for (const [rule, code, attempt] of REJECTS) {
      await t.step(`rejects: ${rule}`, async () => {
        assertEquals((await attempt()).error?.code, code);
      });
    }

    await t.step("profiles.meal_times: a setting the user changes, own only (D40)", async () => {
      const times = { ...meals, dinner: "20:00" };
      assertEquals((await updateOwnProfile({ meal_times: times })).error, null);
      await a.db.from("profiles").update({ meal_times: times }).eq("id", b.id);
      const { data } = await admin.from("profiles").select("id, meal_times").in("id", [a.id, b.id]);
      const timesOf = new Map(data!.map((row) => [row.id, row.meal_times]));
      assertEquals(timesOf.get(a.id), times, "A's own");
      assertEquals(timesOf.get(b.id), { ...meals, dinner: "19:30" }, "B's after A's update");
    });

    await t.step(
      "dietitian_notes: deleted by the user, kept emptied, key free after 30 days",
      async () => {
        const note = named("dietitian_notes").row;
        const notes = (userId: string) =>
          admin.from("dietitian_notes").select("key, text, deleted_at")
            .eq("user_id", userId).eq("key", "dinner_over_budget");
        const deleteOwn = (deleted_at: string | null) =>
          a.db.from("dietitian_notes").update({ deleted_at }).eq("key", "dinner_over_budget");

        await a.db.from("dietitian_notes").update({ deleted_at: daysAgo(0) }).eq("user_id", b.id);
        assertEquals((await notes(b.id)).data?.[0]?.deleted_at, null, "B's note after A's delete");

        assertEquals((await deleteOwn("2000-01-01T00:00:00Z")).error, null, "A deletes own");
        const own = (await notes(a.id)).data!;
        assertEquals(own.length, 1, "the row stays");
        assertEquals(own[0]!.text, "", "its text is emptied");
        const lag = Math.abs(Date.parse(own[0]!.deleted_at) - Date.now());
        assert(lag < 60_000, "deleted_at is the server's time, not the one sent");
        await deleteOwn(null);
        assertEquals((await notes(a.id)).data, own, "after A tries to undo the delete");
        const again = await admin.from("dietitian_notes").insert(note(a.id));
        assertEquals(again.error?.code, CHECK, "the server writes the key again at once");

        await adminInsert("dietitian_notes", {
          ...note(b.id),
          key: "late_evening_snacks",
          deleted_at: daysAgo(31),
        });
        const later = await insertB("dietitian_notes", { key: "late_evening_snacks" });
        assertEquals(later.error, null, "the key 31 days after its delete");
      },
    );

    await t.step(
      "chat_messages: other slots, other days and plain messages are not limited",
      async () => {
        const preMeal = named("chat_messages").row(b.id);
        const plain = { template: null, slot: null, action: null };
        await adminInsert("chat_messages", [
          { ...preMeal, slot: "lunch" },
          { ...preMeal, local_date: "2026-12-29" },
          { ...preMeal, ...plain, role: "user", content: "Akşam dışarıdayım." },
          { ...preMeal, ...plain, role: "user", content: "Kebapçıya gidiyoruz." },
          { ...preMeal, ...plain, content: "Sorun değil.", action: "open_scan" },
        ]);
      },
    );

    // Row-level security would stop the inserts too; the grant must stop the call itself.
    await t.step("onboarding_complete: callable by the service role only", async () => {
      const { error } = await a.db.rpc("onboarding_complete", {
        p_user_id: b.id,
        p_profile: {},
        p_consents: [],
        p_plan: {},
      });
      assertEquals(
        error?.message,
        "permission denied for function onboarding_complete",
      );
    });

    await t.step("weigh_in and menus_due: callable by the service role only", async () => {
      const anon = createClient(env.url, env.anonKey, options);
      for (const db of [a.db, anon]) {
        const weighIn = await db.rpc("weigh_in", {
          p_user_id: b.id,
          p_local_date: "2026-12-28",
          p_weight_kg: 90.9,
          p_plan: null,
        });
        assertEquals(weighIn.error?.message, "permission denied for function weigh_in");
        const due = await db.rpc("menus_due");
        assertEquals(due.error?.message, "permission denied for function menus_due");
      }
    });

    await t.step("menus_due: who gets next week's menu from the job menus", async () => {
      // Sunday 10 January 2027 at 21:00 UTC: next week starts on 11 January. Both users have
      // earlier menus (28 December, 4 January) and health-data consent; only B's trial runs.
      const p_now = "2027-01-10T21:00:00Z";
      const due = async () => {
        const { data, error } = await admin.rpc("menus_due", { p_now });
        if (error) throw error;
        return (data as { user_id: string; week_start: string }[])
          .filter((row) => row.user_id === a.id || row.user_id === b.id);
      };
      await updateB("subscriptions", { expires_at: "2027-01-31T00:00:00Z" });
      assertEquals(await due(), [{ user_id: b.id, week_start: "2027-01-11" }]);

      await adminInsert("consents", { ...named("consents").row(b.id), granted: false });
      assertEquals(await due(), [], "after B withdrew consent");
      await adminInsert("consents", named("consents").row(b.id));
      await adminInsert("weekly_menus", {
        ...named("weekly_menus").row(b.id),
        week_start: "2027-01-11",
      });
      assertEquals(await due(), [], "once B has the menu of that week");
    });

    await t.step("foods: shared foods are readable and not writable", async () => {
      const shared = await a.db.from("foods").select().eq("slug", SHARED.slug);
      assertEquals(shared.data?.length, 1, "A reads the shared food");
      await a.db.from("foods").update({ kcal: 1 }).eq("slug", SHARED.slug);
      await a.db.from("foods").delete().eq("slug", SHARED.slug);
      const { data } = await admin.from("foods").select("kcal").eq("slug", SHARED.slug);
      assertEquals(data, [{ kcal: 310 }], "after A's update and delete");
      const add = await a.db.from("foods").insert({ ...SHARED, slug: "by_a", barcode: null });
      assertEquals(add.error?.code, DENIED, "A adds a shared food");
    });

    await t.step("meals.photo_path accepted once keep_photos is on", async () => {
      await admin.from("profiles").update({ keep_photos: true }).eq("id", b.id);
      const { error } = await updateB("meals", { photo_path: `${b.id}/plate.jpg` });
      assertEquals(error, null);
    });

    await t.step("day_totals: eaten totals of the user's own days only", async () => {
      // A meal for each user on 30 December: one item eaten whole, one half, one left.
      for (const user of [a, b]) {
        const { data, error } = await admin.from("meals")
          .insert({ ...meal(user.id), local_date: "2026-12-30" }).select("id").single();
        if (error) throw error;
        await adminInsert("meal_items", [
          item(user.id, data.id),
          item(user.id, data.id, {
            name: "Közlenmiş sebze",
            category: "vegetable",
            kcal: 35,
            protein_g: 1,
            carbs_g: 5,
            fat_g: 1.5,
            fiber_g: 2,
            sugar_g: 3,
            sodium_mg: 120,
            eaten_fraction: 0.5,
          }),
          item(user.id, data.id, {
            name: "Lavaş",
            category: "bread",
            kcal: 170,
            protein_g: 5,
            carbs_g: 34,
            fat_g: 1,
            fiber_g: 1.5,
            sugar_g: 1,
            sodium_mg: 330,
            eaten_fraction: 0,
          }),
        ]);
      }
      const day = await a.db.from("day_totals").select().eq("local_date", "2026-12-30");
      assertEquals(day.error, null);
      assertEquals(day.data, [{
        user_id: a.id,
        local_date: "2026-12-30",
        meals: 1,
        kcal: 398, // 380 + 17.5, rounded
        protein_g: 30.5,
        carbs_g: 4.5,
        fat_g: 28.8, // 28 + 0.75, to one decimal
        fiber_g: 1,
        sugar_g: 1.5,
        sodium_mg: 680,
        veg_fruit_items: 1,
      }]);
      const all = await a.db.from("day_totals").select("user_id");
      assert(all.data!.length > 0);
      assert(all.data!.every((row) => row.user_id === a.id), "A sees only own days");
    });

    await t.step("day_target: the plan in force on the date plus its adjustments", async () => {
      // A's plan of 17 December is followed by one of 31 December.
      await admin.from("plans").update({ active: false }).eq("user_id", a.id);
      await adminInsert("plans", {
        ...named("plans").row(a.id),
        start_date: "2026-12-31",
        energy_need_kcal: 2450,
        target_kcal: 1900,
        carbs_g: 180,
        fat_g: 63,
      });
      await adminInsert("day_adjustments", [
        {
          user_id: a.id,
          local_date: "2026-12-30",
          delta_kcal: -80,
          source_meal_id: parents.get(a.id),
        },
        {
          user_id: a.id,
          local_date: "2026-12-30",
          delta_kcal: -20,
          source_meal_id: parents.get(a.id),
        },
        {
          user_id: b.id,
          local_date: "2026-12-30",
          delta_kcal: -300,
          source_meal_id: parents.get(b.id),
        },
      ]);
      const target = (db: SupabaseClient, date: string, userId?: string) =>
        db.rpc("day_target", userId ? { p_date: date, p_user_id: userId } : { p_date: date });
      const plan = { protein_g: 140, carbs_g: 220, fat_g: 68 };
      assertEquals((await target(a.db, "2026-12-30")).data, [
        { target_kcal: 1950, plan_kcal: 2050, adjustment_kcal: -100, ...plan },
      ]);
      assertEquals((await target(a.db, "2026-12-31")).data, [
        {
          target_kcal: 1900,
          plan_kcal: 1900,
          adjustment_kcal: 0,
          ...plan,
          carbs_g: 180,
          fat_g: 63,
        },
      ]);
      assertEquals((await target(a.db, "2026-12-16")).data, [], "before the first plan");
      assertEquals((await target(a.db, "2026-12-30", b.id)).data, [], "A asks for B");
      assertEquals((await target(admin, "2026-12-30", b.id)).data, [
        { target_kcal: 1750, plan_kcal: 2050, adjustment_kcal: -300, ...plan },
      ], "the service role asks for B");

      // add_burned (story 11, D89): the calories of the exercises logged that day are added only
      // when the user turned the preference on; steps and health exercise minutes never count.
      await adminInsert("exercise_logs", [
        {
          user_id: a.id,
          local_date: "2026-12-30",
          kind: "walk",
          minutes: 30,
          intensity: "moderate",
          kcal: 170,
        },
        {
          user_id: a.id,
          local_date: "2026-12-30",
          kind: "run",
          minutes: 20,
          intensity: "intense",
          kcal: 260,
        },
        {
          user_id: a.id,
          local_date: "2026-12-29",
          kind: "weights",
          minutes: 40,
          intensity: "light",
          kcal: 120,
        },
      ]);
      await adminInsert("activity_days", {
        user_id: a.id,
        local_date: "2026-12-30",
        steps: 6240,
        exercise_minutes: 35,
      });
      assertEquals((await target(a.db, "2026-12-30")).data, [
        { target_kcal: 1950, plan_kcal: 2050, adjustment_kcal: -100, ...plan },
      ], "add_burned off: an exercise and an activity row leave the target unchanged");
      await admin.from("profiles").update({ add_burned: true }).eq("id", a.id);
      assertEquals((await target(a.db, "2026-12-30")).data, [
        { target_kcal: 2380, plan_kcal: 2050, adjustment_kcal: -100, ...plan },
      ], "add_burned on: the two exercises of the day (170 + 260), the activity row still nothing");
      assertEquals((await target(a.db, "2026-12-29")).data, [
        { target_kcal: 2170, plan_kcal: 2050, adjustment_kcal: 0, ...plan },
      ], "add_burned on: the exercise of another day does not count");
      await admin.from("profiles").update({ add_burned: false }).eq("id", a.id);
      assertEquals((await target(a.db, "2026-12-30")).data, [
        { target_kcal: 1950, plan_kcal: 2050, adjustment_kcal: -100, ...plan },
      ], "add_burned off again: the activity row changes nothing either");
      await admin.from("exercise_logs").delete().eq("user_id", a.id).in("local_date", [
        "2026-12-29",
        "2026-12-30",
      ]);
      await admin.from("activity_days").delete().eq("user_id", a.id).eq("local_date", "2026-12-30");
    });

    await t.step("streak: the user's own logged days only", async () => {
      // Both have meals on 28 and 30 December (above); B also on 29 December.
      const { data, error } = await admin.from("meals")
        .insert({ ...meal(b.id), local_date: "2026-12-29" }).select("id").single();
      if (error) throw error;
      const streak = (db: SupabaseClient, today: string, userId?: string) =>
        db.rpc("streak", userId ? { p_today: today, p_user_id: userId } : { p_today: today });
      assertEquals((await streak(a.db, "2026-12-30")).data, 1);
      assertEquals((await streak(a.db, "2026-12-31")).data, 1, "today without a meal yet");
      assertEquals((await streak(a.db, "2027-01-01")).data, 0, "yesterday without a meal");
      assertEquals((await streak(a.db, "2026-12-30", b.id)).data, 0, "A asks for B");
      assertEquals((await streak(admin, "2026-12-30", b.id)).data, 3, "the service role for B");
      const today = await a.db.rpc("streak");
      assertEquals(today.error, null, "today in the user's time zone");
      assertEquals(typeof today.data, "number");
      await admin.from("meals").delete().eq("id", data.id);
    });

    await t.step("badges: one row, the user's own", async () => {
      const own = await a.db.from("badges").select();
      assertEquals(own.error, null);
      assertEquals(own.data, [{
        user_id: a.id,
        first_plate: true, // the photographed meals above
        streak_7: false,
        first_kg: false,
        streak_30: false,
        lost_5kg: false,
        portion_master: false,
      }]);
      const all = await admin.from("badges").select("user_id").in("user_id", [a.id, b.id]);
      assertEquals(all.data?.length, 2, "the service role sees both");
    });

    // March 2027, far from the other steps' dates: the last 30 days up to 31 March are 2 to 31
    // March. Meals per user: `items` are [name, eaten_fraction, food_id?, grams?].
    type Logged = [
      date: string,
      slot: string,
      title: string,
      items: [string, number, string?, number?][],
    ];
    const logMeals = async (userId: string, meals: Logged[]) => {
      for (const [local_date, slot, title, items] of meals) {
        const { data, error } = await admin.from("meals")
          .insert({
            ...meal(userId),
            local_date,
            eaten_at: `${local_date}T13:00:00+03:00`,
            slot,
            title,
          })
          .select("id").single();
        if (error) throw error;
        await adminInsert(
          "meal_items",
          items.map(([name, eaten_fraction, food_id, grams], n) =>
            item(userId, data.id, {
              name,
              eaten_fraction,
              food_id: food_id ?? null,
              grams: grams ?? 150,
              kcal: 100 + n,
            })
          ),
        );
      }
    };
    const LUNCH = "Mercimek çorbası, ızgara tavuk";
    const MARCH_31 = "2027-03-31";

    await t.step(
      "frequent_foods: the user's ten most eaten foods of the last 30 days",
      async () => {
        const { data: shared } = await admin.from("foods").select("id").eq("slug", SHARED.slug)
          .single();
        const fasulye = shared!.id as string;
        const others = Array.from({ length: 9 }, (_, n): [string, number] => [`Yemek ${n + 1}`, 1]);
        await logMeals(a.id, [
          ["2027-03-01", "lunch", "Simit", [["Simit", 1], ["Simit", 1], ["Simit", 1]]], // too old
          ["2027-03-10", "lunch", LUNCH, [["Mercimek çorbası", 1], ["Izgara tavuk", 1]]],
          ["2027-03-12", "dinner", "Fasulye", [["Kuru fasulye", 1, fasulye]]],
          ["2027-03-20", "lunch", LUNCH, [["Mercimek çorbası", 1], ["Izgara tavuk", 0.5]]],
          ["2027-03-25", "dinner", "Izgara köfte", [["Izgara köfte", 1], ["Lavaş", 0], ...others]],
          ["2027-03-28", "dinner", "Annemin", [["Annemin kuru fasulyesi", 1, fasulye]]],
          ["2027-03-30", "lunch", LUNCH, [["Mercimek çorbası", 1, undefined, 300], [
            "Izgara tavuk",
            1,
          ]]],
        ]);
        await logMeals(b.id, [
          ["2027-03-29", "lunch", "Pide", [["Pide", 1]]],
          ["2027-03-30", "lunch", "Pide", [["Pide", 1]]],
        ]);
        const frequent = (db: SupabaseClient, userId?: string) =>
          db.rpc(
            "frequent_foods",
            userId ? { p_today: MARCH_31, p_user_id: userId } : {
              p_today: MARCH_31,
            },
          );

        const own = await frequent(a.db);
        assertEquals(own.error, null);
        const rows = own.data as Row[];
        assertEquals(rows.length, 10, "at most ten");
        assertEquals(rows.slice(0, 3).map((r) => [r.name, r.times, r.food_id]), [
          ["Izgara tavuk", 3, null],
          ["Mercimek çorbası", 3, null],
          ["Annemin kuru fasulyesi", 2, fasulye], // one food by its id, under its latest name
        ]);
        assertEquals(rows[1], {
          food_id: null,
          name: "Mercimek çorbası",
          portion_label: "1 şiş, yaklaşık 150 g",
          grams: 300, // the latest portion
          category: "protein",
          kcal: 100,
          protein_g: 30,
          carbs_g: 2,
          fat_g: 28,
          fiber_g: 0,
          sugar_g: 0,
          sodium_mg: 620,
          estimated: true,
          times: 3,
        });
        const names = rows.map((r) => r.name);
        assert(!names.includes("Simit"), "older than 30 days");
        assert(!names.includes("Lavaş"), "left uneaten");
        assert(!names.includes("Pide"), "B's food");
        assertEquals((await frequent(a.db, b.id)).data, [], "A asks for B");
        assertEquals(
          ((await frequent(admin, b.id)).data as Row[]).map((r) => [r.name, r.times]),
          [["Pide", 2]],
          "the service role for B",
        );
      },
    );

    await t.step(
      "frequent_meals: meals eaten twice or more in this slot, with their items",
      async () => {
        const frequent = (db: SupabaseClient, slot: string, userId?: string) =>
          db.rpc("frequent_meals", {
            p_slot: slot,
            p_today: MARCH_31,
            ...(userId ? { p_user_id: userId } : {}),
          });
        const lunch = await frequent(a.db, "lunch");
        assertEquals(lunch.error, null);
        const rows = lunch.data as Row[];
        assertEquals(rows.map((r) => [r.title, r.slot, r.times, r.kcal]), [
          [LUNCH, "lunch", 3, 201], // the latest: 100 + 101, both eaten whole
        ]);
        assertEquals(
          (rows[0]!.items as Row[]).map((
            i,
          ) => [i.name, i.grams, i.eaten_fraction, i.advised_fraction]),
          [["Izgara tavuk", 150, 1, undefined], ["Mercimek çorbası", 300, 1, undefined]],
          "the latest meal's items, most calories first, without the old advice",
        );
        assertEquals((await frequent(a.db, "dinner")).data, [], "no dinner twice with one title");
        assertEquals((await frequent(a.db, "lunch", b.id)).data, [], "A asks for B");
        assertEquals(
          ((await frequent(admin, "lunch", b.id)).data as Row[]).map((r) => r.title),
          ["Pide"],
        );
      },
    );

    await t.step("frequent_foods and frequent_meals: not callable without a session", async () => {
      const anon = createClient(env.url, env.anonKey, options);
      const foods = await anon.rpc("frequent_foods", { p_today: MARCH_31 });
      assertEquals(foods.error?.message, "permission denied for function frequent_foods");
      const meals = await anon.rpc("frequent_meals", { p_slot: "lunch", p_today: MARCH_31 });
      assertEquals(meals.error?.message, "permission denied for function frequent_meals");
    });

    await t.step("weigh_ins: a later weigh-in can be deleted, the first cannot (D55)", async () => {
      // A's first weigh-in (17 December) is left from the isolation step; B's too.
      const datesOf = async (userId: string) =>
        (await admin.from("weigh_ins").select("local_date").eq("user_id", userId).order(
          "local_date",
        ))
          .data!.map((r) => r.local_date);
      const later = { local_date: "2026-12-18", weight_kg: 90.9, source: "manual" };
      assertEquals((await a.db.from("weigh_ins").insert({ ...later, user_id: a.id })).error, null);
      await adminInsert("weigh_ins", { ...later, user_id: b.id });
      assertEquals(await datesOf(a.id), ["2026-12-17", "2026-12-18"]);

      await a.db.from("weigh_ins").delete().eq("user_id", a.id).eq("local_date", "2026-12-18");
      assertEquals(await datesOf(a.id), ["2026-12-17"], "own later entry deleted");
      await a.db.from("weigh_ins").delete().eq("user_id", a.id).eq("local_date", "2026-12-17");
      assertEquals(await datesOf(a.id), ["2026-12-17"], "own first entry stays");

      await a.db.from("weigh_ins").delete().eq("user_id", b.id).eq("local_date", "2026-12-18");
      const anon = createClient(env.url, env.anonKey, options);
      await anon.from("weigh_ins").delete().eq("user_id", b.id).eq("local_date", "2026-12-18");
      assertEquals(
        await datesOf(b.id),
        ["2026-12-17", "2026-12-18"],
        "another user's and anon's deletes do nothing",
      );
      await admin.from("weigh_ins").delete().eq("user_id", b.id).eq("local_date", "2026-12-18");
    });

    await t.step("meals.menu_meal_id: a logged meal stays when its menu meal goes", async () => {
      const { data: dinner } = await admin.from("menu_meals").select("id").eq("user_id", a.id)
        .single();
      const logged = await a.db.from("meals")
        .insert({ ...meal(a.id), source: "menu", menu_meal_id: dinner!.id }).select("id").single();
      assertEquals(logged.error, null, "A logs its own menu meal");
      // A change replaces the meal; deleting the whole menu does the same through the cascade.
      await admin.from("menu_meals").delete().eq("id", dinner!.id);
      const after = await admin.from("meals").select("menu_meal_id").eq("id", logged.data!.id);
      assertEquals(after.data, [{ menu_meal_id: null }]);
    });

    await t.step("plates: private, each user reaches only their own folder", async () => {
      const bucket = await admin.storage.getBucket("plates");
      assertEquals(bucket.data?.public, false);
      // A photo of `size` bytes: B's has 4, so a replacement by A would show in its size.
      const photo = (size = 4) => new Blob([new Uint8Array(size)], { type: "image/jpeg" });
      const plates = (db: SupabaseClient) => db.storage.from("plates");
      const own = `${a.id}/plate.jpg`;
      const theirs = `${b.id}/plate.jpg`;

      assertEquals((await plates(a.db).upload(own, photo())).error, null, "A uploads to own");
      assert((await plates(a.db).upload(theirs, photo())).error, "A uploads into B's folder");
      assert((await plates(a.db).upload("plate.jpg", photo())).error, "A uploads outside a folder");
      assertEquals((await plates(admin).upload(theirs, photo())).error, null);

      assert((await plates(a.db).download(theirs)).error, "A downloads B's photo");
      assertEquals((await plates(a.db).list(b.id)).data, [], "A lists B's folder");
      await plates(a.db).update(theirs, photo(8));
      await plates(a.db).remove([theirs]);
      const left = await plates(admin).download(theirs);
      assertEquals(left.data?.size, 4, "B's photo after A's update and remove");

      assertEquals((await plates(a.db).download(own)).error, null, "A downloads own");
      assertEquals((await plates(a.db).remove([own])).data?.length, 1, "A removes own");
      await plates(admin).remove([theirs]);
    });

    await t.step("plan_update, export_user, expired_exports: the service role only", async () => {
      const anon = createClient(env.url, env.anonKey, options);
      for (const db of [a.db, anon]) {
        const plan = await db.rpc("plan_update", { p_user_id: b.id, p_profile: {}, p_plan: null });
        assertEquals(plan.error?.message, "permission denied for function plan_update");
        const exported = await db.rpc("export_user", { p_user_id: b.id });
        assertEquals(exported.error?.message, "permission denied for function export_user");
        const expired = await db.rpc("expired_exports", { p_before: "2030-01-01T00:00:00Z" });
        assertEquals(expired.error?.message, "permission denied for function expired_exports");
      }
    });

    await t.step("subscription_access: the user's own state only; claimed, grace", async () => {
      const p_now = "2027-01-10T12:00:00+00:00";
      const access = async (db: SupabaseClient, p_user_id?: string) => {
        const { data, error } = await db.rpc(
          "subscription_access",
          p_user_id ? { p_user_id, p_now } : { p_now },
        );
        if (error) throw error;
        return data;
      };
      const set = async (table: string, change: Row) => {
        const { error } = await updateB(table, change);
        if (error) throw error;
      };
      const subscription = (change: Row) =>
        set("subscriptions", {
          status: "active",
          cancelled: false,
          verified_at: null,
          expires_at: null,
          ...change,
        });
      const anon = createClient(env.url, env.anonKey, options);
      assertEquals(
        (await anon.rpc("subscription_access", { p_user_id: b.id, p_now })).error?.message,
        "permission denied for function subscription_access",
      );

      await subscription({ expires_at: "2027-01-11T00:00:00+00:00" });
      assertEquals(await access(b.db), "active", "B's own, from its session");
      assertEquals(await access(admin, b.id), "active", "B's, for the service role");
      assertEquals(await access(a.db, b.id), "none", "B's, asked by A");
      assertEquals(await access(a.db), "none", "A's own: a trial row without a period");

      // Renewal on, the period over, the store silent: 72 hours from the period's end, or from
      // a later confirmation.
      await subscription({ expires_at: "2027-01-07T12:00:01+00:00" });
      assertEquals(await access(admin, b.id), "grace", "one second inside the 72 hours");
      await subscription({ expires_at: "2027-01-07T12:00:00+00:00" });
      assertEquals(await access(admin, b.id), "none", "exactly 72 hours");
      await subscription({
        expires_at: "2027-01-01T00:00:00+00:00",
        verified_at: "2027-01-09T00:00:00+00:00",
      });
      assertEquals(await access(admin, b.id), "grace", "confirmed after the period's end");
      await subscription({ verified_at: "2027-01-08T00:00:00+00:00" });
      assertEquals(await access(admin, b.id), "grace", "no period end known: from verified_at");
      await subscription({ expires_at: "2027-01-09T12:00:00+00:00", cancelled: true });
      assertEquals(await access(admin, b.id), "none", "renewal off: no grace");
      await subscription({ status: "expired", expires_at: "2027-01-11T00:00:00+00:00" });
      assertEquals(await access(admin, b.id), "none", "the store reported the end");

      await subscription({ expires_at: "2027-01-11T00:00:00+00:00" });
      await set("guarantee_claims", { status: "requested", resolved_at: null });
      assertEquals(await access(b.db), "claimed", "a claim ends the paid features (FR-185)");
      await set("guarantee_claims", {
        status: "rejected",
        resolved_at: "2027-01-20T10:00:00+00:00",
      });
      assertEquals(await access(b.db), "active", "a rejected claim does not");
    });

    await t.step("exports: private, no session reaches a file, its own included", async () => {
      const bucket = await admin.storage.getBucket("exports");
      assertEquals(bucket.data?.public, false);
      const file = () => new Blob(['{"profiles":[]}'], { type: "application/json" });
      const exports = (db: SupabaseClient) => db.storage.from("exports");
      const own = `${a.id}/export.json`;
      const theirs = `${b.id}/export.json`;
      for (const path of [own, theirs]) {
        assertEquals((await exports(admin).upload(path, file())).error, null);
      }
      for (const path of [own, theirs]) {
        assert((await exports(a.db).download(path)).error, `A downloads ${path}`);
        await exports(a.db).remove([path]);
        assertEquals((await exports(admin).download(path)).error, null, `${path} still there`);
      }
      assertEquals((await exports(a.db).list(a.id)).data, [], "A lists its own folder");
      assertEquals((await exports(a.db).list(b.id)).data, [], "A lists B's folder");
      assert((await exports(a.db).upload(`${a.id}/mine.json`, file())).error, "A uploads");
      const expired = await admin.rpc("expired_exports", { p_before: "2999-01-01T00:00:00Z" });
      assert((expired.data as string[]).includes(theirs), "expired_exports lists the file");
      await exports(admin).remove([own, theirs]);
    });

    await t.step(
      "weather_cache, ramadan_times: read when signed in, written by no session",
      async () => {
        const anon = createClient(env.url, env.anonKey, options);
        const cases = [
          {
            table: "weather_cache",
            row: WEATHER,
            key: { city: WEATHER.city },
            change: { temp_c: 30 },
          },
          {
            table: "ramadan_times",
            row: RAMADAN,
            key: { city: RAMADAN.city, day: RAMADAN.day },
            change: { iftar: "21:00:00" },
          },
        ];
        for (const { table, row, key, change } of cases) {
          const stored = () => admin.from(table).select().match(key);
          const before = (await stored()).data;
          assertEquals(before?.length, 1, `${table}: the service role's row`);
          assertEquals(
            (await a.db.from(table).select().match(key)).data,
            before,
            `${table}: A reads`,
          );
          const byAnon = await anon.from(table).select().eq("city", row.city);
          assert(!byAnon.data?.length, `${table}: no row without a session`);
          await a.db.from(table).update(change).eq("city", row.city);
          await a.db.from(table).delete().eq("city", row.city);
          assertEquals((await stored()).data, before, `${table}: after A's update and delete`);
          const add = await a.db.from(table).insert({ ...row, city: "Bartın" });
          assertEquals(add.error?.code, DENIED, `${table}: A adds a row`);
        }
      },
    );

    await t.step("deleting a user deletes all of their rows", async () => {
      for (const user of [a, b]) {
        const { error } = await admin.auth.admin.deleteUser(user.id);
        if (error) throw error;
        for (const table of TABLES) {
          assertEquals(await rowsOf(table, user.id), [], table.name);
        }
      }
    });
  } finally {
    // Already gone when the last step ran; this covers a failure before it.
    await admin.auth.admin.deleteUser(a.id);
    await admin.auth.admin.deleteUser(b.id);
    await admin.from("foods").delete().eq("slug", SHARED.slug);
    await admin.from("ramadan_times").delete().eq("city", RAMADAN.city).eq("day", RAMADAN.day);
    await (kilis.data
      ? admin.from("weather_cache").upsert(kilis.data)
      : admin.from("weather_cache").delete().eq("city", WEATHER.city));
    await admin.storage.from("plates").remove([`${a.id}/plate.jpg`, `${b.id}/plate.jpg`]);
    await admin.storage.from("exports").remove([`${a.id}/export.json`, `${b.id}/export.json`]);
  }
});

// Story 12, groups (0010_community) ------------------------------------------------------------
// Three users: O owns a private group, M joins it through its invite token, X starts outside it
// and joins a public group. The public groups are the migration's rows, shared with every other
// user of the stack, so member counts are compared with what the service role reads at the time.

/** Board 67, in its order. */
const BOARD_67 = [
  { name: "Yeni başlayanlar", description: "ilk haftalar, ilk sorular" },
  { name: "Hafif Türk mutfağı", description: "ev yemekleri, hafif tarifler" },
  { name: "Ramazan'da dengeli beslenme", description: "iftar ve sahur fikirleri" },
  { name: "Haftada yarım kilo", description: "yavaş plan yapanlar" },
];

type Attempt = () => PromiseLike<{ error: { code: string } | null }>;

Deno.test("groups: members, posts, comments, likes, blocks, reports, public_profiles", async (t) => {
  const o = await signedInUser();
  const m = await signedInUser();
  const x = await signedInUser();
  const anon = createClient(env.url, env.anonKey, options);
  const rowOf = (name: string, id: string) => TABLES.find((table) => table.name === name)!.row(id);
  const created: string[] = []; // private groups outlive their owner (owner_id set null)
  const idsOf = (rows?: Row[] | null) => (rows ?? []).map((r) => r.id);
  /** The ids of `table` rows with `column` = `value` that `db` reads. */
  const pick = async (db: SupabaseClient, table: string, column: string, value: string) =>
    idsOf((await db.from(table).select("id").eq(column, value).order("created_at")).data);
  const insertId = async (db: SupabaseClient, table: string, row: Row): Promise<string> => {
    const { data, error } = await db.from(table).insert(row).select("id").single();
    if (error) throw error;
    return data.id;
  };
  const refuse = async (cases: [string, Attempt][], code = DENIED) => {
    for (const [rule, attempt] of cases) assertEquals((await attempt()).error?.code, code, rule);
  };
  const istanbul = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });
  const today = istanbul.format(new Date());
  const yesterday = istanbul.format(new Date(Date.now() - 86_400_000));
  try {
    await adminInsert("profiles", [
      { ...rowOf("profiles", o.id), display_name: "Elif" },
      { ...rowOf("profiles", m.id), display_name: "Murat" },
      { ...rowOf("profiles", x.id), display_name: "Selin" },
    ]);
    const publicGroup: Record<string, string> = {};
    let group = ""; // O's private group
    let token = "";
    const post = { o: "", m: "", x: "" }; // by author
    // o: O's on O's post, m: M's on O's post, om: O's on M's post
    const comment = { o: "", m: "", om: "" };
    let reportedPost = ""; // O's posts, reported by M and then deleted by O
    let otherReportedPost = "";
    let reportedComment = "";

    await t.step(
      "groups: the public groups of board 67, read when signed in, written by no session",
      async () => {
        const read = await o.db.from("groups")
          .select("id, name, description, owner_id, invite_token").eq("is_private", false)
          .order("created_at");
        assertEquals(read.error, null);
        assertEquals(read.data!.map(({ name, description }) => ({ name, description })), BOARD_67);
        assert(read.data!.every((g) => !g.owner_id && !g.invite_token), "no owner, no token");
        for (const g of read.data!) publicGroup[g.name] = g.id;
        assert(!(await anon.from("groups").select("id")).data?.length, "no row without a session");
        const first = read.data![0]!.id;
        await o.db.from("groups").update({ name: "Değişti" }).eq("id", first);
        await o.db.from("groups").delete().eq("id", first);
        const kept = await admin.from("groups").select("name").eq("id", first).single();
        assertEquals(kept.data?.name, BOARD_67[0]!.name, "after O's update and delete");
        await refuse([
          [
            "O adds a public group",
            () => o.db.from("groups").insert({ name: "Benim", is_private: false, owner_id: null }),
          ],
          ["O adds a group without owner", () => o.db.from("groups").insert({ name: "Sahipsiz" })],
        ]);
      },
    );

    await t.step(
      "groups: a private group is created by its owner, who becomes its first member",
      async () => {
        const made = await o.db.from("groups").insert({ name: "Ofis arkadaşları", owner_id: o.id })
          .select("id, is_private, invite_token").single();
        assertEquals(made.error, null);
        group = made.data!.id;
        token = made.data!.invite_token;
        created.push(group);
        assertEquals(made.data!.is_private, true);
        assert(/^[0-9a-f]{32}$/.test(token), "the invite token: 32 random hex characters");
        const members = await admin.from("group_members").select("user_id").eq("group_id", group);
        assertEquals(members.data, [{ user_id: o.id }]);
        await refuse([
          [
            "for someone else",
            () => o.db.from("groups").insert({ name: "Başkasının", owner_id: m.id }),
          ],
          ["with a chosen token", () =>
            o.db.from("groups").insert({
              name: "Kolay davet",
              owner_id: o.id,
              invite_token: "0".repeat(32),
            })],
          [
            "public",
            () => o.db.from("groups").insert({ name: "Açık", owner_id: o.id, is_private: false }),
          ],
        ]);
      },
    );

    await t.step(
      "groups: a non-member and no session read nothing of a private group",
      async () => {
        post.o = await insertId(o.db, "posts", {
          group_id: group,
          user_id: o.id,
          body: "Bu sabah menemeni az yağla yaptım.",
        });
        comment.o = await insertId(o.db, "comments", {
          post_id: post.o,
          user_id: o.id,
          body: "Tarifi yorumlarda.",
        });
        const like = await o.db.from("post_likes").insert({ post_id: post.o, user_id: o.id });
        assertEquals(like.error, null);
        for (const [who, db] of [["X", x.db], ["no session", anon]] as const) {
          assertEquals(await pick(db, "groups", "id", group), [], `${who}: the group`);
          assertEquals(await pick(db, "group_members", "group_id", group), [], `${who}: members`);
          assertEquals(await pick(db, "posts", "group_id", group), [], `${who}: posts`);
          assertEquals(await pick(db, "comments", "post_id", post.o), [], `${who}: comments`);
          assertEquals(await pick(db, "post_likes", "post_id", post.o), [], `${who}: likes`);
        }
        await refuse([[
          "X joins without the token",
          () => x.db.from("group_members").insert({ group_id: group, user_id: x.id }),
        ]]);
      },
    );

    await t.step(
      "join_group: the right token joins once, a wrong one does nothing and reveals nothing",
      async () => {
        for (const wrong of ["0".repeat(32), token.toUpperCase(), "", "x' or true --"]) {
          const { data, error } = await x.db.rpc("join_group", { p_token: wrong });
          assertEquals([data, error], [null, null], `token "${wrong}"`);
        }
        assertEquals(await pick(x.db, "groups", "id", group), [], "X after the wrong tokens");
        assertEquals(await pick(x.db, "group_members", "group_id", group), [], "X's membership");
        assertEquals((await m.db.rpc("join_group", { p_token: token })).data, group, "M joins");
        assertEquals((await m.db.rpc("join_group", { p_token: token })).data, group, "again");
        const rows = await admin.from("group_members").select("user_id").eq("group_id", group)
          .order("created_at");
        assertEquals(rows.data, [{ user_id: o.id }, { user_id: m.id }], "one membership for M");
        const seen = await m.db.from("groups").select("invite_token").eq("id", group).single();
        assertEquals(seen.data?.invite_token, token, "a member reads the token to share it");
        assertEquals(await pick(m.db, "posts", "group_id", group), [post.o], "M reads posts");
        assertEquals(await pick(m.db, "comments", "post_id", post.o), [comment.o], "comments");
        assertEquals((await pick(m.db, "post_likes", "post_id", post.o)).length, 1, "likes");
        assertEquals(
          (await anon.rpc("join_group", { p_token: token })).error?.message,
          "permission denied for function join_group",
        );
      },
    );

    await t.step(
      "posts, comments, post_likes: members write their own, nobody as someone else or outside",
      async () => {
        post.m = await insertId(m.db, "posts", {
          group_id: group,
          user_id: m.id,
          body: "Üçüncü haftam bitti, 1,6 kg verdim.",
        });
        comment.m = await insertId(m.db, "comments", {
          post_id: post.o,
          user_id: m.id,
          body: "Az yağla nasıl yaptın?",
        });
        const like = { post_id: post.o, user_id: m.id };
        assertEquals((await m.db.from("post_likes").insert(like)).error, null, "M likes");
        const back = await m.db.from("post_likes").delete().match(like).select();
        assertEquals(back.data?.length, 1, "M takes the like back");
        assertEquals((await m.db.from("post_likes").insert(like)).error, null, "and likes again");
        const newcomers = publicGroup["Yeni başlayanlar"]!;
        await refuse([
          [
            "M posts as O",
            () => m.db.from("posts").insert({ group_id: group, user_id: o.id, body: "Sahte" }),
          ],
          [
            "X posts in the private group",
            () => x.db.from("posts").insert({ group_id: group, user_id: x.id, body: "Merhaba" }),
          ],
          [
            "X posts in a public group before joining it",
            () =>
              x.db.from("posts").insert({ group_id: newcomers, user_id: x.id, body: "Merhaba" }),
          ],
          [
            "M comments as O",
            () => m.db.from("comments").insert({ post_id: post.o, user_id: o.id, body: "Sahte" }),
          ],
          [
            "X comments in the private group",
            () => x.db.from("comments").insert({ post_id: post.o, user_id: x.id, body: "Merhaba" }),
          ],
          [
            "M likes as O",
            () => m.db.from("post_likes").insert({ post_id: post.m, user_id: o.id }),
          ],
          [
            "X likes in the private group",
            () => x.db.from("post_likes").insert({ post_id: post.o, user_id: x.id }),
          ],
          [
            "X adds M to a public group",
            () => x.db.from("group_members").insert({ group_id: newcomers, user_id: m.id }),
          ],
          ["M dates a post", () =>
            m.db.from("posts").insert({
              group_id: group,
              user_id: m.id,
              body: "Hep en üstte",
              created_at: "2030-01-01T00:00:00Z",
            })],
        ]);
        // Scenario 1: "Katıl", then read and write in the feed.
        const join = await x.db.from("group_members").insert({
          group_id: newcomers,
          user_id: x.id,
        });
        assertEquals(join.error, null, "X joins a public group");
        post.x = await insertId(x.db, "posts", {
          group_id: newcomers,
          user_id: x.id,
          body: "İlk haftam, merhaba.",
        });

        await m.db.from("posts").update({ body: "Değişti" }).eq("id", post.m);
        await m.db.from("comments").update({ body: "Değişti" }).eq("id", comment.m);
        await m.db.from("posts").delete().eq("id", post.o);
        await m.db.from("comments").delete().eq("id", comment.o);
        await m.db.from("post_likes").delete().eq("user_id", o.id);
        const bodies = async (table: string, ids: string[]) =>
          (await admin.from(table).select("body").in("id", ids).order("created_at")).data
            ?.map((r) => r.body);
        assertEquals(
          await bodies("posts", [post.o, post.m]),
          ["Bu sabah menemeni az yağla yaptım.", "Üçüncü haftam bitti, 1,6 kg verdim."],
          "posts after M's edits and deletes",
        );
        assertEquals(
          await bodies("comments", [comment.o, comment.m]),
          ["Tarifi yorumlarda.", "Az yağla nasıl yaptın?"],
          "comments after M's edits and deletes",
        );
        assertEquals(
          (await pick(admin, "post_likes", "user_id", o.id)).length,
          1,
          "O's like after M's delete",
        );

        const extra = await insertId(m.db, "posts", {
          group_id: group,
          user_id: m.id,
          body: "Sil",
        });
        const note = await insertId(m.db, "comments", {
          post_id: extra,
          user_id: m.id,
          body: "Sil",
        });
        await m.db.from("comments").delete().eq("id", note);
        assertEquals(await pick(admin, "comments", "id", note), [], "M deletes own comment");
        await m.db.from("posts").delete().eq("id", extra);
        assertEquals(await pick(admin, "posts", "id", extra), [], "M deletes own post");
      },
    );

    const text = (length: number) => "a".repeat(length);
    const privateGroup = (change: Row) =>
      admin.from("groups").insert({ name: "Grup", owner_id: o.id, ...change });
    const REJECTS: [string, string, Attempt][] = [
      [
        "posts.body 1 to 500 characters: none",
        CHECK,
        () => admin.from("posts").insert({ group_id: group, user_id: o.id, body: "" }),
      ],
      [
        "posts.body 1 to 500 characters: 501",
        CHECK,
        () => admin.from("posts").insert({ group_id: group, user_id: o.id, body: text(501) }),
      ],
      [
        "comments.body 1 to 300 characters: none",
        CHECK,
        () => admin.from("comments").insert({ post_id: post.o, user_id: o.id, body: "" }),
      ],
      [
        "comments.body 1 to 300 characters: 301",
        CHECK,
        () => admin.from("comments").insert({ post_id: post.o, user_id: o.id, body: text(301) }),
      ],
      ["groups.name 1 to 40 characters: none", CHECK, () => privateGroup({ name: "" })],
      ["groups.name 1 to 40 characters: 41", CHECK, () => privateGroup({ name: text(41) })],
      [
        "groups.description 1 to 100 characters: empty",
        CHECK,
        () => privateGroup({ description: "" }),
      ],
      [
        "groups.description 1 to 100 characters: 101",
        CHECK,
        () => privateGroup({ description: text(101) }),
      ],
      [
        "groups: a public group has no owner",
        CHECK,
        () => privateGroup({ is_private: false, invite_token: null }),
      ],
      [
        "groups: a public group has no invite token",
        CHECK,
        () => admin.from("groups").insert({ name: "Açık", is_private: false }),
      ],
      [
        "groups: a private group has an invite token",
        CHECK,
        () => privateGroup({ invite_token: null }),
      ],
      [
        "groups.invite_token 32 hexadecimal characters",
        CHECK,
        () => privateGroup({ invite_token: "ABC" }),
      ],
      ["groups.invite_token unique", UNIQUE, () => privateGroup({ invite_token: token })],
      [
        "group_members: one row per group and user",
        UNIQUE,
        () => admin.from("group_members").insert({ group_id: group, user_id: m.id }),
      ],
      [
        "post_likes: one row per post and user",
        UNIQUE,
        () => admin.from("post_likes").insert({ post_id: post.o, user_id: m.id }),
      ],
      [
        "blocks: nobody blocks themselves",
        CHECK,
        () => admin.from("blocks").insert({ blocker_id: o.id, blocked_id: o.id }),
      ],
      [
        "reports.reason one of board 96's five",
        CHECK,
        () =>
          admin.from("reports").insert({ reporter_id: x.id, post_id: post.m, reason: "sıkıcı" }),
      ],
      ["reports: a post or a comment, not both", CHECK, () =>
        admin.from("reports").insert({
          reporter_id: x.id,
          post_id: post.m,
          comment_id: comment.m,
          reason: "spam",
        })],
      [
        "reports: a post or a comment, not neither",
        CHECK,
        () => admin.from("reports").insert({ reporter_id: x.id, reason: "spam" }),
      ],
    ];
    for (const [rule, code, attempt] of REJECTS) {
      await t.step(`rejects: ${rule}`, async () => {
        assertEquals((await attempt()).error?.code, code);
      });
    }

    const readable = async (db: SupabaseClient) => ({
      posts: await pick(db, "posts", "group_id", group),
      onO: await pick(db, "comments", "post_id", post.o),
      onM: await pick(db, "comments", "post_id", post.m),
    });

    await t.step(
      "blocks: hide the blocked person's posts and comments, and the blocker's from them",
      async () => {
        const block = (db: SupabaseClient, blocker_id: string, blocked_id: string) =>
          db.from("blocks").insert({ blocker_id, blocked_id });
        await refuse([
          ["O blocks X, who shares no group with O", () => block(o.db, o.id, x.id)],
          ["O blocks as M", () => block(o.db, m.id, o.id)],
        ]);
        assertEquals((await x.db.rpc("join_group", { p_token: token })).data, group, "X joins");
        const xLike = await x.db.from("post_likes").insert({ post_id: post.o, user_id: x.id });
        assertEquals(xLike.error, null);
        comment.om = await insertId(o.db, "comments", {
          post_id: post.m,
          user_id: o.id,
          body: "Tebrikler!",
        });
        const all = { posts: [post.o, post.m], onO: [comment.o, comment.m], onM: [comment.om] };
        assertEquals(await readable(o.db), all, "O before the block");

        assertEquals((await block(o.db, o.id, m.id)).error, null, "O blocks M");
        assertEquals(
          (await block(admin, o.id, m.id)).error?.code,
          UNIQUE,
          "blocks: one row per pair",
        );
        assertEquals(
          await readable(o.db),
          { posts: [post.o], onO: [comment.o], onM: [] },
          "O no longer sees M's post and comment",
        );
        assertEquals(
          await readable(m.db),
          { posts: [post.m], onO: [], onM: [] },
          "M no longer sees O's post and comment (board 97)",
        );
        assertEquals(await readable(x.db), all, "X sees both");
        assertEquals((await m.db.from("blocks").select()).data, [], "M does not see the block");
        // D93: blocked_between is no longer exposed via the API (moved to private schema).
        // A blocked person must not be able to learn of the block by calling it.
        const mSeesBlock = await m.db.rpc("blocked_between", { p_user: o.id });
        assert(mSeesBlock.error, "M blocked_between: expected an error (not exposed)");
        assert(mSeesBlock.data !== true, "M blocked_between: must not reveal the block");
        const oSeesBlock = await o.db.rpc("blocked_between", { p_user: m.id });
        assert(oSeesBlock.error, "O blocked_between: expected an error (not exposed)");
        assert(oSeesBlock.data !== true, "O blocked_between: must not reveal the block");
        await m.db.from("blocks").delete().eq("blocker_id", o.id);
        assertEquals(
          (await pick(admin, "blocks", "blocker_id", o.id)).length,
          1,
          "after M's delete",
        );
        await refuse([
          [
            "M comments on O's post",
            () => m.db.from("comments").insert({ post_id: post.o, user_id: m.id, body: "Merhaba" }),
          ],
          [
            "M likes O's post",
            () => m.db.from("post_likes").insert({ post_id: post.o, user_id: m.id }),
          ],
        ]);

        await o.db.from("blocks").delete().eq("blocked_id", m.id);
        assertEquals(await pick(admin, "blocks", "blocker_id", o.id), [], "O removes the block");
        assertEquals(await readable(o.db), all, "O after the block is removed");
        assertEquals(await readable(m.db), all, "M after the block is removed");
      },
    );

    await t.step(
      "reports: a session reports what it reads and never reads a report back",
      async () => {
        const report = (db: SupabaseClient, row: Row) =>
          db.from("reports").insert({ reporter_id: x.id, ...row });
        assertEquals((await report(x.db, { post_id: post.m, reason: "spam" })).error, null);
        assertEquals(
          (await report(x.db, { comment_id: comment.m, reason: "harassment" })).error,
          null,
        );
        assertEquals(
          (await report(x.db, { post_id: post.m, reason: "other" })).error?.code,
          UNIQUE,
          "reports: once per user and post or comment",
        );
        assert(!(await x.db.from("reports").select()).data?.length, "X reads its reports");
        await x.db.from("reports").update({ reason: "other" }).eq("reporter_id", x.id);
        await x.db.from("reports").delete().eq("reporter_id", x.id);
        await refuse([
          [
            "O reports as X",
            () =>
              o.db.from("reports").insert({ reporter_id: x.id, post_id: post.o, reason: "spam" }),
          ],
          [
            "M reports a post of a group M is not in",
            () =>
              m.db.from("reports").insert({ reporter_id: m.id, post_id: post.x, reason: "spam" }),
          ],
        ]);
        const stored = await admin.from("reports").select("post_id, comment_id, reason")
          .eq("reporter_id", x.id).order("created_at");
        assertEquals(stored.data, [
          { post_id: post.m, comment_id: null, reason: "spam" },
          { post_id: null, comment_id: comment.m, reason: "harassment" },
        ], "the moderators read both, unchanged");
      },
    );

    await t.step(
      "reports: the database copies the kind, author and text of what was reported",
      async () => {
        reportedPost = await insertId(o.db, "posts", {
          group_id: group,
          user_id: o.id,
          body: "Bu gönderi silinecek.",
        });
        otherReportedPost = await insertId(o.db, "posts", {
          group_id: group,
          user_id: o.id,
          body: "İkinci gönderi de silinecek.",
        });
        reportedComment = await insertId(o.db, "comments", {
          post_id: reportedPost,
          user_id: o.id,
          body: "Bu yorum da silinecek.",
        });
        const report = (row: Row) => m.db.from("reports").insert({ reporter_id: m.id, ...row });
        assertEquals((await report({ post_id: reportedPost, reason: "spam" })).error, null);
        assertEquals(
          (await report({ comment_id: reportedComment, reason: "harassment" })).error,
          null,
        );
        assertEquals((await report({ post_id: otherReportedPost, reason: "other" })).error, null);
        const stored = await admin.from("reports")
          .select("reporter_id, post_id, comment_id, kind, author_id, body")
          .eq("reporter_id", m.id).order("created_at");
        assertEquals(stored.data, [
          {
            reporter_id: m.id,
            post_id: reportedPost,
            comment_id: null,
            kind: "post",
            author_id: o.id,
            body: "Bu gönderi silinecek.",
          },
          {
            reporter_id: m.id,
            post_id: null,
            comment_id: reportedComment,
            kind: "comment",
            author_id: o.id,
            body: "Bu yorum da silinecek.",
          },
          {
            reporter_id: m.id,
            post_id: otherReportedPost,
            comment_id: null,
            kind: "post",
            author_id: o.id,
            body: "İkinci gönderi de silinecek.",
          },
        ]);
      },
    );

    await t.step(
      "reports: deleting the reported content keeps the report and its copy",
      async () => {
        await o.db.from("posts").delete().eq("id", reportedPost);
        await o.db.from("posts").delete().eq("id", otherReportedPost);
        assertEquals(await pick(admin, "posts", "id", reportedPost), [], "the reported post");
        assertEquals(await pick(admin, "comments", "id", reportedComment), [], "its comment");
        const stored = await admin.from("reports")
          .select("post_id, comment_id, kind, author_id, body")
          .eq("reporter_id", m.id).order("created_at");
        assertEquals(stored.data, [
          {
            post_id: null,
            comment_id: null,
            kind: "post",
            author_id: o.id,
            body: "Bu gönderi silinecek.",
          },
          {
            post_id: null,
            comment_id: null,
            kind: "comment",
            author_id: o.id,
            body: "Bu yorum da silinecek.",
          },
          {
            post_id: null,
            comment_id: null,
            kind: "post",
            author_id: o.id,
            body: "İkinci gönderi de silinecek.",
          },
        ], "both reports survive their targets, without a unique collision");
      },
    );

    await t.step("reports: a session cannot write the database's own columns", async () => {
      await refuse([
        [
          "kind",
          () =>
            m.db.from("reports").insert({
              reporter_id: m.id,
              post_id: post.o,
              kind: "post",
              reason: "spam",
            }),
        ],
        [
          "author_id",
          () =>
            m.db.from("reports").insert({
              reporter_id: m.id,
              post_id: post.o,
              author_id: o.id,
              reason: "spam",
            }),
        ],
        [
          "body",
          () =>
            m.db.from("reports").insert({
              reporter_id: m.id,
              post_id: post.o,
              body: "Sahte",
              reason: "spam",
            }),
        ],
      ]);
    });

    await t.step(
      "group_members: a member leaves by deleting their own row, never another's",
      async () => {
        const all = { posts: [post.o, post.m], onO: [comment.o, comment.m], onM: [comment.om] };
        await m.db.from("group_members").delete().eq("user_id", o.id);
        assertEquals(
          (await pick(admin, "group_members", "group_id", group)).length,
          3,
          "M's delete",
        );
        await m.db.from("group_members").delete().eq("group_id", group).eq("user_id", m.id);
        assertEquals(
          (await admin.from("group_members").select("user_id").eq("group_id", group)
            .eq("user_id", m.id)).data,
          [],
          "M left",
        );
        assertEquals(await pick(m.db, "groups", "id", group), [], "M no longer reads the group");
        assertEquals(await readable(m.db), { posts: [], onO: [], onM: [] }, "nor its posts");
        // What M wrote is out of view while M is away, not deleted.
        assertEquals(
          await readable(x.db),
          { posts: [post.o], onO: [comment.o], onM: [] },
          "X without M's post and comment",
        );
        assertEquals((await pick(x.db, "post_likes", "post_id", post.o)).length, 2, "nor M's like");
        assertEquals((await m.db.rpc("join_group", { p_token: token })).data, group, "M rejoins");
        assertEquals(await readable(x.db), all, "M's post and comment are back");
      },
    );

    await t.step(
      "groups: only the owner renames and deletes, nobody changes the token or the owner",
      async () => {
        const stored = async () =>
          (await admin.from("groups").select("name, description, is_private, owner_id")
            .eq("id", group).single()).data;
        const before = await stored();
        await m.db.from("groups").update({ name: "Değişti" }).eq("id", group);
        await m.db.from("groups").delete().eq("id", group);
        assertEquals(await stored(), before, "after a member's update and delete");
        const rename = { name: "Ofis", description: "Öğle yürüyüşü" };
        assertEquals((await o.db.from("groups").update(rename).eq("id", group)).error, null);
        assertEquals(await stored(), { ...before!, ...rename }, "the owner renames");
        await refuse([
          [
            "the owner sets the token",
            () => o.db.from("groups").update({ invite_token: "1".repeat(32) }).eq("id", group),
          ],
          [
            "the owner gives the group away",
            () => o.db.from("groups").update({ owner_id: m.id }).eq("id", group),
          ],
          [
            "the owner makes it public",
            () => o.db.from("groups").update({ is_private: false }).eq("id", group),
          ],
        ]);
      },
    );

    await t.step("groups: at most ten private groups per owner", async () => {
      const more: string[] = [];
      for (let n = 2; n <= 10; n++) {
        more.push(await insertId(o.db, "groups", { name: `Grup ${n}`, owner_id: o.id }));
        created.push(more.at(-1)!);
      }
      await refuse([[
        "the eleventh",
        () => o.db.from("groups").insert({ name: "Grup 11", owner_id: o.id }),
      ]], CHECK);
      await o.db.from("groups").delete().in("id", more);
      assertEquals(
        idsOf((await admin.from("groups").select("id").in("id", more)).data),
        [],
        "the owner deletes",
      );
      assertEquals(
        (await admin.from("group_members").select("id").in("group_id", more)).data,
        [],
        "with their members",
      );
    });

    await t.step(
      "group_list: member counts and membership of the groups one sees (board 67)",
      async () => {
        const list = async (db: SupabaseClient) =>
          (await db.from("group_list").select(
            "id, name, is_private, invite_token, member_count, is_member",
          )
            .order("created_at")).data ?? [];
        const count = async (id: string) =>
          (await admin.from("group_members").select("id", { count: "exact", head: true })
            .eq("group_id", id)).count;
        const rows = await list(o.db);
        assertEquals(rows.map((r) => r.name), [...BOARD_67.map((g) => g.name), "Ofis"]);
        for (const row of rows) {
          assertEquals(row.member_count, await count(row.id), `${row.name}: members`);
          assertEquals(row.is_member, row.id === group, `${row.name}: O a member`);
          assertEquals(row.invite_token, row.id === group ? token : null, `${row.name}: token`);
        }
        const forX = await list(x.db);
        assertEquals(
          forX.filter((r) => r.is_member).map((r) => r.name),
          ["Yeni başlayanlar", "Ofis"],
          "X's groups",
        );
        // M's own private group: X does not see it, nor its count, nor who is in it.
        const own = await insertId(m.db, "groups", { name: "Murat'ın grubu", owner_id: m.id });
        created.push(own);
        assert(!(await list(x.db)).some((r) => r.id === own), "X does not list M's group");
        assertEquals((await list(m.db)).find((r) => r.id === own)?.member_count, 1, "M does");
        assertEquals(
          (await x.db.rpc("member_count", { p_group: own })).data,
          0,
          "count asked by X",
        );
        assertEquals(
          (await x.db.rpc("in_group", { p_group: own, p_user: m.id })).data,
          false,
          "membership asked by X",
        );
        await m.db.from("groups").delete().eq("id", own);
        assert(!(await anon.from("group_list").select("id")).data?.length, "no session");
      },
    );

    await t.step(
      "group_feed, post_comments: names, counts and the caller's like, by the same rules",
      async () => {
        const feed = async (db: SupabaseClient) =>
          (await db.from("group_feed")
            .select("id, user_id, author_name, body, like_count, liked, comment_count")
            .eq("group_id", group).order("created_at", { ascending: false })).data;
        const ofM = {
          id: post.m,
          user_id: m.id,
          author_name: "Murat",
          body: "Üçüncü haftam bitti, 1,6 kg verdim.",
          like_count: 0,
          liked: false,
          comment_count: 1,
        };
        const ofO = {
          id: post.o,
          user_id: o.id,
          author_name: "Elif",
          body: "Bu sabah menemeni az yağla yaptım.",
          like_count: 3,
          liked: true,
          comment_count: 2,
        };
        assertEquals(await feed(o.db), [ofM, ofO], "O");
        assertEquals(await feed(m.db), [ofM, ofO], "M, who liked O's post too");
        const xFeed = await feed(x.db);
        assertEquals(xFeed?.[1]?.liked, true, "X liked it");
        assertEquals((await feed(admin))?.length, 2, "the service role");
        assert(!(await anon.from("group_feed").select("id")).data?.length, "no session");
        const comments = await o.db.from("post_comments").select("user_id, author_name, body")
          .eq("post_id", post.o).order("created_at");
        assertEquals(comments.data, [
          { user_id: o.id, author_name: "Elif", body: "Tarifi yorumlarda." },
          { user_id: m.id, author_name: "Murat", body: "Az yağla nasıl yaptın?" },
        ]);

        const blocked = await o.db.from("blocks").insert({ blocker_id: o.id, blocked_id: m.id });
        assertEquals(blocked.error, null);
        // Likes are counts, not content: a block hides posts and comments only.
        assertEquals(await feed(o.db), [{ ...ofO, comment_count: 1 }], "O after blocking M");
        assertEquals(
          (await o.db.from("post_comments").select("user_id").eq("post_id", post.o)).data,
          [{ user_id: o.id }],
          "O's comments after blocking M",
        );
        await o.db.from("blocks").delete().eq("blocked_id", m.id);
      },
    );

    await t.step(
      "blocked_users: the caller's blocks with names, also after every shared group is gone",
      async () => {
        const blocked = await o.db.from("blocks").insert({ blocker_id: o.id, blocked_id: x.id });
        assertEquals(blocked.error, null, "O blocks X");
        await x.db.from("group_members").delete().eq("group_id", group).eq("user_id", x.id);
        assertEquals(
          (await o.db.from("blocked_users").select("user_id, display_name")).data,
          [{ user_id: x.id, display_name: "Selin" }],
          "O's list",
        );
        assertEquals((await m.db.from("blocked_users").select()).data, [], "M's list");
        assertEquals((await x.db.from("blocked_users").select()).data, [], "X's list");
        assertEquals(
          (await x.db.from("group_feed").select("id").eq("group_id", group)).data,
          [],
          "X's feed of the group X left",
        );
        assertEquals(
          (await o.db.rpc("group_profile", { p_user: x.id })).data,
          [{ display_name: "Selin", streak: null, lost_kg: null }],
          "the name only, without a shared group",
        );
        assertEquals((await m.db.rpc("group_profile", { p_user: x.id })).data, [], "M: nothing");
        assert(!(await anon.from("blocked_users").select()).data?.length, "no session");
      },
    );

    await t.step(
      "public_profiles: members of a shared group only; weight lost when not hidden",
      async () => {
        await adminInsert("plans", rowOf("plans", m.id));
        await adminInsert("weigh_ins", [
          rowOf("weigh_ins", m.id),
          { ...rowOf("weigh_ins", m.id), local_date: "2026-12-28", weight_kg: 90.4 },
        ]);
        await adminInsert("meals", [
          { ...meal(m.id), local_date: yesterday },
          { ...meal(m.id), local_date: today },
        ]);
        const streak = (await admin.rpc("streak", { p_user_id: m.id })).data;
        assertEquals(streak, 2, "M's streak, as the service role counts it");
        const profiles = async (db: SupabaseClient) =>
          (await db.from("public_profiles").select("user_id, display_name, streak, lost_kg")
            .order("display_name")).data;
        const elif = { user_id: o.id, display_name: "Elif", streak: 0, lost_kg: null };
        const murat = { user_id: m.id, display_name: "Murat", streak: 2, lost_kg: null };
        assertEquals(await profiles(o.db), [elif, murat], "O: without the weight (default)");
        const hide = await m.db.from("profiles").update({ hide_weight_in_groups: false })
          .eq("id", m.id);
        assertEquals(hide.error, null);
        assertEquals(await profiles(o.db), [elif, { ...murat, lost_kg: 1.6 }], "M shows it");
        const forX = (await profiles(x.db)) ?? [];
        assert(forX.some((p) => p.user_id === x.id), "X's own");
        assert(
          !forX.some((p) => p.user_id === o.id || p.user_id === m.id),
          "X shares no group with O or M any more",
        );
        assertEquals(
          (await o.db.from("profiles").select("id").eq("id", m.id)).data,
          [],
          "profiles",
        );
        assertEquals(
          (await anon.from("public_profiles").select()).error?.code,
          DENIED,
          "no session",
        );
      },
    );

    await t.step(
      "export_user: the user's groups, memberships, posts, comments, likes, reports and blocks",
      async () => {
        const exported = async (id: string) =>
          (await admin.rpc("export_user", { p_user_id: id })).data as Record<string, Row[]>;
        const forO = await exported(o.id);
        assertEquals(idsOf(forO.groups), [group], "groups by owner");
        assertEquals(forO.group_members?.map((r) => r.group_id), [group], "memberships");
        assertEquals(idsOf(forO.posts), [post.o], "posts");
        assertEquals(idsOf(forO.comments).sort(), [comment.o, comment.om].sort(), "comments");
        assertEquals(forO.post_likes?.map((r) => r.post_id), [post.o], "likes");
        assertEquals(forO.blocks?.map((r) => r.blocked_id), [x.id], "blocks by blocker");
        assertEquals(forO.reports, [], "no report of O's");
        const forX = await exported(x.id);
        assertEquals(forX.reports?.map((r) => r.reason).sort(), ["harassment", "spam"], "X's");
        assertEquals(forX.blocks, [], "X blocked nobody (O's block of X is O's)");
        const forM = await exported(m.id);
        assertEquals(
          forM.reports?.map((r) => r.reason).sort(),
          ["harassment", "other", "spam"],
          "M's",
        );
        const keys = [
          "comment_id",
          "created_at",
          "id",
          "kind",
          "post_id",
          "reason",
          "reporter_id",
        ].sort();
        for (const [who, reports] of [["M", forM.reports], ["X", forX.reports]] as const) {
          for (const report of reports ?? []) {
            assertEquals(
              Object.keys(report).sort(),
              keys,
              `${who}: no author id or copy of another person's text`,
            );
          }
        }
      },
    );

    await t.step(
      "functions and views of the groups: nothing without a session",
      async () => {
        for (
          const table of [
            "groups",
            "group_members",
            "posts",
            "comments",
            "post_likes",
            "reports",
            "blocks",
          ]
        ) {
          assert(!(await anon.from(table).select()).data?.length, table);
        }
        for (
          const view of [
            "group_list",
            "group_feed",
            "post_comments",
            "blocked_users",
            "public_profiles",
          ]
        ) {
          assertEquals((await anon.from(view).select()).error?.code, DENIED, view);
        }
        const calls: [string, Row][] = [
          ["join_group", { p_token: token }],
          ["member_count", { p_group: group }],
          ["in_group", { p_group: group, p_user: o.id }],
          ["group_profile", { p_user: o.id }],
        ];
        for (const [name, args] of calls) {
          assertEquals(
            (await anon.rpc(name, args)).error?.message,
            `permission denied for function ${name}`,
          );
        }
        // blocked_between moved to private schema (D93): the API no longer exposes it.
        const blockedRpc = await anon.rpc("blocked_between", { p_user: o.id });
        assert(blockedRpc.error, "anon blocked_between: expected an error");
        assertEquals(blockedRpc.data, null, "anon blocked_between: no data");
      },
    );

    await t.step(
      "deleting a user deletes their community rows; a private group they owned stays, ownerless",
      async () => {
        const report = await o.db.from("reports")
          .insert({ reporter_id: o.id, post_id: post.m, reason: "other" });
        assertEquals(report.error, null);
        const { error } = await admin.auth.admin.deleteUser(o.id);
        if (error) throw error;
        const left = async (table: string, column: string, id: string) =>
          (await pick(admin, table, column, id)).length;
        const owned: [string, string][] = [
          ["group_members", "user_id"],
          ["posts", "user_id"],
          ["comments", "user_id"],
          ["post_likes", "user_id"],
          ["blocks", "blocker_id"],
          ["blocks", "blocked_id"],
          ["reports", "reporter_id"],
          ["reports", "author_id"],
        ];
        for (const [table, column] of owned) {
          assertEquals(await left(table, column, o.id), 0, `${table}.${column}`);
        }
        assertEquals(
          (await pick(admin, "reports", "author_id", m.id)).length,
          2,
          "the reports about M's content stay when O's account is deleted",
        );
        assertEquals(await pick(admin, "comments", "id", comment.m), [], "comments on O's post");
        const kept = await admin.from("groups").select("owner_id, is_private").eq("id", group)
          .single();
        assertEquals(kept.data, { owner_id: null, is_private: true }, "the group stays");
        assertEquals(await pick(m.db, "posts", "group_id", group), [post.m], "M still reads it");
        await m.db.from("groups").update({ name: "Benim" }).eq("id", group);
        await m.db.from("groups").delete().eq("id", group);
        assertEquals(await pick(admin, "groups", "id", group), [group], "nobody renames it");

        for (const user of [m, x]) {
          const { error } = await admin.auth.admin.deleteUser(user.id);
          if (error) throw error;
          const ownedByUser: [string, string][] = [
            ["group_members", "user_id"],
            ["posts", "user_id"],
            ["comments", "user_id"],
            ["post_likes", "user_id"],
            ["reports", "reporter_id"],
            ["reports", "author_id"],
          ];
          for (const [table, column] of ownedByUser) {
            assertEquals(await left(table, column, user.id), 0, `${table}.${column}`);
          }
        }
      },
    );
  } finally {
    for (const user of [o, m, x]) await admin.auth.admin.deleteUser(user.id);
    if (created.length) await admin.from("groups").delete().in("id", created);
  }
});
