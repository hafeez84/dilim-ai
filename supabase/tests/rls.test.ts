// Row-level security and table checks against the local stack (supabase start, supabase db reset).
//
//   deno test -A supabase/tests/rls.test.ts
//
// Reads SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or `supabase status` when
// they are not set. Two users sign in with an e-mail code; each gets a row in every table of
// TABLES; user A must not see, change or delete user B's rows, and may do to its own rows only
// what `user` lists. A new table is one more entry in TABLES (and its rules in REJECTS).

import { assertEquals } from "jsr:@std/assert@1.0.19";
import {
  createClient,
  type SupabaseClient,
} from "npm:@supabase/supabase-js@2.120.0";

type Row = Record<string, unknown>;
type Op = "select" | "insert" | "update" | "delete";

interface Table {
  name: string;
  owner: "id" | "user_id"; // the column that holds the user's id
  user: Op[]; // what a signed-in user may do with their own rows
  row: (userId: string) => Row; // a valid row for that user
  change: Row; // an update the user tries on rows
}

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
    name: "weigh_ins",
    owner: "user_id",
    user: ["select", "insert", "update", "delete"],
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
];

const CHECK = "23514"; // check_violation
const UNIQUE = "23505"; // unique_violation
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

async function adminInsert(table: string, row: Row) {
  const { error } = await admin.from(table).insert(row);
  if (error) throw error;
}

Deno.test("row-level security and checks of the core tables", async (t) => {
  const a = await signedInUser();
  const b = await signedInUser();
  try {
    for (const table of TABLES) {
      const may = (op: Op) => table.user.includes(op);

      await t.step(
        `${table.name}: a user reaches only their own rows`,
        async () => {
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
          const seen = read.data!.map((r) => r[table.owner]);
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
    const named = (name: string) =>
      TABLES.find((table) => table.name === name)!;
    const updateB = (name: string, change: Row) =>
      admin.from(name).update(change).eq(named(name).owner, b.id);
    const insertB = (name: string, change: Row = {}) =>
      admin.from(name).insert({ ...named(name).row(b.id), ...change });
    const updateOwnProfile = (change: Row) =>
      a.db.from("profiles").update(change).eq("id", a.id);
    const meals = { breakfast: "08:00", lunch: "13:00", snack: "16:30" };
    const reminders = { missed_meal: true, weigh_in: true, evening: true };

    const REJECTS: [
      rule: string,
      code: string,
      attempt: () => PromiseLike<{ error: { code: string } | null }>,
    ][] = [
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
        () =>
          insertB("weigh_ins", { local_date: "2026-12-18", weight_kg: 300.1 }),
      ],
      [
        "weigh_ins.source manual or health",
        CHECK,
        () =>
          insertB("weigh_ins", { local_date: "2026-12-18", source: "scale" }),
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
        "ai_calls.route one of the six routes",
        CHECK,
        () => insertB("ai_calls", { route: "vision" }),
      ],
    ];
    for (const [rule, code, attempt] of REJECTS) {
      await t.step(`rejects: ${rule}`, async () => {
        assertEquals((await attempt()).error?.code, code);
      });
    }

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
  }
});
