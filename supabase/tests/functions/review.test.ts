// review (contracts/api.md, POST review; agent.md, WeekReview): the notes (FR-044, FR-045) and the
// week's review (FR-063, weekly_reviews) against the local stack. The handler is called directly (D24) with a stubbed model (D7: the real
// SDK with a `fetch` that answers like the API) and a statistics sheet made by hand, so each rule
// of agent.md is tested against exact numbers. The users made here are deleted at the end, and
// their rows with them.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import {
  assert,
  assertEquals,
  assertObjectMatch,
} from "jsr:@std/assert@1.0.19";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import type { Client } from "../../functions/_shared/claude.ts";
import { localDateOf } from "../../functions/_shared/guard.ts";
import { REVIEW_TASK } from "../../functions/_shared/prompts/review.ts";
import { SYSTEM } from "../../functions/_shared/prompts/system.ts";
import { addDays, roundTo } from "../../functions/_shared/rules.ts";
import {
  loadStats,
  type StatsSheet as Sheet,
} from "../../functions/_shared/stats.ts";
import type { WeekReview } from "../../functions/_shared/schemas.ts";
import { fakeClient, type Sent } from "../../functions/_shared/stub.ts";
import { createHandler } from "../../functions/review/handler.ts";
import {
  admin,
  createReference,
  HISTORY,
  removeUser,
  signIn,
} from "../fixtures/reference.ts";

const SECRET = "cron-secret-for-tests";
Deno.env.set("CRON_SECRET", SECRET);

/** The week before the story day; the review runs on Monday 28 December 2026. */
const WEEK = "2026-12-21";

/** Board 26: four dinners over budget and fewer meals at weekends in 12 days. */
const SHEET: Sheet = {
  dinner_over_budget: { count: 4, period_days: 12 },
  weekend_logging_drop: { count: 4, period_days: 12 },
  late_evening_snacks: { count: 2, period_days: 12 },
};

type Note = WeekReview["notes"][number];
const DINNER: Note = {
  key: "dinner_over_budget",
  kind: "pattern",
  text: "Akşam yemeklerinde porsiyonu aşmaya yatkınsın.",
  effect: null,
};
const DINNER_ACTION: Note = {
  key: "dinner_over_budget",
  kind: "action",
  text: "Akşam yemeğinden 15 dakika önce hatırlatıyorum.",
  effect: null,
};
const WEEKEND: Note = {
  key: "weekend_logging_drop",
  kind: "pattern",
  text: "Hafta sonları öğün kaydın azalıyor.",
  effect: null,
};

const review = (...notes: Note[]): WeekReview => ({
  went_well: ["Kahvaltıyı her gün kaydettin."],
  struggled: ["Akşam porsiyonları büyüdü."],
  goal: "Akşam yemeğinden önce tabağını çek.",
  notes,
});

/** A handler whose model answers with `reply` and whose sheet is `sheet`; what the model was sent
 * and the dates the sheet was asked for. */
function withModel(reply: (sent: Sent) => unknown, sheet: Sheet = SHEET) {
  const sent: Sent[] = [];
  const sheetsTo: string[] = [];
  const client = fakeClient((s) => {
    sent.push(s);
    return reply(s);
  }, "claude-sonnet-5-5");
  const fn = createHandler({
    clientFor: () => client,
    sheetOf: (_userId, to) => {
      sheetsTo.push(to);
      return Promise.resolve(sheet);
    },
  });
  return { sent, sheetsTo, fn };
}

/** A client whose model declines (stop_reason refusal). */
function refusingClient(): Client {
  return new Anthropic({
    apiKey: "stub-not-a-key",
    maxRetries: 0,
    fetch: () =>
      Promise.resolve(Response.json({
        id: `msg_${crypto.randomUUID()}`,
        type: "message",
        role: "assistant",
        model: "claude-sonnet-5-5",
        content: [{ type: "text", text: "Bu isteğe yardımcı olamam." }],
        stop_reason: "refusal",
        stop_sequence: null,
        stop_details: null,
        usage: { input_tokens: 0, output_tokens: 0 },
      })),
  });
}

async function post(
  fn: (req: Request) => Promise<Response>,
  auth: string | null,
  body: unknown,
) {
  const res = await fn(
    new Request("http://localhost/functions/v1/review", {
      method: "POST",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return {
    status: res.status,
    code: json.error?.code as string | undefined,
    body: json,
  };
}

function throwIf(error: unknown) {
  if (error) throw error;
}

/** Every note row of the user, active or deleted, by key. */
async function notesOf(userId: string) {
  const { data, error } = await admin.from("dietitian_notes")
    .select("id, kind, key, text, evidence, effect, deleted_at").eq(
      "user_id",
      userId,
    ).order("key");
  throwIf(error);
  return data!;
}

const active = async (userId: string) =>
  (await notesOf(userId)).filter((n) => n.deleted_at === null);

async function reviewCalls(userId: string) {
  const { data, error } = await admin.from("ai_calls").select(
    "route, model, ok",
  )
    .eq("user_id", userId).eq("route", "review").order("created_at");
  throwIf(error);
  return data!;
}

/** The user's weekly_reviews rows. */
async function reviewsOf(userId: string) {
  const { data, error } = await admin.from("weekly_reviews").select().eq(
    "user_id",
    userId,
  );
  throwIf(error);
  return data!;
}

/** Forgets the week's review, so that the same week can be reviewed again (one review per user and
 * week: a second call is answered without a model call). */
async function forget(userId: string) {
  throwIf(
    (await admin.from("weekly_reviews").delete().eq("user_id", userId)).error,
  );
}

/** The statistics sheet the model received (the context may still name an action note's key). */
const statistics = (sent: Sent) =>
  String(sent.messages[0]!.content).split("<statistics>")[1]!.split(
    "</statistics>",
  )[0]!;

Deno.test("review", async (t) => {
  const emails: string[] = [];
  const reference = async () => {
    const email = `review-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email);
    return { id, email };
  };

  try {
    const deniz = await reference();
    const cron = { user_id: deniz.id, week_start: WEEK };

    await t.step(
      "cron without the secret, or with a wrong one, is refused",
      async () => {
        const model = withModel(() => review(DINNER));
        for (const auth of [null, "not-the-secret"]) {
          const reply = await post(model.fn, auth, cron);
          assertEquals([reply.status, reply.code], [401, "unauthorized"]);
        }
        assertEquals(model.sent.length, 0);
        assertEquals(await notesOf(deniz.id), []);
        assertEquals(await reviewCalls(deniz.id), []);
      },
    );

    await t.step("cron must name the user and a Monday", async () => {
      const model = withModel(() => review(DINNER));
      for (
        const body of [null, { user_id: deniz.id }, {
          ...cron,
          week_start: "2026-12-22",
        }]
      ) {
        const reply = await post(model.fn, SECRET, body);
        assertEquals([reply.status, reply.code], [400, "invalid"]);
      }
      assertEquals(model.sent.length, 0);
    });

    // A note left from an earlier review whose pattern has left the sheet.
    throwIf(
      (await admin.from("dietitian_notes").insert({
        user_id: deniz.id,
        kind: "pattern",
        key: "sweets_frequent",
        text: "Tatlıyı sık yiyorsun.",
        evidence: { count: 3, period_days: 28 },
      })).error,
    );

    await t.step(
      "a key outside the sheet is dropped, evidence comes from the sheet, a stale note retires",
      async () => {
        const model = withModel(() =>
          review(
            DINNER,
            DINNER_ACTION,
            {
              ...DINNER,
              key: "eats_out_often",
              text: "Sık dışarıda yiyorsun.",
            }, // not in the sheet
            {
              ...DINNER,
              key: "late_evening_snacks",
              text: "Gece atıştırıyorsun.",
            }, // count 2
            {
              ...DINNER,
              key: "sweets_frequent",
              text: "Tatlıyı sık yiyorsun.",
            }, // left the sheet
            WEEKEND,
          )
        );
        const reply = await post(model.fn, SECRET, cron);
        assertEquals([reply.status, reply.body], [200, { status: "ready" }]);

        assertEquals(
          (await notesOf(deniz.id)).map((
            { kind, key, text, evidence, effect, deleted_at },
          ) => ({
            kind,
            key,
            text,
            evidence,
            effect,
            deleted_at,
          })),
          [
            {
              ...DINNER_ACTION,
              key: "action_dinner_over_budget",
              evidence: SHEET.dinner_over_budget,
              deleted_at: null,
            },
            { ...DINNER, evidence: SHEET.dinner_over_budget, deleted_at: null },
            {
              ...WEEKEND,
              evidence: SHEET.weekend_logging_drop,
              deleted_at: null,
            },
          ],
        );
        assertEquals(await reviewCalls(deniz.id), [
          { route: "review", model: "claude-sonnet-5-5", ok: true },
        ]);
      },
    );

    await t.step(
      "the request: two cached system blocks, the context, the sheet and the week",
      async () => {
        await forget(deniz.id);
        const model = withModel(() => review());
        await post(model.fn, SECRET, cron);
        assertEquals(model.sheetsTo, ["2026-12-28"]);
        const sent = model.sent[0]!;
        assertEquals(sent.model, "claude-sonnet-5-5");
        assertEquals(sent.system.map((b) => b.text), [SYSTEM, REVIEW_TASK]);
        assert(sent.system.every((b) => b.cache_control !== undefined));
        const text = String(sent.messages[0]!.content);
        assert(text.startsWith("<user_context>\n"));
        assert(
          text.includes(
            `<statistics>\n${JSON.stringify(SHEET)}\n</statistics>`,
          ),
        );
        // Deniz logged nothing that week; 91.5 kg on 21 December, 90.9 kg on 28 December.
        assert(text.includes(
          '<week>\n{"start":"2026-12-21","end":"2026-12-27","weight_change_kg":-0.6,' +
            '"avg_kcal":null,"meals_on_plan":0,"meals_planned":28,"logged_days":0,' +
            '"over_budget_by_slot":{}}\n</week>',
        ));
        assert(!text.includes("Deniz") && !text.includes(deniz.email));
        // A reply without notes changes nothing: the notes stay while their patterns are in the sheet.
        assertEquals((await active(deniz.id)).length, 3);
      },
    );

    await t.step(
      "an existing note with the same key is updated, not duplicated",
      async () => {
        await forget(deniz.id);
        const before = await active(deniz.id);
        const sheet = {
          ...SHEET,
          dinner_over_budget: { count: 5, period_days: 19 },
        };
        const model = withModel(
          () => review({ ...DINNER, text: "Akşamları porsiyonlar büyüyor." }),
          sheet,
        );
        assertEquals((await post(model.fn, SECRET, cron)).status, 200);
        const after = await active(deniz.id);
        assertEquals(after.map((n) => n.id), before.map((n) => n.id));
        assertObjectMatch(after.find((n) => n.key === "dinner_over_budget")!, {
          text: "Akşamları porsiyonlar büyüyor.",
          evidence: { count: 5, period_days: 19 },
        });
        // Not written again, still in the sheet: kept, with the sheet's evidence.
        assertObjectMatch(
          after.find((n) => n.key === "action_dinner_over_budget")!,
          {
            text: DINNER_ACTION.text,
            evidence: { count: 5, period_days: 19 },
          },
        );
      },
    );

    await t.step(
      "a key the user deleted within 30 days is not recreated",
      async () => {
        await forget(deniz.id);
        const dinner = (await active(deniz.id)).find((n) =>
          n.key === "dinner_over_budget"
        )!;
        throwIf(
          (await admin.from("dietitian_notes").update({
            deleted_at: new Date().toISOString(),
          })
            .eq("id", dinner.id)).error,
        );
        const model = withModel(() => review(DINNER, DINNER_ACTION, WEEKEND));
        assertEquals((await post(model.fn, SECRET, cron)).status, 200);

        // The model did not see the pattern, and neither the note nor its action came back.
        assert(!statistics(model.sent[0]!).includes("dinner_over_budget"));
        assertEquals((await active(deniz.id)).map((n) => n.key), [
          "weekend_logging_drop",
        ]);
        const rows = await notesOf(deniz.id);
        assertEquals(
          rows.filter((n) => n.key === "dinner_over_budget").length,
          1,
        ); // the deleted row
      },
    );

    await t.step(
      "a refusal or a reply outside the schema writes nothing",
      async () => {
        await forget(deniz.id);
        const before = await notesOf(deniz.id);
        const calls = (await reviewCalls(deniz.id)).length;
        const refusing = createHandler({
          clientFor: () => refusingClient(),
          sheetOf: () => Promise.resolve(SHEET),
        });
        const invalid = withModel(() => ({ ...review(WEEKEND), goal: "" })); // goal is 1 to 120
        const badKey = withModel(() => review({ ...WEEKEND, key: "Weekend" }));
        // Texts the screen may not show: a grading word, a number that is not a figure of the week
        // or a count of the sheet, two sentences as the goal, an empty line.
        const texts = [
          { went_well: ["Akşamları kaçamak yapmadın."] },
          { struggled: ["Akşam yemeklerinde 5 kez bütçeyi aştın."] },
          { goal: "Tabağını çek. Yavaş ye." },
          { went_well: [" "] },
        ].map((fields) =>
          withModel(() => ({ ...review(WEEKEND), ...fields })).fn
        );
        for (const fn of [refusing, invalid.fn, badKey.fn, ...texts]) {
          const reply = await post(fn, SECRET, cron);
          assertEquals([reply.status, reply.code], [503, "ai_unavailable"]);
        }
        assertEquals(await notesOf(deniz.id), before);
        assertEquals(await reviewsOf(deniz.id), []);
        assertEquals(
          (await reviewCalls(deniz.id)).slice(calls).map((c) => c.ok),
          Array(7).fill(false),
        );
      },
    );

    await t.step(
      "a user reviews their own last week, once a week",
      async () => {
        const me = await reference();
        // The plan began a month before today's real date, so last week is inside it.
        throwIf(
          (await admin.from("plans").update({ start_date: "2026-11-01" }).eq(
            "user_id",
            me.id,
          ))
            .error,
        );
        const token = await signIn(me.email);
        const today = await localDateOf(me.id);
        const thisWeek = addDays(
          today,
          -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7),
        );
        const lastWeek = addDays(thisWeek, -7);
        const model = withModel(() => review(DINNER));

        for (
          const body of [{ user_id: deniz.id }, {
            week_start: addDays(lastWeek, -7),
          }, {
            week_start: thisWeek,
          }]
        ) {
          const reply = await post(model.fn, token, body);
          assertEquals([reply.status, reply.code], [400, "invalid"]);
        }
        assertEquals(model.sent.length, 0);

        const reply = await post(model.fn, token, undefined);
        assertEquals([reply.status, reply.body], [200, { status: "ready" }]);
        assertEquals(model.sheetsTo, [thisWeek]);
        assert(
          String(model.sent[0]!.messages[0]!.content).includes(
            `{"start":"${lastWeek}","end":"${addDays(lastWeek, 6)}",`,
          ),
        );
        assertEquals((await active(me.id)).map((n) => n.key), [
          "dinner_over_budget",
        ]);

        // The second call of the week is answered without a model call.
        const again = await post(model.fn, token, {
          user_id: me.id,
          week_start: lastWeek,
        });
        assertEquals([again.status, again.body], [200, { status: "ready" }]);
        assertEquals(model.sent.length, 1);
      },
    );

    await t.step("a week before the plan began is not reviewed", async () => {
      const model = withModel(() => review(DINNER));
      const reply = await post(model.fn, SECRET, {
        user_id: deniz.id,
        week_start: "2026-12-07",
      });
      assertEquals([reply.status, reply.body], [200, { status: "ready" }]);
      assertEquals(model.sent.length, 0);
    });

    await t.step(
      "quickstart US3, step 4: the dinner pattern with its count; deleted, it does not return",
      async () => {
        const email = `review-${crypto.randomUUID()}@example.com`;
        emails.push(email);
        const id = await createReference(email, { history: true });
        const sent: Sent[] = [];
        const fn = createHandler({
          clientFor: () =>
            fakeClient((s) => {
              sent.push(s);
              return review(
                DINNER,
                DINNER_ACTION,
                WEEKEND,
                {
                  ...WEEKEND,
                  key: "prefers_grain",
                  text: "Tahılı seviyorsun.",
                },
              );
            }, "claude-sonnet-5-5"),
        });

        // The review on the story day, with the real statistics of the twelve days (stats.ts).
        const first = await post(fn, SECRET, { user_id: id, week_start: WEEK });
        assertEquals([first.status, first.body], [200, { status: "ready" }]);
        const sheet = await loadStats(id, "2026-12-28");
        assertEquals(sheet.dinner_over_budget, { count: 4, period_days: 12 });
        assertEquals(sheet.prefers_grain?.count, 11);
        const asked = String(sent[0]!.messages[0]!.content);
        assert(
          asked.includes('"dinner_over_budget":{"count":4,"period_days":12}'),
        );
        assert(!asked.includes("prefers_grain")); // an everyday group: no note
        assertEquals((await active(id)).map((n) => [n.key, n.evidence]), [
          ["action_dinner_over_budget", { count: 4, period_days: 12 }],
          ["dinner_over_budget", { count: 4, period_days: 12 }],
          ["weekend_logging_drop", sheet.weekend_logging_drop],
        ]);

        // "Hakkında bildiklerim": the user deletes the dinner pattern with their own session.
        const user = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              headers: { Authorization: `Bearer ${await signIn(email)}` },
            },
          },
        );
        const { data: deleted, error } = await user.from("dietitian_notes")
          .update({ deleted_at: new Date().toISOString() }).eq(
            "key",
            "dinner_over_budget",
          )
          .select("id");
        throwIf(error);
        assertEquals(deleted!.length, 1);

        // The next review: the model writes the pattern again; it does not come back.
        await forget(id);
        const again = await post(fn, SECRET, { user_id: id, week_start: WEEK });
        assertEquals(again.status, 200);
        assert(!statistics(sent[1]!).includes("dinner_over_budget"));
        assertEquals((await active(id)).map((n) => n.key), [
          "weekend_logging_drop",
        ]);
      },
    );

    await t.step(
      "quickstart US5, step 3: the week's review with the figures of the rules, once a week",
      async () => {
        const email = `review-${crypto.randomUUID()}@example.com`;
        emails.push(email);
        const id = await createReference(email, { history: true });
        // Board 36's texts: their numbers are figures of the week.
        const texts = {
          went_well: [
            "Kahvaltıyı hiç atlamadın.",
            "28 öğünün 23'ünde önerilen kadar yedin.",
          ],
          struggled: ["Akşam yemeklerinde 3 kez bütçeyi aştın."],
          goal: "Akşam tabağını çekmeden yemeğe başlama.",
        };
        const model = withModel(() => ({ ...review(DINNER), ...texts }));
        const reply = await post(model.fn, SECRET, {
          user_id: id,
          week_start: WEEK,
        });
        assertEquals([reply.status, reply.body], [200, { status: "ready" }]);

        // The average of the seven logged days of the fixture, 21 to 27 December.
        const week = HISTORY.filter((d) =>
          d.date >= WEEK && d.date <= "2026-12-27"
        );
        const kcal = week.flatMap((d) =>
          d.meals.flatMap((m) => m.items.map((i) => i.kcal))
        );
        const avg = roundTo(kcal.reduce((a, b) => a + b, 0) / week.length, 10);
        const rows = await reviewsOf(id);
        assertEquals(rows.length, 1);
        assertObjectMatch(rows[0]!, {
          week_start: WEEK,
          weight_change_kg: -0.6, // 91.5 kg on 21 December, 90.9 kg on 28 December
          avg_kcal: avg,
          meals_on_plan: 23, // rules.md adherence: 23 of 28 → 82%
          meals_planned: 28,
          ...texts,
        });
        assert(
          String(model.sent[0]!.messages[0]!.content).includes(
            `<week>\n{"start":"2026-12-21","end":"2026-12-27","weight_change_kg":-0.6,` +
              `"avg_kcal":${avg},"meals_on_plan":23,"meals_planned":28,"logged_days":7,` +
              `"over_budget_by_slot":{"dinner":3}}\n</week>`,
          ),
        );
        assertEquals((await active(id)).map((n) => n.key), [
          "dinner_over_budget",
        ]);

        // A second call of the same week, by cron or by the weigh-in: no model call, nothing new.
        const again = await post(model.fn, SECRET, {
          user_id: id,
          week_start: WEEK,
        });
        assertEquals([again.status, again.body], [200, { status: "ready" }]);
        assertEquals(model.sent.length, 1);
        assertEquals(await reviewsOf(id), rows);
      },
    );

    await t.step(
      "cron checks the user's consent before any model call",
      async () => {
        throwIf(
          (await admin.from("consents").insert({
            user_id: deniz.id,
            kind: "health_data",
            granted: false,
            text_version: "2026-12-17",
          })).error,
        );
        const model = withModel(() => review(DINNER));
        const reply = await post(model.fn, SECRET, cron);
        assertEquals([reply.status, reply.code], [403, "consent_required"]);
        assertEquals(model.sent.length, 0);
      },
    );
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
