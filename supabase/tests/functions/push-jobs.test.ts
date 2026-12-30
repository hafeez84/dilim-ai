// push-jobs (contracts/api.md, Scheduled jobs; FR-047, FR-083, D160 (1)) against the local stack: the handler is
// called directly (D24) with a recording push sender (D38: no real push) and a fixed clock, and is
// restricted to the users made here, so it never touches the other rows of the shared database.
// The users are deleted at the end, and their rows with them.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { recordingSender } from "../../functions/_shared/push.ts";
import {
  nudgeMessage,
  renewalMessage,
  trialEndingMessage,
} from "../../functions/_shared/templates.ts";
import { createHandler, nudgeDue, renewalDue } from "../../functions/push-jobs/handler.ts";
import { admin, createReference, removeUser } from "../fixtures/reference.ts";

const SECRET = "cron-secret-for-tests";
Deno.env.set("CRON_SECRET", SECRET);

/** The morning run: 07:00 UTC is 10:00 in Istanbul, on 10 January 2027. */
const NOW = new Date("2027-01-10T07:00:00Z");
const TODAY = "2027-01-10";

const call = (fn: (req: Request) => Promise<Response>, auth?: string) =>
  fn(
    new Request("http://localhost/functions/v1/push-jobs", {
      method: "POST",
      headers: auth ? { Authorization: `Bearer ${auth}` } : {},
    }),
  );

function throwIf(error: unknown) {
  if (error) throw error;
}

async function meal(userId: string, date: string) {
  throwIf(
    (await admin.from("meals").insert({
      user_id: userId,
      local_date: date,
      eaten_at: `${date}T13:00:00+03:00`,
      slot: "lunch",
      source: "manual",
      title: "Mercimek çorbası",
    })).error,
  );
}

async function nudged(userId: string, ...dates: string[]) {
  throwIf(
    (await admin.from("chat_messages").insert(dates.map((local_date) => ({
      user_id: userId,
      role: "assistant",
      content: "Önceki hatırlatma",
      template: "nudge",
      local_date,
    })))).error,
  );
}

async function nudgesOf(userId: string) {
  const { data, error } = await admin.from("chat_messages").select("content, local_date, action")
    .eq("user_id", userId).eq("template", "nudge").order("local_date");
  throwIf(error);
  return data!;
}

async function tokenOf(userId: string): Promise<string | null> {
  const { data, error } = await admin.from("profiles").select("expo_push_token").eq("id", userId)
    .single();
  throwIf(error);
  return data!.expo_push_token;
}

Deno.test("nudgeDue: two silent days, then every two days, weekly after three unanswered", () => {
  assertEquals(nudgeDue(TODAY, "2027-01-08", []), false); // 9th silent, today not over
  assertEquals(nudgeDue(TODAY, "2027-01-07", []), true); // 8th and 9th silent
  assertEquals(nudgeDue(TODAY, "2027-01-05", ["2027-01-09"]), false); // nudged yesterday
  assertEquals(nudgeDue(TODAY, "2027-01-05", ["2027-01-08"]), true); // two days ago
  assertEquals(nudgeDue(TODAY, "2027-01-01", ["2027-01-04", "2027-01-06", "2027-01-08"]), false);
  assertEquals(nudgeDue(TODAY, "2026-12-30", ["2027-01-01", "2027-01-03"]), true);
  assertEquals(nudgeDue(TODAY, "2026-12-28", ["2026-12-31", "2027-01-02", "2027-01-03"]), true);
  assertEquals(nudgeDue(TODAY, "2027-01-12", []), false); // a meal on a later date
});

Deno.test("renewalDue: 30 days before, then 7, each once a year; a missed run sends it later", () => {
  assertEquals(renewalDue(TODAY, "2027-02-09", []), true); // 30 days
  assertEquals(renewalDue(TODAY, "2027-02-10", []), false); // 31 days
  assertEquals(renewalDue(TODAY, "2027-02-01", []), true); // 22 days: the 30-day one was missed
  assertEquals(renewalDue(TODAY, "2027-02-01", ["2027-01-02"]), false); // sent 30 days before
  assertEquals(renewalDue(TODAY, "2027-01-17", ["2026-12-18"]), true); // 7 days: the second
  assertEquals(renewalDue(TODAY, "2027-01-15", ["2026-12-18", "2027-01-08"]), false);
  assertEquals(renewalDue(TODAY, "2027-01-14", ["2026-12-18"]), true); // 4 days, the 7-day one missed
  assertEquals(renewalDue(TODAY, "2027-02-09", ["2026-01-10", "2026-02-02"]), true); // last year's
  assertEquals(renewalDue(TODAY, "2027-01-09", []), false); // already renewed
});

Deno.test("push-jobs", async (t) => {
  const emails: string[] = [];
  const user = async (
    name: string,
    profile: Record<string, unknown> = {},
  ): Promise<string> => {
    const email = `push-jobs-${name}-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, { storyDay: false });
    throwIf(
      (await admin.from("profiles").update({
        expo_push_token: `ExponentPushToken[${name}]`,
        ...profile,
      }).eq("id", id)).error,
    );
    return id;
  };

  try {
    const silent = await user("silent");
    await meal(silent, "2027-01-07");
    const yesterday = await user("yesterday");
    await meal(yesterday, "2027-01-09");
    const off = await user("off", {
      reminders: {
        pre_meal: true,
        missed_meal: false,
        weigh_in: true,
        evening: true,
        water: false,
      },
    });
    await meal(off, "2027-01-01");
    const noToken = await user("notoken", { expo_push_token: null });
    await meal(noToken, "2027-01-07");
    const already = await user("already");
    await meal(already, "2027-01-05");
    await nudged(already, "2027-01-09");
    const weekly = await user("weekly");
    await meal(weekly, "2027-01-01");
    await nudged(weekly, "2027-01-04", "2027-01-06", "2027-01-08");
    const english = await user("english", { language: "en" });
    await meal(english, "2027-01-06");
    const german = await user("german", { language: "de", display_name: null });
    await meal(german, "2027-01-06");
    const invalid = await user("invalid");
    await meal(invalid, "2027-01-07");

    // Withdrew health-data consent: no nudge (FR-094: no health data processed after it).
    const withdrawn = await user("withdrawn");
    await meal(withdrawn, "2027-01-06");
    throwIf(
      (await admin.from("consents").insert({
        user_id: withdrawn,
        kind: "health_data",
        granted: false,
        text_version: "2026-12-17",
      })).error,
    );

    // Trials by the morning run's clock (FR-083), with the nudge switched off so that only the
    // reminder concerns them.
    const quiet = {
      reminders: {
        pre_meal: true,
        missed_meal: false,
        weigh_in: true,
        evening: true,
        water: false,
      },
    };
    const trial = async (
      name: string,
      expires_at: string,
      { profile = {}, subscription = {} }: { profile?: object; subscription?: object } = {},
    ) => {
      const id = await user(name, { ...quiet, ...profile });
      throwIf(
        (await admin.from("subscriptions").update({ expires_at, ...subscription })
          .eq("user_id", id)).error,
      );
      return id;
    };
    const inTwoDays = await trial("in-two-days", "2027-01-12T09:00:00Z");
    const endsToday = await trial("ends-today", "2027-01-10T15:00:00Z");
    const monthly = await trial("monthly", "2027-01-11T20:00:00Z", {
      profile: { language: "en" },
      subscription: { product: "dilim_ai_monthly" },
    });
    const trialNoToken = await trial("trial-notoken", "2027-01-12T09:00:00Z", {
      profile: { expo_push_token: null },
    });
    const later = await trial("later", "2027-01-13T10:00:00Z"); // three days: tomorrow
    const cancelled = await trial("cancelled", "2027-01-11T09:00:00Z", {
      subscription: { cancelled: true },
    });
    const paid = await trial("paid", "2027-01-11T09:00:00Z", {
      subscription: { status: "active" },
    });
    const reminded = await trial("reminded", "2027-01-11T09:00:00Z");
    throwIf(
      (await admin.from("chat_messages").insert({
        user_id: reminded,
        role: "assistant",
        content: "Önceki hatırlatma",
        template: "trial_ending",
        local_date: "2027-01-09",
      })).error,
    );

    // Export files: one past its seven days in a folder of these users, one in another folder.
    const file = () => new Blob(["{}"], { type: "application/json" });
    const oldExport = `${silent}/2026-12-18.json`;
    const elsewhere = `${crypto.randomUUID()}/2026-12-18.json`;
    for (const path of [oldExport, elsewhere]) {
      throwIf((await admin.storage.from("exports").upload(path, file())).error);
    }

    // Paid yearly subscriptions before their renewal (D160 (1)); monthly ones get no reminder.
    const renewal = async (name: string, expires_at: string, subscription: object = {}) =>
      await trial(name, expires_at, {
        subscription: { status: "active", product: "dilim_ai_yearly", ...subscription },
      });
    const in30 = await renewal("in30", "2027-02-09T09:00:00Z");
    const in31 = await renewal("in31", "2027-02-10T09:00:00Z");
    const in7 = await renewal("in7", "2027-01-17T09:00:00Z");
    const renewMonthly = await renewal("renew-monthly", "2027-01-17T09:00:00Z", {
      product: "dilim_ai_monthly",
    });
    const renewCancelled = await renewal("renew-cancelled", "2027-01-17T09:00:00Z", {
      cancelled: true,
    });
    throwIf(
      (await admin.from("chat_messages").insert({
        user_id: in7,
        role: "assistant",
        content: "Önceki hatırlatma",
        template: "renewal",
        local_date: "2026-12-18",
      })).error,
    );
    const renewals = [in30, in31, in7, renewMonthly, renewCancelled];

    const trials = [inTwoDays, endsToday, monthly, trialNoToken, later, cancelled, paid, reminded];
    const nudgeUsers = [silent, yesterday, off, noToken, already, weekly, english, german, invalid];
    const only = [...nudgeUsers, withdrawn, ...trials, ...renewals];
    const trialTokens = new Set(
      ["in-two-days", "ends-today", "monthly"].map((name) => `ExponentPushToken[${name}]`),
    );
    // "paid" (a trial above, now an active yearly subscription renewing tomorrow) is reminded too.
    const renewalTokens = new Set(
      ["in30", "in7", "paid"].map((name) => `ExponentPushToken[${name}]`),
    );
    const push = recordingSender(["ExponentPushToken[invalid]"]);
    const fn = createHandler({ send: push.send, now: () => NOW, only });

    await t.step("without the secret, or with a wrong one, nothing runs", async () => {
      for (const auth of [undefined, "not-the-secret"]) {
        const res = await call(fn, auth);
        assertEquals(res.status, 401);
        assertEquals((await res.json()).error.code, "unauthorized");
      }
      assertEquals(push.sent, []);
      assertEquals(await nudgesOf(silent), []);
    });

    await t.step("one nudge each for the silent users, in their language", async () => {
      const res = await call(fn, SECRET);
      assertEquals(res.status, 200);
      assertEquals(await res.json(), {
        nudges: { nudged: 5, pushed: 3, cleared: 1 },
        trial_reminders: { reminded: 4, pushed: 3, cleared: 0 },
        renewal_reminders: { reminded: 3, pushed: 3, cleared: 0 },
        exports_removed: 1,
      });

      assertEquals(
        push.sent.filter((m) => !trialTokens.has(m.to) && !renewalTokens.has(m.to))
          .map((m) => [m.to, m.body]).sort(),
        [
          ["ExponentPushToken[english]", nudgeMessage("en", "Deniz")],
          ["ExponentPushToken[german]", nudgeMessage("de", null)],
          ["ExponentPushToken[invalid]", nudgeMessage("tr", "Deniz")],
          ["ExponentPushToken[silent]", nudgeMessage("tr", "Deniz")],
        ].sort(),
      );
      assertEquals(await nudgesOf(silent), [
        { content: nudgeMessage("tr", "Deniz"), local_date: TODAY, action: "open_scan" },
      ]);
    });

    await t.step("the trial-ending reminder: once, before the first charge (FR-083)", async () => {
      const remindersOf = async (id: string) => {
        const { data, error } = await admin.from("chat_messages")
          .select("content, local_date, action").eq("user_id", id).eq("template", "trial_ending");
        throwIf(error);
        return data!;
      };
      const yearly = (endsOn: string) =>
        trialEndingMessage("tr", { endsOn, amount: 849.99, currency: "TRY" });
      assertEquals(
        yearly("2027-01-12"),
        "Denemen 12 Ocak 2027 tarihinde biter ve o gün 849,99 TL çekilir. Öncesinde iptal " +
          "edersen ücret alınmaz.",
      );
      assertEquals(await remindersOf(inTwoDays), [
        { content: yearly("2027-01-12"), local_date: TODAY, action: null },
      ]);
      assertEquals((await remindersOf(endsToday)).map((r) => r.content), [yearly("2027-01-10")]);
      const english = trialEndingMessage("en", {
        endsOn: "2027-01-11",
        amount: 149.99,
        currency: "TRY",
      });
      assertEquals((await remindersOf(monthly)).map((r) => r.content), [english]);
      assertEquals((await remindersOf(trialNoToken)).length, 1, "in the chat without a token");
      for (const id of [later, cancelled, paid]) assertEquals(await remindersOf(id), []);
      assertEquals((await remindersOf(reminded)).map((r) => r.local_date), ["2027-01-09"]);
      assertEquals(
        push.sent.filter((m) => trialTokens.has(m.to)).map((m) => [m.to, m.body]).sort(),
        [
          ["ExponentPushToken[ends-today]", yearly("2027-01-10")],
          ["ExponentPushToken[in-two-days]", yearly("2027-01-12")],
          ["ExponentPushToken[monthly]", english],
        ],
      );
    });

    await t.step("the yearly renewal reminder: 30 and 7 days before (D160 (1))", async () => {
      const remindersOf = async (id: string) => {
        const { data, error } = await admin.from("chat_messages")
          .select("content, local_date").eq("user_id", id).eq("template", "renewal")
          .order("local_date");
        throwIf(error);
        return data!;
      };
      const text = (renewsOn: string) =>
        renewalMessage("tr", { renewsOn, amount: 849.99, currency: "TRY", refundDays: 30 });
      assertEquals(await remindersOf(in30), [{ content: text("2027-02-09"), local_date: TODAY }]);
      assertEquals((await remindersOf(in7)).map((r) => r.local_date), ["2026-12-18", TODAY]);
      for (const id of [in31, renewMonthly, renewCancelled]) {
        assertEquals(await remindersOf(id), []);
      }
      assertEquals(
        push.sent.filter((m) => renewalTokens.has(m.to)).map((m) => [m.to, m.body]).sort(),
        [
          ["ExponentPushToken[in30]", text("2027-02-09")],
          ["ExponentPushToken[in7]", text("2027-01-17")],
          ["ExponentPushToken[paid]", text("2027-01-11")],
        ],
      );
    });

    await t.step("consent withdrawn: no nudge", async () => {
      assertEquals(await nudgesOf(withdrawn), []);
    });

    await t.step("export files past their seven days are removed, only these users'", async () => {
      assert((await admin.storage.from("exports").download(oldExport)).error, "removed");
      assertEquals((await admin.storage.from("exports").download(elsewhere)).error, null);
      await admin.storage.from("exports").remove([elsewhere]);
    });

    await t.step("no push token: the nudge is in the chat only (FR-041)", async () => {
      assertEquals(await nudgesOf(noToken), [
        { content: nudgeMessage("tr", "Deniz"), local_date: TODAY, action: "open_scan" },
      ]);
      assert(!push.sent.some((m) => m.to.includes("notoken")));
    });

    await t.step("logged yesterday, reminder off, nudged yesterday, weekly: nothing", async () => {
      assertEquals(await nudgesOf(yesterday), []);
      assertEquals(await nudgesOf(off), []);
      assertEquals((await nudgesOf(already)).map((n) => n.local_date), ["2027-01-09"]);
      assertEquals((await nudgesOf(weekly)).length, 3);
    });

    await t.step("a token the service reports invalid is cleared; the others stay", async () => {
      assertEquals(await tokenOf(invalid), null);
      assertEquals(await tokenOf(silent), "ExponentPushToken[silent]");
      assertEquals((await nudgesOf(invalid)).length, 1);
    });

    await t.step("a second run the same day sends nothing more", async () => {
      const before = push.sent.length;
      const res = await call(fn, SECRET);
      assertEquals(await res.json(), {
        nudges: { nudged: 0, pushed: 0, cleared: 0 },
        trial_reminders: { reminded: 0, pushed: 0, cleared: 0 },
        renewal_reminders: { reminded: 0, pushed: 0, cleared: 0 },
        exports_removed: 0,
      });
      assertEquals(push.sent.length, before);
      assertEquals((await nudgesOf(silent)).length, 1);
    });

    await t.step("two days later the silent user gets the second nudge", async () => {
      const later = createHandler({
        send: push.send,
        now: () => new Date("2027-01-12T07:00:00Z"),
        only: [silent],
      });
      const res = await call(later, SECRET);
      assertEquals((await res.json()).nudges, { nudged: 1, pushed: 1, cleared: 0 });
      assertEquals((await nudgesOf(silent)).map((n) => n.local_date), [TODAY, "2027-01-12"]);
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
