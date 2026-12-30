// plan-update (contracts/api.md, POST plan-update; FR-090, FR-091; rules.md) against the local
// stack: the handler is called directly with a real session (D24) and the rows are read back with
// the service role. The user's clock is the story day, 28 December 2026 at noon, when the
// reference user weighs 90.9 kg and needs 2,600 kcal; the calls to `menu` are recorded instead of
// sent. The users made here are deleted at the end, and their rows with them.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/plan-update.test.ts

import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import {
  daysBetween,
  energyNeed,
  type HealthCondition,
  macros,
  type Pace,
  paceOptions,
  type Profile,
} from "../../functions/_shared/rules.ts";
import { createHandler } from "../../functions/plan-update/handler.ts";
import { createHandler as createWeighIn } from "../../functions/weigh-in/handler.ts";
import { admin, createReference, removeUser, signIn } from "../fixtures/reference.ts";

const STORY_DAY = "2026-12-28";
const NOON = new Date("2026-12-28T12:00:00+03:00");
const WEIGHT = 909; // 90.9 kg, the story day's weigh-in

/** The reference profile as rules.ts takes it. */
const DENIZ: Profile = {
  sex: "male",
  birthDate: "1996-03-14",
  heightCm: 178,
  workouts: "0-2",
  goal: "lose",
  healthConditions: [],
};

/** The response's plan for these numbers, macros by rules.ts. */
function planOf(
  kcal: number,
  deficit: number,
  targetDate: string | null,
  referenceKg: number,
  { conditions = [], day = STORY_DAY }: {
    conditions?: HealthCondition[];
    day?: string;
  } = {},
) {
  const grams = macros(kcal, referenceKg, conditions);
  return {
    target_kcal: kcal,
    protein_g: grams.protein,
    carbs_g: grams.carbs,
    fat_g: grams.fat,
    deficit_kcal: deficit,
    target_date: targetDate,
    days: targetDate === null ? null : daysBetween(day, targetDate),
    overridden: false,
  };
}

/** The paceOptions option of `pace` for the reference user with another target. */
function option(
  pace: Pace,
  targetKg10: number,
  profile = DENIZ,
  kg10 = WEIGHT,
  day = STORY_DAY,
) {
  const found = paceOptions(profile, kg10, targetKg10, day).find((o) => o.pace === pace);
  if (!found) throw new Error(`${pace} not offered`);
  return found;
}

/** A handler on the story day whose calls to `menu` are recorded; each answers `status`. */
function withCalls(status = 202, now = NOON) {
  const calls: unknown[] = [];
  const fn = createHandler({
    now: () => now,
    call: (body) => {
      calls.push(body);
      return Promise.resolve(status);
    },
  });
  return { calls, fn };
}

async function post(
  fn: (req: Request) => Promise<Response>,
  token: string | null,
  body: unknown,
) {
  const res = await fn(
    new Request("http://localhost/functions/v1/plan-update", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return {
    status: res.status,
    code: json.error?.code as string | undefined,
    body: json,
  };
}

/** The user's profile and plans (oldest first). */
async function rows(userId: string) {
  const profile = await admin.from("profiles").select().eq("id", userId)
    .single();
  const plans = await admin.from("plans").select().eq("user_id", userId).order(
    "created_at",
  );
  if (profile.error) throw profile.error;
  if (plans.error) throw plans.error;
  return { profile: profile.data, plans: plans.data };
}

const active = async (userId: string) => (await rows(userId)).plans.find((p) => p.active)!;

Deno.test("plan-update", async (t) => {
  const emails: string[] = [];
  const reference = async () => {
    const email = `plan-update-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, { storyDay: false });
    return { id, token: await signIn(email) };
  };
  const rebuild = (id: string) => ({ action: "rebuild", user_id: id });

  try {
    // A user nobody changes: their rows must not change.
    const bystander = await reference();
    const untouched = await rows(bystander.id);

    await t.step(
      "without a session, or with a body outside the contract, nothing is written",
      async () => {
        const me = await reference();
        const before = await rows(me.id);
        const { calls, fn } = withCalls();
        assertEquals((await post(fn, null, { height_cm: 180 })).status, 401);
        const override = {
          target_kcal: 1900,
          protein_g: 140,
          carbs_g: 190,
          fat_g: 64,
        };
        for (
          const body of [
            { height_cm: 300 },
            { height_cm: 178.5 },
            { pace: "fastest" },
            { weight_kg: 90 }, // a weight is a weigh-in
            { display_name: "Deniz" }, // a setting the session writes itself (D17)
            { exclusions: ["fish"] },
            { override: { target_kcal: 1900 } },
            { override: { ...override, fat_g: -1 } },
            { override: { ...override, target_kcal: 1900.5 } },
            { override, height_cm: 180 },
            { goal: "keep", target_weight_kg: 70 },
          ]
        ) {
          const reply = await post(fn, me.token, body);
          assertEquals(
            [reply.status, reply.code],
            [400, "invalid"],
            JSON.stringify(body),
          );
        }
        assertEquals(await rows(me.id), before);
        assertEquals(calls, []);
      },
    );

    await t.step("a height change recalculates the plan (T128)", async () => {
      const me = await reference();
      const { calls, fn } = withCalls();
      const reply = await post(fn, me.token, { height_cm: 190 });
      // 10 × 90.9 + 6.25 × 190 − 5 × 30 + 5 = 1,951.5; × 1.375 → 2,700; the slow 550 stays:
      // 2,150 kcal, 10.9 kg at 550 kcal a day → 153 days, 30 May 2027.
      assertEquals(
        energyNeed({ ...DENIZ, heightCm: 190 }, WEIGHT, STORY_DAY),
        2700,
      );
      assertEquals([reply.status, reply.body], [200, {
        plan: planOf(2150, 550, "2027-05-30", 80),
      }]);
      const { profile, plans } = await rows(me.id);
      assertEquals(profile.height_cm, 190);
      assertEquals(plans.map((p) => p.active), [false, true]);
      // The same pace continues the plan line from where it began (as a weigh-in does).
      assertObjectMatch(plans[1]!, {
        start_date: "2026-12-17",
        start_weight_kg: 92,
        target_weight_kg: 80,
        energy_need_kcal: 2700,
        deficit_kcal: 550,
        target_kcal: 2150,
        overridden: false,
      });
      assertEquals(calls, [rebuild(me.id)]); // a new daily target rebuilds the menu
    });

    await t.step(
      "sex, birth date and workouts recalculate the energy need",
      async () => {
        const cases = [
          [{ workouts: "3-5" }, { workouts: "3-5" }],
          [{ sex: "female" }, { sex: "female" }],
          [{ birth_date: "1976-03-14" }, { birthDate: "1976-03-14" }],
        ] as const;
        for (const [body, change] of cases) {
          const me = await reference();
          const { fn } = withCalls();
          const need = energyNeed({ ...DENIZ, ...change }, WEIGHT, STORY_DAY);
          const reply = await post(fn, me.token, body);
          assertEquals([reply.status, reply.body], [200, {
            plan: planOf(need - 550, 550, "2027-05-30", 80),
          }], JSON.stringify(body));
          assertObjectMatch((await rows(me.id)).profile, body);
          assertObjectMatch(await active(me.id), { energy_need_kcal: need });
        }
      },
    );

    await t.step(
      "a change that alters no plan number writes no plan row",
      async () => {
        const me = await reference();
        const { calls, fn } = withCalls();
        const signUp = await active(me.id);

        // The same height again: nothing to recompute.
        const same = await post(fn, me.token, { height_cm: 178 });
        assertEquals([
          same.status,
          same.body.plan.target_kcal,
          same.body.plan.target_date,
        ], [
          200,
          2050,
          "2027-06-03", // the sign-up plan as stored
        ]);
        assertEquals((await rows(me.id)).plans, [signUp]);

        // Exclusions and Ramadan mode change the menu, not the plan: written, and the menu rebuilt.
        for (
          const body of [{ exclusions: ["seafood", "gluten"] }, {
            ramadan_mode: true,
          }]
        ) {
          const reply = await post(fn, me.token, body);
          assertEquals(reply.status, 200);
          assertObjectMatch((await rows(me.id)).profile, body);
          assertEquals((await rows(me.id)).plans, [signUp]);
        }
        assertEquals(calls, [rebuild(me.id), rebuild(me.id)]);
        // The same exclusions in another order are no change.
        await post(fn, me.token, { exclusions: ["gluten", "seafood"] });
        assertEquals(calls.length, 2);

        // 179 cm gives the same 2,600 kcal: the daily numbers stay, the arrival is projected again
        // from today's 90.9 kg (one new row), the menu is not rebuilt, and a repeat writes nothing.
        const taller = await post(fn, me.token, { height_cm: 179 });
        assertEquals(taller.body.plan, planOf(2050, 550, "2027-05-30", 80));
        await post(fn, me.token, { height_cm: 179 });
        assertEquals((await rows(me.id)).plans.length, 2);
        assertEquals(calls.length, 2);
      },
    );

    await t.step(
      "a target, a goal or a pace starts from the paces of sign-up",
      async () => {
        const me = await reference();
        const { calls, fn } = withCalls();

        // A new target keeps the pace when it is offered for it: slow, 550 kcal (D134).
        const slow = option("slow", 750);
        let reply = await post(fn, me.token, { target_weight_kg: 75 });
        assertEquals(reply.body, {
          plan: planOf(2050, 550, slow.targetDate, 75),
        });
        assertObjectMatch((await rows(me.id)).profile, {
          target_weight_kg: 75,
        });
        assertEquals(calls, [rebuild(me.id)]); // protein follows the target: 140 → 130 g

        // The pace screen: balanced and fast are the options of paceOptions.
        for (const pace of ["balanced", "fast"] as const) {
          const chosen = option(pace, 750);
          reply = await post(fn, me.token, { pace });
          assertEquals(reply.body, {
            plan: planOf(
              chosen.kcal,
              chosen.deficitKcal,
              chosen.targetDate,
              75,
            ),
          }, pace);
          // another pace starts a new plan line today at today's weight
          assertObjectMatch(await active(me.id), {
            start_date: STORY_DAY,
            start_weight_kg: 90.9,
          });
        }
        // fast: 950 kcal under 2,600 (D156: 11 × 90.9 = 999.9 → 950)
        assertEquals(reply.body.plan.target_kcal, 1650);

        // Keeping the weight: no target, no deficit, macros at today's weight.
        reply = await post(fn, me.token, { goal: "keep" });
        assertEquals(reply.body, { plan: planOf(2600, 0, null, 90.9) });
        assertObjectMatch((await rows(me.id)).profile, {
          goal: "keep",
          target_weight_kg: null,
        });
        assertObjectMatch(await active(me.id), {
          target_weight_kg: null,
          target_date: null,
        });

        // A target needs the goal to lose or gain, and losing needs a target.
        for (const body of [{ target_weight_kg: 70 }, { goal: "lose" }]) {
          reply = await post(fn, me.token, body);
          assertEquals(
            [reply.status, reply.code],
            [400, "invalid"],
            JSON.stringify(body),
          );
        }

        // From keeping to losing: the recommended pace, balanced (750 since D134).
        reply = await post(fn, me.token, {
          goal: "lose",
          target_weight_kg: 76,
        });
        assertEquals(reply.body, {
          plan: planOf(1850, 750, option("balanced", 760).targetDate, 76),
        });
      },
    );

    await t.step(
      "no plan under 18 or under the lowest target weight",
      async () => {
        const me = await reference();
        const before = await rows(me.id);
        const { calls, fn } = withCalls();
        for (
          const body of [
            { birth_date: "2010-01-01" },
            { target_weight_kg: 58.0 }, // 178 cm: the lowest target is 58.7 kg
            { height_cm: 230 }, // 80 kg at 230 cm is a body mass index of 15.1
            { goal: "lose", target_weight_kg: 58.0, pace: "slow" },
          ]
        ) {
          const reply = await post(fn, me.token, body);
          assertEquals(
            [reply.status, reply.code],
            [400, "invalid"],
            JSON.stringify(body),
          );
        }
        assertEquals(await rows(me.id), before);
        assertEquals(calls, []);
      },
    );

    await t.step(
      "board 93: a user who reached the target and keeps the weight sets a new one",
      async () => {
        const me = await reference();
        const day = "2027-05-31";
        const weighIn = createWeighIn({
          call: () => Promise.resolve(202),
          now: () => new Date("2027-12-31T12:00:00Z"),
        });
        const reached = await post(weighIn, me.token, {
          weight_kg: 80.0,
          local_date: day,
          choice: "same",
        });
        assertEquals([
          reached.body.target_reached,
          reached.body.plan.target_kcal,
        ], [true, 2400]);

        // "Yeni bir hedef belirle": 76 kg, no pace sent → the recommended one, balanced.
        const { fn } = withCalls(202, new Date("2027-05-31T12:00:00+03:00"));
        const reply = await post(fn, me.token, { target_weight_kg: 76 });
        // 4 kg at 750 kcal a day → 42 days, 12 July 2027; 2,400 − 750 = 1,650 kcal.
        assertEquals(
          option("balanced", 760, DENIZ, 800, day).targetDate,
          "2027-07-12",
        );
        assertEquals([reply.status, reply.body], [200, {
          plan: planOf(1650, 750, "2027-07-12", 76, { day }),
        }]);
        assertObjectMatch(await active(me.id), {
          start_date: day,
          start_weight_kg: 80,
          target_weight_kg: 76,
        });
      },
    );

    await t.step(
      "nutrition goals: an override within the limits, refused below the minimum intake; " +
        "override null restores the calculated plan (T128)",
      async () => {
        const me = await reference();
        const { calls, fn } = withCalls();
        const override = {
          target_kcal: 1900,
          protein_g: 140,
          carbs_g: 190,
          fat_g: 64,
        };

        // api.md's example: 2,600 − 1,900 = a deficit of 700; 10.9 kg → 120 days, 27 April 2027.
        let reply = await post(fn, me.token, { override });
        assertEquals([reply.status, reply.body], [200, {
          plan: {
            ...override,
            deficit_kcal: 700,
            target_date: "2027-04-27",
            days: 120,
            overridden: true,
          },
        }]);
        assertObjectMatch(await active(me.id), {
          ...override,
          energy_need_kcal: 2600,
          deficit_kcal: 700,
          overridden: true,
        });
        assertEquals(calls, [rebuild(me.id)]);

        // Refused, nothing written: under the minimum intake (1,500 for a man), more than
        // 1,000 kcal under the need, more than 550 over it, a macro worth more than the day.
        const before = await rows(me.id);
        for (
          const body of [
            { ...override, target_kcal: 1450 },
            { ...override, target_kcal: 1550 },
            { ...override, target_kcal: 3200 },
            { ...override, protein_g: 600 },
            { ...override, fat_g: 250 },
          ]
        ) {
          reply = await post(fn, me.token, { override: body });
          assertEquals(
            [reply.status, reply.code],
            [400, "invalid"],
            JSON.stringify(body),
          );
        }
        assertEquals(await rows(me.id), before);

        // The largest deficit itself is allowed: 1,650 kcal (D156); 1,600 is under it.
        reply = await post(fn, me.token, {
          override: { ...override, target_kcal: 1600 },
        });
        assertEquals([reply.status, reply.code], [400, "invalid"]);
        reply = await post(fn, me.token, {
          override: { ...override, target_kcal: 1650 },
        });
        assertEquals([reply.status, reply.body.plan.deficit_kcal], [200, 950]);

        // "Diyetisyenin önerisine dön": the slow plan (550), recomputed for today.
        reply = await post(fn, me.token, { override: null });
        assertEquals(reply.body, { plan: planOf(2050, 550, "2027-05-30", 80) });
        assertEquals((await rows(me.id)).plans.map((p) => p.overridden), [
          false,
          true,
          true,
          false,
        ]);
        // already calculated: nothing more is written
        await post(fn, me.token, { override: null });
        assertEquals((await rows(me.id)).plans.length, 4);
        assertEquals(calls.length, 3);
      },
    );

    await t.step(
      "an override when keeping the weight has no target date",
      async () => {
        const me = await reference();
        const { fn } = withCalls();
        await post(fn, me.token, { goal: "keep" });
        const reply = await post(fn, me.token, {
          override: {
            target_kcal: 2300,
            protein_g: 140,
            carbs_g: 250,
            fat_g: 77,
          },
        });
        assertEquals(reply.body.plan, {
          target_kcal: 2300,
          protein_g: 140,
          carbs_g: 250,
          fat_g: 77,
          deficit_kcal: 300,
          target_date: null,
          days: null,
          overridden: true,
        });
        assertObjectMatch(await active(me.id), { target_weight_kg: null });
      },
    );

    await t.step(
      "a new health condition applies restricted mode (T128)",
      async () => {
        const me = await reference();
        const { calls, fn } = withCalls();
        assertEquals(
          (await post(fn, me.token, { pace: "fast" })).body.plan.target_kcal,
          1650, // D156: 950 at 90.9 kg
        );

        // Diabetes caps the deficit at 550: the fast 950 becomes 550.
        let reply = await post(fn, me.token, {
          health_conditions: ["diabetes"],
        });
        assertEquals(reply.body, { plan: planOf(2050, 550, "2027-05-30", 80) });
        assertObjectMatch((await rows(me.id)).profile, {
          health_conditions: ["diabetes"],
        });
        assertEquals(calls.length, 2);

        // The fast pace is no longer offered, and an override cannot go past the cap either.
        reply = await post(fn, me.token, { pace: "fast" });
        assertEquals([reply.status, reply.code], [400, "invalid"]);
        reply = await post(fn, me.token, {
          override: {
            target_kcal: 1700,
            protein_g: 140,
            carbs_g: 170,
            fat_g: 57,
          },
        });
        assertEquals([reply.status, reply.code], [400, "invalid"]);

        // Pregnancy or breastfeeding: no deficit at all.
        reply = await post(fn, me.token, {
          health_conditions: ["pregnancy_breastfeeding"],
        });
        assertEquals(reply.body, { plan: planOf(2600, 0, null, 90.9) });

        // When it no longer applies the goal to lose comes back with the recommended pace,
        // balanced: 750 since D134.
        reply = await post(fn, me.token, { health_conditions: [] });
        assertEquals(reply.body, { plan: planOf(1850, 750, "2027-04-19", 80) });
        assertObjectMatch(await active(me.id), {
          start_date: STORY_DAY,
          overridden: false,
        });
      },
    );

    await t.step(
      "heart or kidney disease: 0.8 g of protein per kg (D54)",
      async () => {
        const me = await reference();
        const { calls, fn } = withCalls();
        const conditions: HealthCondition[] = ["heart_kidney"];
        let reply = await post(fn, me.token, { health_conditions: conditions });
        // the target of 80 kg: 0.8 × 80 = 64 → 65 g; the calories stay 2,050
        assertEquals(reply.body, {
          plan: planOf(2050, 550, "2027-05-30", 80, { conditions }),
        });
        assertEquals(reply.body.plan.protein_g, 65);
        assertEquals(calls, [rebuild(me.id)]); // the menu's protein follows the plan (D62)

        // An override may not raise protein above that target (restricted mode keeps the deficit
        // at 550 too, so the calories stay 2,050).
        const override = {
          target_kcal: 2050,
          protein_g: 140,
          carbs_g: 220,
          fat_g: 68,
        };
        reply = await post(fn, me.token, { override });
        assertEquals([reply.status, reply.code], [400, "invalid"]);
        const grams = macros(2050, 80, conditions);
        reply = await post(fn, me.token, {
          override: {
            ...override,
            protein_g: grams.protein,
            carbs_g: grams.carbs,
          },
        });
        assertEquals([
          reply.status,
          reply.body.plan.protein_g,
          reply.body.plan.overridden,
        ], [
          200,
          65,
          true,
        ]);
      },
    );

    await t.step("a new health condition ends an override", async () => {
      const me = await reference();
      const { fn } = withCalls();
      await post(fn, me.token, {
        override: {
          target_kcal: 1900,
          protein_g: 140,
          carbs_g: 190,
          fat_g: 64,
        },
      });
      const reply = await post(fn, me.token, {
        health_conditions: ["hypertension"],
      });
      assertEquals(reply.body, { plan: planOf(2050, 550, "2027-05-30", 80) });
    });

    await t.step(
      "without health-data consent nothing is processed",
      async () => {
        const me = await reference();
        const { error } = await admin.from("consents").insert({
          user_id: me.id,
          kind: "health_data",
          granted: false,
          text_version: "withdrawn",
        });
        if (error) throw error;
        const before = await rows(me.id);
        const { calls, fn } = withCalls();
        const reply = await post(fn, me.token, { height_cm: 190 });
        assertEquals([reply.status, reply.code], [403, "consent_required"]);
        assertEquals(await rows(me.id), before);
        assertEquals(calls, []);
      },
    );

    await t.step(
      "a new target without a menu this week: menu's 400 means nothing to rebuild, not an error",
      async () => {
        const logged: unknown[] = [];
        const error = console.error;
        console.error = (...args: unknown[]) => void logged.push(args);
        try {
          for (const [status, errors] of [[400, 0], [500, 1]] as const) {
            const me = await reference();
            const { calls, fn } = withCalls(status);
            const reply = await post(fn, me.token, { height_cm: 190 });
            assertEquals([reply.status, calls.length], [200, 1]);
            await new Promise((resolve) => setTimeout(resolve, 10)); // the call runs after the reply
            assertEquals(logged.length, errors, `menu answered ${status}`);
            logged.length = 0;
          }
        } finally {
          console.error = error;
        }
      },
    );

    await t.step(
      "another user's profile and plans are never touched",
      async () => {
        assertEquals(await rows(bystander.id), untouched);
      },
    );
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
