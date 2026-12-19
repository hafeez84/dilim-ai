// guard.ts against the local stack (supabase start), with real users and rows:
//
//   deno test -A _shared/guard.test.ts
//
// Reads SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or `supabase status` when
// they are not set. The users created here are deleted at the end, and their rows with them.

import { assert, assertEquals } from "@std/assert";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { config } from "./config.ts";
import {
  admin,
  checkBeforeAi,
  checkConsent,
  checkDailyCap,
  checkSubscription,
  handle,
  hasSecret,
  HttpError,
  json,
  localDateOf,
  userFromRequest,
} from "./guard.ts";

const NEEDED = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
if (NEEDED.some((name) => !Deno.env.get(name))) {
  const out = new Deno.Command("supabase", {
    args: ["status", "-o", "json"],
    cwd: new URL(".", import.meta.url).pathname,
    stderr: "null",
  }).outputSync();
  if (!out.success) throw new Error("local stack not running: run `supabase start`");
  const status = JSON.parse(new TextDecoder().decode(out.stdout));
  Deno.env.set("SUPABASE_URL", status.API_URL);
  Deno.env.set("SUPABASE_ANON_KEY", status.ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", status.SERVICE_ROLE_KEY);
}
Deno.env.set("CRON_SECRET", "cron-secret-for-tests");
Deno.env.set("STORE_WEBHOOK_SECRET", "webhook-secret-for-tests");

const db = admin();
const users: string[] = [];

/** A new user signed in with the six-digit e-mail code, as the app does. */
async function signedIn(): Promise<{ id: string; token: string }> {
  const email = `guard-${crypto.randomUUID()}@example.com`;
  const created = await db.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  users.push(created.data.user.id);
  const link = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const session = await client.auth.verifyOtp({
    email,
    token: link.data.properties.email_otp,
    type: "email",
  });
  if (session.error || !session.data.session) throw session.error;
  return { id: created.data.user.id, token: session.data.session.access_token };
}

async function insert(table: string, rows: object | object[]) {
  const { error } = await db.from(table).insert(rows);
  if (error) throw error;
}

/** "ok", or the code of the HttpError the check threw. */
async function outcome(check: Promise<unknown>): Promise<string> {
  try {
    await check;
    return "ok";
  } catch (err) {
    if (err instanceof HttpError) return err.code;
    throw err;
  }
}

const post = (headers: Record<string, string>, body?: string) =>
  new Request("http://localhost/fn", { method: "POST", headers, body });

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

Deno.test("json: a body with its content type; no body, no content type", async () => {
  const ok = json({ ok: true });
  assertEquals(ok.headers.get("Content-Type"), "application/json");
  assertEquals(await ok.json(), { ok: true });
  const empty = json(undefined, 204);
  assertEquals(empty.status, 204);
  assertEquals(empty.headers.get("Content-Type"), null);
  assertEquals(empty.headers.get("Access-Control-Allow-Origin"), "*");
  assertEquals(await empty.text(), "");
});

Deno.test("guard", async (t) => {
  const a = await signedIn();
  const now = new Date("2026-12-28T12:00:00Z");
  const hours = (n: number) => new Date(now.getTime() + n * 3_600_000).toISOString();

  try {
    await t.step("the user comes from the session token", async () => {
      assertEquals(await userFromRequest(post(bearer(a.token))), a.id);
      assertEquals(await outcome(userFromRequest(post({}))), "unauthorized");
      assertEquals(await outcome(userFromRequest(post(bearer("not-a-jwt")))), "unauthorized");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      assertEquals(await outcome(userFromRequest(post(bearer(anonKey)))), "unauthorized");
    });

    await t.step("consent: the newest health_data row decides", async () => {
      assertEquals(await outcome(checkConsent(a.id)), "consent_required");
      const consent = { user_id: a.id, kind: "health_data", text_version: "2026-12-17" };
      await insert("consents", { ...consent, kind: "terms", granted: true });
      assertEquals(await outcome(checkConsent(a.id)), "consent_required");
      await insert("consents", { ...consent, granted: true });
      assertEquals(await outcome(checkConsent(a.id)), "ok");
      await insert("consents", { ...consent, granted: false }); // withdrawn
      assertEquals(await outcome(checkConsent(a.id)), "consent_required");
      await insert("consents", { ...consent, granted: true });
      assertEquals(await outcome(checkConsent(a.id)), "ok");
    });

    await t.step("subscription: trial, cancelled, expired and the 72-hour grace", async () => {
      const check = () => outcome(checkSubscription(a.id, now));
      const set = async (row: object) => {
        const { error } = await db.from("subscriptions").upsert({
          user_id: a.id,
          status: "active",
          expires_at: null,
          cancelled: false,
          verified_at: null,
          ...row,
        });
        if (error) throw error;
      };
      const grace = config.subscriptionGraceHours * 3_600_000;
      assertEquals(config.subscriptionGraceHours, 72);

      assertEquals(await check(), "subscription_required", "no row");
      await set({ status: "none" });
      assertEquals(await check(), "subscription_required", "none");
      await set({ status: "trial", expires_at: hours(24), verified_at: hours(-1) });
      assertEquals(await check(), "ok", "trial running");
      await set({
        status: "trial",
        cancelled: true,
        expires_at: hours(-1),
        verified_at: hours(-100),
      });
      assertEquals(await check(), "subscription_required", "trial over, renewal off");
      await set({ cancelled: true, expires_at: hours(24 * 20), verified_at: hours(-1) });
      assertEquals(await check(), "ok", "cancelled, period still running");
      await set({ cancelled: true, expires_at: hours(-1), verified_at: hours(-100) });
      assertEquals(await check(), "subscription_required", "cancelled, period over: no grace");
      await set({ status: "expired", expires_at: hours(24), verified_at: hours(-1) });
      assertEquals(await check(), "subscription_required", "the store confirmed the end");

      // Renewal on, the period over, and the store has not confirmed the renewal or the end:
      // FR-166 keeps access for 72 hours from the later of the period's end and verified_at.
      const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
      await set({ expires_at: ago(grace - 1), verified_at: hours(-24 * 30) });
      assertEquals(await check(), "ok", "1 ms inside the grace");
      await set({ status: "trial", expires_at: ago(grace - 1), verified_at: hours(-24 * 7) });
      assertEquals(await check(), "ok", "a trial that converts: the charge not confirmed yet");
      await set({ expires_at: ago(grace), verified_at: hours(-24 * 30) });
      assertEquals(await check(), "subscription_required", "grace over at exactly 72 hours");
      await set({ expires_at: ago(grace + 60_000), verified_at: null });
      assertEquals(await check(), "subscription_required", "a minute after the grace");
      await set({ expires_at: hours(-100), verified_at: ago(grace - 1) });
      assertEquals(await check(), "ok", "the store answered after the period's end");
      await set({ expires_at: null, verified_at: hours(-71) });
      assertEquals(await check(), "ok", "no expiry known, verified 71 hours ago");
      await set({ expires_at: null, verified_at: hours(-72) });
      assertEquals(await check(), "subscription_required", "no expiry known, verified 72 h ago");
      await set({ expires_at: hours(24), verified_at: null });
      assertEquals(await check(), "ok", "never verified, period running");

      // FR-185: a claim ends the paid features; a rejected one does not.
      await set({ expires_at: hours(24 * 300) });
      const claim = { user_id: a.id, started_on: "2026-12-17", amount: 849.99, currency: "TRY" };
      await insert("guarantee_claims", claim);
      assertEquals(await check(), "subscription_required", "claimed");
      await db.from("guarantee_claims").update({ status: "rejected", resolved_at: hours(0) })
        .eq("user_id", a.id);
      assertEquals(await check(), "ok", "claim rejected");
      await db.from("guarantee_claims").delete().eq("user_id", a.id);
    });

    await t.step(
      "daily cap: the route's calls of the last 24 hours, at exactly the cap",
      async () => {
        const cap = config.dailyCaps.label!;
        const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();
        const call = {
          user_id: a.id,
          route: "label",
          model: "claude-haiku-5-5",
          latency_ms: 1,
          ok: true,
          local_date: "2026-12-28",
        };
        await insert("ai_calls", Array.from({ length: cap - 1 }, () => call));
        await insert("ai_calls", { ...call, created_at: hoursAgo(25) }); // outside the window
        await insert("ai_calls", [
          { ...call, route: "plate" },
          { ...call, user_id: (await signedIn()).id },
        ]);
        assertEquals(await outcome(checkDailyCap(a.id, "label")), "ok", "cap - 1");
        // The slot is taken before the call: the next check sees the cap reached.
        const limited = await checkDailyCap(a.id, "label").catch((err) => err);
        assertEquals(limited.code, "daily_limit");
        assertEquals(limited.extra, { limit: cap }, "the error names the cap (board 90)");
        assertEquals(await outcome(checkDailyCap(a.id, "plate")), "ok", "other route");
        assertEquals(await outcome(checkDailyCap(a.id, "label", 1000)), "ok", "another cap");
      },
    );

    await t.step("daily cap: a changed time zone does not give a new day (D101)", async () => {
      const b = await signedIn();
      await insert("profiles", {
        id: b.id,
        sex: "male",
        birth_date: "1996-03-14",
        height_cm: 178,
        workouts: "0-2",
        goal: "lose",
        target_weight_kg: 80.0,
        timezone: "Pacific/Kiritimati",
      });
      const cap = config.dailyCaps.chat!;
      const results = await Promise.all(
        Array.from({ length: cap + 20 }, () => outcome(checkDailyCap(b.id, "chat"))),
      );
      assertEquals(results.filter((r) => r === "ok").length, cap, "parallel calls pass the cap");
      await db.from("profiles").update({ timezone: "Pacific/Pago_Pago" }).eq("id", b.id);
      assertEquals(await outcome(checkDailyCap(b.id, "chat")), "daily_limit");
    });

    await t.step(
      "a user without a subscription has 3 plate calls until the free advice",
      async () => {
        const b = await signedIn();
        await insert("consents", {
          user_id: b.id,
          kind: "health_data",
          granted: true,
          text_version: "2026-12-17",
        });
        await insert("profiles", {
          id: b.id,
          sex: "male",
          birth_date: "1996-03-14",
          height_cm: 178,
          workouts: "0-2",
          goal: "lose",
          target_weight_kg: 80.0,
        });
        const check = () => outcome(checkBeforeAi(b.id, "plate", "2026-12-28"));
        for (let i = 0; i < config.freePlateCalls; i++) assertEquals(await check(), "ok");
        assertEquals(await check(), "daily_limit");
        assertEquals(
          await outcome(checkBeforeAi(b.id, "text", "2026-12-28")),
          "subscription_required",
        );
      },
    );

    await t.step("the checks run in the order of api.md", async () => {
      const b = await signedIn();
      const check = () => outcome(checkBeforeAi(b.id, "label", "2026-12-28"));
      assertEquals(await check(), "consent_required");
      await insert("consents", {
        user_id: b.id,
        kind: "health_data",
        granted: true,
        text_version: "2026-12-17",
      });
      assertEquals(await check(), "subscription_required");
      await insert("subscriptions", {
        user_id: b.id,
        status: "trial",
        expires_at: hours(24 * 365),
      });
      assertEquals(await check(), "ok");
      const call = { user_id: b.id, route: "label", model: "m", latency_ms: 1, ok: true };
      const cap = config.dailyCaps.label!;
      await insert(
        "ai_calls",
        Array.from({ length: cap }, () => ({ ...call, local_date: "2026-12-28" })),
      );
      assertEquals(await check(), "daily_limit");
    });

    await t.step("the local date comes from profiles.timezone and the server's clock", async () => {
      const late = new Date("2026-12-17T22:30:00Z");
      assertEquals(await localDateOf(a.id, late), "2026-12-18", "no profile: Europe/Istanbul");
      await insert("profiles", {
        id: a.id,
        sex: "male",
        birth_date: "1996-03-14",
        height_cm: 178,
        workouts: "0-2",
        goal: "lose",
        target_weight_kg: 80.0,
        timezone: "America/New_York",
      });
      assertEquals(await localDateOf(a.id, late), "2026-12-17");
      await db.from("profiles").update({ timezone: "Mars/Olympus" }).eq("id", a.id);
      assertEquals(await localDateOf(a.id, late), "2026-12-18", "unknown zone: Europe/Istanbul");
    });

    await t.step("secrets are compared in constant time", async () => {
      assert(await hasSecret(post(bearer("cron-secret-for-tests")), "CRON_SECRET"));
      assert(!(await hasSecret(post(bearer("cron-secret-for-test")), "CRON_SECRET")));
      assert(!(await hasSecret(post(bearer("cron-secret-for-tests")), "STORE_WEBHOOK_SECRET")));
      assert(!(await hasSecret(post({}), "CRON_SECRET")));
    });

    await t.step("handle: CORS, errors, body and checks", async () => {
      const Body = z.object({ weight_kg: z.number() });
      const seen: unknown[] = [];
      const fn = handle({ auth: "user", body: Body, ai: "text" }, (ctx) => {
        seen.push({ userId: ctx.userId, localDate: ctx.localDate, body: ctx.body });
        return Promise.resolve(json({ ok: true }));
      });
      const errorOf = async (res: Response) => ({
        status: res.status,
        ...(await res.json()).error,
      });

      const preflight = await fn(new Request("http://localhost/fn", { method: "OPTIONS" }));
      assertEquals(preflight.status, 200);
      assertEquals(preflight.headers.get("Access-Control-Allow-Origin"), "*");
      assert(preflight.headers.get("Access-Control-Allow-Headers")?.includes("authorization"));
      await preflight.body?.cancel();

      const anonymous = await fn(post({}, "{}"));
      assertEquals(anonymous.headers.get("Access-Control-Allow-Origin"), "*");
      assertEquals(await errorOf(anonymous), {
        status: 401,
        code: "unauthorized",
        message: "no session token",
      });
      assertEquals((await errorOf(await fn(post(bearer(a.token), "{]")))).code, "invalid");
      const wrong = await errorOf(await fn(post(bearer(a.token), '{"weight_kg":"90"}')));
      assertEquals([wrong.status, wrong.code], [400, "invalid"]);

      // a has consent, a trial for a year from the real clock and no text calls: it runs.
      await db.from("profiles").update({ timezone: "Europe/Istanbul" }).eq("id", a.id);
      const year = new Date(Date.now() + 365 * 24 * 3_600_000).toISOString();
      await db.from("subscriptions").update({ status: "trial", expires_at: year }).eq(
        "user_id",
        a.id,
      );
      const ok = await fn(post(bearer(a.token), '{"weight_kg":90.9}'));
      assertEquals([ok.status, await ok.json()], [200, { ok: true }]);
      assertEquals(seen.length, 1);
      const today = await localDateOf(a.id);
      assertEquals(seen[0], { userId: a.id, localDate: today, body: { weight_kg: 90.9 } });

      const c = await signedIn();
      const noConsent = await errorOf(await fn(post(bearer(c.token), '{"weight_kg":90.9}')));
      assertEquals([noConsent.status, noConsent.code], [403, "consent_required"]);

      const throwing = handle({ auth: "user", body: z.null() }, (ctx) => {
        if (ctx.userId) {
          throw new HttpError("no_changes_left", "3 of 3 used", { renews_on: "2027-01-04" });
        }
        return Promise.resolve(json(undefined, 204));
      });
      assertEquals(await errorOf(await throwing(post(bearer(a.token)))), {
        status: 409,
        code: "no_changes_left",
        message: "3 of 3 used",
        renews_on: "2027-01-04",
      });

      const crashing = handle({ auth: "user", body: z.null() }, () => {
        throw new Error("password=hunter2");
      });
      const crash = await crashing(post(bearer(a.token)));
      const text = await crash.text();
      assertEquals(crash.status, 500);
      assert(!text.includes("hunter2"), text);
    });

    await t.step("handle: cron, webhook and user-or-cron callers", async () => {
      const callers: unknown[] = [];
      const record = (ctx: { userId: string | null }) => {
        callers.push(ctx.userId);
        return Promise.resolve(json(undefined, 204));
      };
      const cron = handle({ auth: "cron", body: z.null() }, record);
      const webhook = handle({ auth: "webhook", body: z.object({ event: z.string() }) }, record);
      const either = handle({ auth: "user_or_cron", body: z.null() }, record);

      assertEquals((await cron(post(bearer("cron-secret-for-tests")))).status, 204);
      assertEquals((await cron(post(bearer(a.token)))).status, 401);
      assertEquals((await cron(post(bearer("webhook-secret-for-tests")))).status, 401);
      const hook = await webhook(post(bearer("webhook-secret-for-tests"), '{"event":"RENEWAL"}'));
      assertEquals(hook.status, 204);
      assertEquals((await webhook(post(bearer("cron-secret-for-tests"), "{}"))).status, 401);
      assertEquals((await either(post(bearer("cron-secret-for-tests")))).status, 204);
      assertEquals((await either(post(bearer(a.token)))).status, 204);
      assertEquals((await either(post({}))).status, 401);
      assertEquals(callers, [null, null, null, a.id]);
    });

    await t.step(
      "a missing or empty secret: no request is cron or the webhook, users still pass",
      async () => {
        const callers: unknown[] = [];
        const record = (ctx: { userId: string | null }) => {
          callers.push(ctx.userId);
          return Promise.resolve(json(undefined, 204));
        };
        const cron = handle({ auth: "cron", body: z.null() }, record);
        const webhook = handle({ auth: "webhook", body: z.null() }, record);
        const either = handle({ auth: "user_or_cron", body: z.null() }, record);
        const errorOf = async (res: Response) => ({
          status: res.status,
          code: (await res.json()).error.code,
        });
        const unauthorized = { status: 401, code: "unauthorized" };
        try {
          for (const value of [undefined, ""]) {
            for (const name of ["CRON_SECRET", "STORE_WEBHOOK_SECRET"]) {
              if (value === undefined) Deno.env.delete(name);
              else Deno.env.set(name, value);
            }
            for (const token of ["", "cron-secret-for-tests", "anything"]) {
              assert(!(await hasSecret(post(bearer(token)), "CRON_SECRET")), `${value} ${token}`);
              assert(!(await hasSecret(post(bearer(token)), "STORE_WEBHOOK_SECRET")));
              assertEquals(await errorOf(await cron(post(bearer(token)))), unauthorized);
              assertEquals(await errorOf(await webhook(post(bearer(token)))), unauthorized);
              assertEquals(await errorOf(await either(post(bearer(token)))), unauthorized);
            }
            assertEquals(await errorOf(await cron(post({}))), unauthorized);
            assertEquals(await errorOf(await either(post({}))), unauthorized);
            assertEquals((await either(post(bearer(a.token)))).status, 204, "the user's session");
          }
          assertEquals(callers, [a.id, a.id]);
        } finally {
          Deno.env.set("CRON_SECRET", "cron-secret-for-tests");
          Deno.env.set("STORE_WEBHOOK_SECRET", "webhook-secret-for-tests");
        }
      },
    );
  } finally {
    for (const id of users) await db.auth.admin.deleteUser(id);
  }
});
