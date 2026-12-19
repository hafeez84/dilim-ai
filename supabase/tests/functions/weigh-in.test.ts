// weigh-in (contracts/api.md, POST weigh-in; rules.md, weighInOptions) against the local stack:
// the handler is called directly with a real session (D24) and the rows are read back with the
// service role. The calls to other functions (menu rebuild, weekly review) are recorded instead of
// sent. The reference user is made without the story day's weigh-in, which the test enters itself
// (decisions.md, notes). The users made here are deleted at the end, and their rows with them.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import { macros } from "../../functions/_shared/rules.ts";
import { createHandler } from "../../functions/weigh-in/handler.ts";
import {
  admin,
  createReference,
  type ReferenceOptions,
  removeUser,
  signIn,
} from "../fixtures/reference.ts";

const STORY_DAY = "2026-12-28"; // a Monday
const LAST_WEEK = "2026-12-21";

/** rules.md, weighInOptions: 28 December 2026, 90.9 kg, 10.9 kg to go, energy need 2,600. */
const OPTIONS = {
  same: { deficit_kcal: 550, target_kcal: 2050, target_date: "2027-05-30", days: 153 },
  faster: { deficit_kcal: 750, target_kcal: 1850, target_date: "2027-04-19", days: 112 },
  slower: { deficit_kcal: 275, target_kcal: 2325, target_date: "2027-10-30", days: 306 },
} as const;

/** A handler whose calls to other functions are recorded; each answers with `status(name)`. */
function withCalls(status: (name: string) => number = () => 202) {
  const calls: { name: string; body: unknown }[] = [];
  const fn = createHandler({
    call: (name, body) => {
      calls.push({ name, body });
      return Promise.resolve(status(name));
    },
    now: () => new Date("2027-12-31T12:00:00Z"), // the story days lie in the future of the clock
  });
  return { calls, fn };
}

async function post(fn: (req: Request) => Promise<Response>, token: string | null, body: unknown) {
  const res = await fn(
    new Request("http://localhost/functions/v1/weigh-in", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return { status: res.status, code: json.error?.code as string | undefined, body: json };
}

/** The user's plans (oldest first) and weigh-ins. */
async function rows(userId: string) {
  const read = async (table: string, order: string) => {
    const { data, error } = await admin.from(table).select().eq("user_id", userId).order(order);
    if (error) throw error;
    return data!;
  };
  return {
    plans: await read("plans", "created_at"),
    weigh_ins: await read("weigh_ins", "local_date"),
  };
}

const active = async (userId: string) => (await rows(userId)).plans.find((p) => p.active)!;

Deno.test("weigh-in", async (t) => {
  const emails: string[] = [];
  const reference = async (options: ReferenceOptions = {}) => {
    const email = `weigh-in-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, {
      storyDay: false,
      storyDayWeighIn: false,
      ...options,
    });
    return { id, token: await signIn(email) };
  };

  try {
    // A user nobody weighs in for: their rows must not change.
    const bystander = await reference();
    const untouched = await rows(bystander.id);

    await t.step(
      "without a session, or with a body outside the contract, nothing is written",
      async () => {
        const me = await reference();
        const before = await rows(me.id);
        const { calls, fn } = withCalls();
        const ok = { weight_kg: 90.9, local_date: STORY_DAY, choice: "same" };
        assertEquals((await post(fn, null, ok)).status, 401);
        for (
          const body of [
            { ...ok, choice: "fastest" },
            { ...ok, weight_kg: 301 },
            { ...ok, local_date: "28.12.2026" },
            { ...ok, local_date: "2026-12-16" }, // before the plan began
          ]
        ) {
          const reply = await post(fn, me.token, body);
          assertEquals([reply.status, reply.code], [400, "invalid"]);
        }
        assertEquals(await rows(me.id), before);
        assertEquals(calls, []);
      },
    );

    await t.step("a weigh-in dated in the future is refused by the real clock (D101)", async () => {
      const me = await reference();
      const before = await rows(me.id);
      const calls: unknown[] = [];
      const fn = createHandler({ call: (name) => (calls.push(name), Promise.resolve(202)) });
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const later = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      for (const local_date of [later, "2027-11-20"]) {
        const reply = await post(fn, me.token, { weight_kg: 90.9, local_date, choice: "same" });
        assertEquals([reply.status, reply.code], [400, "invalid"], local_date);
      }
      assertEquals(await rows(me.id), before);
      assertEquals(calls, []);
      // A phone a day ahead of the server (another time zone) is allowed.
      const ahead = await post(fn, me.token, {
        weight_kg: 90.9,
        local_date: tomorrow,
        choice: "same",
      });
      assertEquals(ahead.status, 200);
    });

    await t.step("without health-data consent nothing is stored (US8 scenario 7)", async () => {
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
      const reply = await post(fn, me.token, {
        weight_kg: 90.9,
        local_date: STORY_DAY,
        choice: "same",
      });
      assertEquals([reply.status, reply.code], [403, "consent_required"]);
      assertEquals(await rows(me.id), before);
      assertEquals(calls, []);
    });

    await t.step(
      "the reference weigh-in offers the three options of rules.md and stores the chosen one",
      async () => {
        for (const [choice, option] of Object.entries(OPTIONS)) {
          const me = await reference();
          const { calls, fn } = withCalls();
          const reply = await post(fn, me.token, {
            weight_kg: 90.9,
            local_date: STORY_DAY,
            choice,
          });
          const grams = macros(option.target_kcal, 80);
          assertEquals([reply.status, reply.body], [200, {
            plan: {
              target_kcal: option.target_kcal,
              protein_g: grams.protein,
              carbs_g: grams.carbs,
              fat_g: grams.fat,
              deficit_kcal: option.deficit_kcal,
              target_date: option.target_date,
              days: option.days,
            },
            review_status: "preparing",
            target_reached: false,
          }], choice);

          const { plans, weigh_ins } = await rows(me.id);
          assertEquals(weigh_ins.at(-1)!.local_date, STORY_DAY);
          assertEquals(Number(weigh_ins.at(-1)!.weight_kg), 90.9);
          assertEquals(plans.map((p) => p.active), [false, true], choice);
          // The same pace continues the plan line from the start; a new pace starts at the weigh-in.
          const start = choice === "same"
            ? { start_date: "2026-12-17", start_weight_kg: 92 }
            : { start_date: STORY_DAY, start_weight_kg: 90.9 };
          assertObjectMatch(plans[1]!, {
            ...start,
            target_weight_kg: 80,
            energy_need_kcal: 2600,
            deficit_kcal: option.deficit_kcal,
            target_kcal: option.target_kcal,
            target_date: option.target_date,
          });

          // The menu is rebuilt exactly when the daily target changed; the review of last week starts.
          const review = { name: "review", body: { user_id: me.id, week_start: LAST_WEEK } };
          const rebuild = { name: "menu", body: { action: "rebuild", user_id: me.id } };
          assertEquals(calls, choice === "same" ? [review] : [rebuild, review], choice);
        }
      },
    );

    await t.step("a choice that is not offered returns invalid and writes nothing", async () => {
      // Restricted mode (a health condition) caps the deficit at 550: "faster" is not offered.
      const me = await reference();
      const { error } = await admin.from("profiles").update({ health_conditions: ["diabetes"] })
        .eq("id", me.id);
      if (error) throw error;
      const before = await rows(me.id);
      const { calls, fn } = withCalls();
      const reply = await post(fn, me.token, {
        weight_kg: 90.9,
        local_date: STORY_DAY,
        choice: "faster",
      });
      assertEquals([reply.status, reply.code], [400, "invalid"]);
      assertEquals(await rows(me.id), before);
      assertEquals(calls, []);
    });

    await t.step(
      "heart or kidney disease: the new plan has 0.8 g of protein per kg (D54)",
      async () => {
        const me = await reference();
        const { error } = await admin.from("profiles").update({
          health_conditions: ["heart_kidney"],
        })
          .eq("id", me.id);
        if (error) throw error;
        const { fn } = withCalls();
        const reply = await post(fn, me.token, {
          weight_kg: 90.9,
          local_date: STORY_DAY,
          choice: "same",
        });
        assertEquals(reply.status, 200);
        // the target of 80 kg: 0.8 × 80 = 64 → 65 g, as macros gives it for this condition
        assertObjectMatch(reply.body.plan as Record<string, unknown>, {
          target_kcal: 2050,
          protein_g: 65,
          ...(({ carbs, fat }) => ({ carbs_g: carbs, fat_g: fat }))(
            macros(2050, 80, ["heart_kidney"]),
          ),
        });
        assertObjectMatch((await active(me.id))!, { protein_g: 65 });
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
            const { calls, fn } = withCalls((name) => (name === "menu" ? status : 202));
            const reply = await post(fn, me.token, {
              weight_kg: 90.9,
              local_date: STORY_DAY,
              choice: "faster",
            });
            assertEquals(reply.status, 200);
            assertEquals(calls.map((c) => c.name), ["menu", "review"]);
            await new Promise((resolve) => setTimeout(resolve, 10)); // the calls run after the reply
            assertEquals(logged.length, errors, `menu answered ${status}`);
            logged.length = 0;
          }
        } finally {
          console.error = error;
        }
      },
    );

    await t.step("a weight at the target switches the plan to keeping the weight", async () => {
      // Board 93: 80.0 kg reached on 31 May 2027 (165 days after 17 December), keeping 2,400 kcal.
      const me = await reference();
      const { calls, fn } = withCalls();
      const day = "2027-05-31";
      for (const choice of ["faster", "slower"]) {
        const reply = await post(fn, me.token, { weight_kg: 80.0, local_date: day, choice });
        assertEquals([reply.status, reply.code], [400, "invalid"], choice);
      }
      const reply = await post(fn, me.token, { weight_kg: 80.0, local_date: day, choice: "same" });
      assertEquals([reply.status, reply.body], [200, {
        plan: {
          target_kcal: 2400,
          protein_g: 140,
          carbs_g: 280,
          fat_g: 80,
          deficit_kcal: 0,
          target_date: null,
          days: null,
        },
        review_status: "preparing",
        target_reached: true,
      }]);
      assertObjectMatch(await active(me.id), {
        start_date: day,
        start_weight_kg: 80,
        target_weight_kg: null,
        deficit_kcal: 0,
        target_kcal: 2400,
        energy_need_kcal: 2400,
        target_date: null,
      });
      assertEquals(calls.map((c) => c.name), ["menu", "review"]);

      // Kept from then on: the next weigh-in offers keeping only, even above the target.
      const next = await post(fn, me.token, {
        weight_kg: 80.6,
        local_date: "2027-06-07",
        choice: "same",
      });
      assertEquals([next.status, next.body.plan.deficit_kcal, next.body.target_reached], [
        200,
        0,
        false,
      ]);
    });

    await t.step("a second weigh-in on the same day replaces the first", async () => {
      const me = await reference();
      const { calls, fn } = withCalls();
      const first = await post(fn, me.token, {
        weight_kg: 90.9,
        local_date: STORY_DAY,
        choice: "same",
      });
      assertEquals(first.body.plan.target_date, OPTIONS.same.target_date);
      // 90.7 kg: 10.7 kg to go at 550 kcal → 150 days, 27 May 2027; still 2,050 kcal.
      const second = await post(fn, me.token, {
        weight_kg: 90.7,
        local_date: STORY_DAY,
        choice: "same",
      });
      assertEquals([second.status, second.body.plan.target_kcal, second.body.plan.target_date], [
        200,
        2050,
        "2027-05-27",
      ]);
      const { plans, weigh_ins } = await rows(me.id);
      assertEquals(
        weigh_ins.filter((w) => w.local_date === STORY_DAY).map((w) => Number(w.weight_kg)),
        [90.7],
      );
      assertEquals(plans.filter((p) => p.active).length, 1);
      assertEquals(plans.length, 3);

      // The same weight again changes no number of the plan: no new plan row.
      await post(fn, me.token, { weight_kg: 90.7, local_date: STORY_DAY, choice: "same" });
      assertEquals((await rows(me.id)).plans.length, 3);
      assertEquals(calls.filter((c) => c.name === "menu"), []); // 2,050 kcal throughout

      // A later weigh-in of the same week does not start the review again.
      const tuesday = await post(fn, me.token, {
        weight_kg: 90.6,
        local_date: "2026-12-29",
        choice: "same",
      });
      assertEquals([tuesday.status, tuesday.body.review_status], [200, "none"]);
    });

    await t.step("another user's plan and weigh-ins are never touched", async () => {
      assertEquals(await rows(bystander.id), untouched);
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
