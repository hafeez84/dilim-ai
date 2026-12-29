// onboarding-complete (contracts/api.md) against the local stack: the handler is called directly
// with the session token of a freshly signed-in user (D24), and the rows are read back with the
// service role. The users created here are deleted at the end, and their rows with them.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import { config } from "../../functions/_shared/config.ts";
import {
  macros,
  minimumTargetKg10,
  paceOptions,
  type Profile,
} from "../../functions/_shared/rules.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handler } from "../../functions/onboarding-complete/handler.ts";
import { admin, createReference, removeUser, signIn } from "../fixtures/reference.ts";

/** A client acting as the signed-in user (row-level security and column grants apply). */
const signedInClient = (token: string) =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

/** The request of api.md. */
const REQUEST = {
  display_name: "Deniz",
  sex: "male",
  birth_date: "1996-03-14",
  height_cm: 178,
  workouts: "0-2",
  weight_kg: 92.0,
  goal: "lose",
  target_weight_kg: 80.0,
  health_conditions: [],
  obstacles: ["portions"],
  exclusions: ["seafood"],
  meal_times: { breakfast: "08:00", lunch: "13:00", snack: "16:30", dinner: "19:30" },
  pace: "slow", // 550 kcal (D134)
  consents: { terms: "2026-12-17", health_data: "2026-12-17", marketing: false },
  local_date: "2026-12-17",
  timezone: "Europe/Istanbul",
  language: "tr",
};

/** The reference plan of spec.md and api.md. */
const REFERENCE_PLAN = {
  target_kcal: 2050,
  protein_g: 140,
  carbs_g: 220,
  fat_g: 68,
  deficit_kcal: 550,
  target_date: "2027-06-03",
  days: 168,
};

const DEFAULT_MEAL_TIMES = { breakfast: "08:00", lunch: "13:00", snack: "16:30", dinner: "19:30" };

interface Reply {
  status: number;
  code?: string;
  body: Record<string, unknown>;
}

async function post(token: string | null, body: unknown): Promise<Reply> {
  const res = await handler(
    new Request("http://localhost/functions/v1/onboarding-complete", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return { status: res.status, code: json.error?.code, body: json };
}

async function rows(userId: string) {
  const read = async (table: string, owner = "user_id") => {
    const { data, error } = await admin.from(table).select().eq(owner, userId).order("created_at");
    if (error) throw error;
    return data;
  };
  return {
    profiles: await read("profiles", "id"),
    consents: await read("consents"),
    weigh_ins: await read("weigh_ins"),
    plans: await read("plans"),
  };
}

/** The plan rules.ts gives for a request, as the response carries it. */
function expectedPlan(body: typeof REQUEST | Record<string, unknown>) {
  const b = body as typeof REQUEST;
  const profile: Profile = {
    sex: b.sex as Profile["sex"],
    birthDate: b.birth_date,
    heightCm: b.height_cm,
    workouts: b.workouts as Profile["workouts"],
    goal: b.goal as Profile["goal"],
    healthConditions: b.health_conditions,
  };
  const weightKg10 = Math.round(b.weight_kg * 10);
  const targetKg10 = b.goal === "keep" ? null : Math.round(b.target_weight_kg * 10);
  const option = paceOptions(profile, weightKg10, targetKg10, b.local_date)
    .find((o) => o.pace === (b.goal === "keep" ? "keep" : b.pace));
  if (!option) throw new Error("rules.ts does not offer the pace of this request");
  const grams = macros(
    option.kcal,
    (option.deficitKcal === 0 ? weightKg10 : targetKg10!) / 10,
    b.health_conditions,
  );
  return {
    target_kcal: option.kcal,
    protein_g: grams.protein,
    carbs_g: grams.carbs,
    fat_g: grams.fat,
    deficit_kcal: option.deficitKcal,
    target_date: option.targetDate,
    days: option.days,
  };
}

Deno.test("onboarding-complete", async (t) => {
  const emails: string[] = [];
  const newUser = async () => {
    const email = `onboarding-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const created = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (created.error) throw created.error;
    return { id: created.data.user.id, token: await signIn(email) };
  };

  try {
    await t.step("no session: unauthorized", async () => {
      const reply = await post(null, REQUEST);
      assertEquals([reply.status, reply.code], [401, "unauthorized"]);
    });

    const deniz = await newUser();

    await t.step("each invalid request returns invalid and writes nothing", async () => {
      const cases: [string, unknown][] = [
        ["under 18", { ...REQUEST, birth_date: "2008-12-18" }],
        [
          "a target below the minimum",
          { ...REQUEST, target_weight_kg: (minimumTargetKg10(178) - 1) / 10 },
        ],
        ["no terms consent", { ...REQUEST, consents: { health_data: "2026-12-17" } }],
        ["no health-data consent", { ...REQUEST, consents: { terms: "2026-12-17" } }],
        ["terms refused", { ...REQUEST, consents: { ...REQUEST.consents, terms: false } }],
        // A health condition caps the deficit at 550: no fast pace.
        ["a pace not offered", { ...REQUEST, health_conditions: ["diabetes"], pace: "fast" }],
        ["a date ahead of the server's", { ...REQUEST, local_date: "2099-01-01" }],
        ["an unknown time zone", { ...REQUEST, timezone: "Mars/Olympus" }],
        ["not JSON", "{"],
        ["a field of the wrong type", { ...REQUEST, height_cm: "178" }],
        ["a missing field", { ...REQUEST, sex: undefined }],
        ["losing without a pace", { ...REQUEST, pace: undefined }],
      ];
      for (const [name, body] of cases) {
        const reply = await post(deniz.token, body);
        assertEquals([reply.status, reply.code], [400, "invalid"], name);
      }
      assertEquals(await rows(deniz.id), { profiles: [], consents: [], weigh_ins: [], plans: [] });
    });

    await t.step(
      "the reference request returns the reference plan and writes its rows",
      async () => {
        const reply = await post(deniz.token, REQUEST);
        assertEquals(reply.status, 200);
        assertEquals(reply.body, { plan: REFERENCE_PLAN, menu_status: "none", invited: false });

        const r = await rows(deniz.id);
        assertEquals(r.profiles.length, 1);
        assertObjectMatch(r.profiles[0], {
          display_name: "Deniz",
          sex: "male",
          birth_date: "1996-03-14",
          height_cm: 178,
          workouts: "0-2",
          goal: "lose",
          target_weight_kg: 80,
          health_conditions: [],
          obstacles: ["portions"],
          exclusions: ["seafood"],
          meal_times: REQUEST.meal_times,
          language: "tr",
          timezone: "Europe/Istanbul",
          free_advice_used: false,
        });
        const versions = config.consentTextVersions;
        assertEquals(
          r.consents.map((c) => [c.kind, c.granted, c.text_version]).sort(),
          [["health_data", true, versions.health_data], ["terms", true, versions.terms]],
        );
        assertEquals(r.weigh_ins.map((w) => [w.local_date, w.weight_kg, w.source]), [
          ["2026-12-17", 92, "manual"],
        ]);
        assertEquals(r.plans.length, 1);
        assertObjectMatch(r.plans[0], {
          start_date: "2026-12-17",
          start_weight_kg: 92,
          target_weight_kg: 80,
          energy_need_kcal: 2600,
          deficit_kcal: 550,
          target_kcal: 2050,
          protein_g: 140,
          carbs_g: 220,
          fat_g: 68,
          target_date: "2027-06-03",
          overridden: false,
          active: true,
        });
      },
    );

    await t.step("a second call returns the same plan and writes nothing (D23)", async () => {
      const before = await rows(deniz.id);
      const reply = await post(deniz.token, REQUEST);
      assertEquals([reply.status, reply.body], [200, {
        plan: REFERENCE_PLAN,
        menu_status: "none",
        invited: false,
      }]);
      assertEquals(await rows(deniz.id), before);
    });

    await t.step(
      "keep: the energy need, no date, and the defaults of what was not sent",
      async () => {
        const user = await newUser();
        const body = {
          sex: "female",
          birth_date: "1988-07-02",
          height_cm: 165,
          workouts: "3-5",
          weight_kg: 61.4,
          goal: "keep",
          health_conditions: [],
          consents: { terms: "2026-12-17", health_data: "2026-12-17" },
          local_date: "2026-12-17",
          timezone: "Europe/Berlin",
          language: "de",
        };
        const plan = expectedPlan(body);
        assertObjectMatch(plan, { deficit_kcal: 0, target_date: null, days: null });
        const reply = await post(user.token, body);
        assertEquals([reply.status, reply.body], [200, {
          plan,
          menu_status: "none",
          invited: false,
        }]);

        const r = await rows(user.id);
        assertObjectMatch(r.profiles[0], {
          display_name: null,
          goal: "keep",
          target_weight_kg: null,
          obstacles: [],
          exclusions: [],
          meal_times: DEFAULT_MEAL_TIMES,
          language: "de",
          timezone: "Europe/Berlin",
        });
        assertObjectMatch(r.plans[0], {
          start_weight_kg: 61.4,
          target_weight_kg: null,
          deficit_kcal: 0,
          target_kcal: plan.target_kcal,
          target_date: null,
        });
      },
    );

    await t.step("gain: a surplus, and consents as the server's text versions", async () => {
      const user = await newUser();
      const body = {
        sex: "male",
        birth_date: "2000-01-31",
        height_cm: 183,
        workouts: "6+",
        weight_kg: 64.0,
        goal: "gain",
        target_weight_kg: 70.0,
        pace: "slow",
        health_conditions: [],
        consents: { terms: "1999-01-01", health_data: "1999-01-01", marketing: "1999-01-01" },
        local_date: "2026-12-17",
        timezone: "Europe/Istanbul",
        language: "en",
      };
      const plan = expectedPlan(body);
      assertEquals(plan.deficit_kcal, -275);
      const reply = await post(user.token, body);
      assertEquals([reply.status, reply.body], [200, {
        plan,
        menu_status: "none",
        invited: false,
      }]);

      const r = await rows(user.id);
      assertObjectMatch(r.plans[0], { target_weight_kg: 70, deficit_kcal: -275 });
      const versions = config.consentTextVersions;
      assertEquals(r.consents.map((c) => [c.kind, c.granted, c.text_version]).sort(), [
        ["health_data", true, versions.health_data],
        ["marketing", true, versions.marketing],
        ["terms", true, versions.terms],
      ]);
    });

    await t.step(
      "heart or kidney disease: 0.8 g of protein per kg of the target (D54)",
      async () => {
        const user = await newUser();
        // restricted mode keeps 550 as balanced (D134)
        const body = { ...REQUEST, health_conditions: ["heart_kidney"], pace: "balanced" };
        const plan = expectedPlan(body);
        // 0.8 × 80 kg = 64 → 65 g; carbohydrate takes the difference
        assertObjectMatch(plan, { target_kcal: 2050, protein_g: 65, carbs_g: 295, fat_g: 68 });
        const reply = await post(user.token, body);
        assertEquals([reply.status, reply.body], [200, {
          plan,
          menu_status: "none",
          invited: false,
        }]);
        assertObjectMatch((await rows(user.id)).plans[0], { protein_g: 65, carbs_g: 295 });
      },
    );

    await t.step(
      "the new onboarding's answers: add_burned and boards 141, 142, 144, 147 (D142)",
      async () => {
        const user = await newUser();
        const answers = {
          source: "friends",
          other_apps: false,
          expert: false,
          accomplish: "energy",
        };
        const reply = await post(user.token, {
          ...REQUEST,
          add_burned: true,
          onboarding_answers: answers,
        });
        assertEquals(reply.status, 200);
        assertObjectMatch(reply.body, { plan: REFERENCE_PLAN });
        const row = await admin.from("profiles").select("add_burned, onboarding_answers")
          .eq("id", user.id).single();
        if (row.error) throw row.error;
        assertEquals(row.data, { add_burned: true, onboarding_answers: answers });

        // Left out: the defaults. An unknown answer or key is invalid and writes nothing.
        const plain = await newUser();
        assertEquals((await post(plain.token, REQUEST)).status, 200);
        const plainRow = await admin.from("profiles").select("add_burned, onboarding_answers")
          .eq("id", plain.id).single();
        if (plainRow.error) throw plainRow.error;
        assertEquals(plainRow.data, { add_burned: false, onboarding_answers: {} });
        const bad = await newUser();
        for (const wrong of [{ source: "radio" }, { age: 30 }]) {
          const r = await post(bad.token, { ...REQUEST, onboarding_answers: wrong });
          assertEquals([r.status, r.code], [400, "invalid"]);
        }
        assertEquals((await rows(bad.id)).profiles.length, 0);

        // The user cannot change them (no update grant).
        const own = await signedInClient(user.token).from("profiles")
          .update({ onboarding_answers: {} }).eq("id", user.id);
        assertEquals(own.error?.code, "42501");
      },
    );

    await t.step("invite_code: links inviter when valid, never blocks sign-up (D87)", async () => {
      const inviter = await newUser();
      const inviterReply = await post(inviter.token, REQUEST);
      assertEquals(inviterReply.status, 200);
      const inviterRow = await admin.from("profiles").select("id, invite_code").eq("id", inviter.id)
        .single();
      if (inviterRow.error) throw inviterRow.error;
      const code = inviterRow.data.invite_code as string;
      assertEquals(typeof code, "string");

      const linked = await newUser();
      const linkedReply = await post(linked.token, { ...REQUEST, invite_code: code.toLowerCase() });
      assertEquals(linkedReply.status, 200);
      assertObjectMatch(linkedReply.body, { menu_status: "none", invited: true });
      const linkedProfile = await admin.from("profiles").select("invited_by").eq("id", linked.id)
        .single();
      if (linkedProfile.error) throw linkedProfile.error;
      assertEquals(linkedProfile.data.invited_by, inviter.id);

      // second call with another valid code does not overwrite invited_by, and call still succeeds
      const otherInviter = await newUser();
      const otherReply = await post(otherInviter.token, { ...REQUEST, display_name: "Ece" });
      assertEquals(otherReply.status, 200);
      const otherRow = await admin.from("profiles").select("invite_code").eq("id", otherInviter.id)
        .single();
      if (otherRow.error) throw otherRow.error;
      const before = await rows(linked.id);
      const second = await post(linked.token, {
        ...REQUEST,
        invite_code: otherRow.data.invite_code,
      });
      assertEquals([second.status, (second.body as { invited?: boolean }).invited], [200, false]);
      assertEquals(await rows(linked.id), before);

      // own code: inviter calls again with their own code (idempotent call) -> not linked to self
      const self = await post(inviter.token, { ...REQUEST, invite_code: code });
      assertEquals(
        [self.status, (self.body as { invited?: boolean }).invited],
        [200, false],
        "own code",
      );
      const inviterAfter = await admin.from("profiles").select("invited_by").eq("id", inviter.id)
        .single();
      if (inviterAfter.error) throw inviterAfter.error;
      assertEquals(inviterAfter.data.invited_by, null, "own code leaves invited_by null");

      const cases: [string, unknown][] = [
        ["unknown code", "ZZZZZZZZ"],
        ["too short", "ABC123"],
        ["too long", "ABC123456"],
        ["bad chars", "ABCD12*!"],
        ["empty", "   "],
        ["null", null],
      ];
      for (const [name, invite_code] of cases) {
        const user = await newUser();
        const reply = await post(user.token, {
          ...REQUEST,
          ...(invite_code === null ? {} : { invite_code }),
        });
        assertEquals(
          [reply.status, (reply.body as { invited?: boolean }).invited],
          [200, false],
          name,
        );
        const row = await admin.from("profiles").select("invited_by").eq("id", user.id)
          .maybeSingle();
        if (row.error) throw row.error;
        assertEquals(row.data?.invited_by ?? null, null, name);
      }
    });

    await t.step("a target less than 1 kg away gives a keep-the-weight plan", async () => {
      const user = await newUser();
      const near = { ...REQUEST, target_weight_kg: 91.5 };
      const refused = await post(user.token, near);
      assertEquals([refused.status, refused.code], [400, "invalid"], "slow is not offered");

      const body = { ...near, pace: "keep" };
      const plan = expectedPlan(body);
      assertObjectMatch(plan, { deficit_kcal: 0, target_date: null, days: null });
      const reply = await post(user.token, body);
      assertEquals([reply.status, reply.body], [200, {
        plan,
        menu_status: "none",
        invited: false,
      }]);

      const r = await rows(user.id);
      assertObjectMatch(r.profiles[0], { goal: "lose", target_weight_kg: 91.5 });
      assertObjectMatch(r.plans[0], { target_weight_kg: null, deficit_kcal: 0, target_date: null });
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});

Deno.test("reference fixture: the reference plan and six weigh-ins", async () => {
  const email = `reference-${crypto.randomUUID()}@example.com`;
  try {
    const r = await rows(await createReference(email));
    assertObjectMatch(r.profiles[0], { display_name: "Deniz", target_weight_kg: 80 });
    const { days: _, ...stored } = REFERENCE_PLAN;
    assertObjectMatch(r.plans[0], { ...stored, start_date: "2026-12-17", energy_need_kcal: 2600 });
    assertEquals(r.weigh_ins.map((w) => w.weight_kg), [92, 91.9, 91.5, 91.4, 91, 90.9]);
    assertEquals(r.consents.length, 2);
  } finally {
    await removeUser(email);
  }
});
