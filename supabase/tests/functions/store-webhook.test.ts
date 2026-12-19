// store-webhook (contracts/api.md, `POST store-webhook`; research.md section 8) against the local
// stack: the handler is called directly (D24) with RevenueCat's webhook payloads as its
// documentation shows them (integrations/webhooks/event-types-and-fields, read 2026-12-18); no
// test reaches RevenueCat. The users are deleted at the end, and their rows with them.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/store-webhook.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { handler } from "../../functions/store-webhook/handler.ts";
import { admin, createReference, removeUser } from "../fixtures/reference.ts";

const SECRET = "webhook-secret-for-tests";
Deno.env.set("STORE_WEBHOOK_SECRET", SECRET);

const T0 = Date.parse("2027-01-04T10:00:00Z"); // the trial starts
const DAY = 86_400_000;

/** A RevenueCat event of `type` for `user`, shaped like the documentation's samples. */
function event(
  user: string,
  type: string,
  change: Record<string, unknown> = {},
) {
  return {
    api_version: "1.0",
    event: {
      id: crypto.randomUUID(),
      type,
      app_id: "app1234567890",
      app_user_id: user,
      original_app_user_id: user,
      aliases: [user],
      product_id: "dilim_ai_yearly",
      entitlement_ids: ["premium"],
      period_type: "NORMAL",
      purchased_at_ms: T0,
      expiration_at_ms: T0 + 7 * DAY,
      event_timestamp_ms: T0,
      environment: "SANDBOX",
      store: "APP_STORE",
      country_code: "TR",
      currency: "TRY",
      price: 0,
      price_in_purchased_currency: 0,
      transaction_id: "170000869511114",
      original_transaction_id: "170000869511114",
      ...change,
    },
  };
}

async function send(body: unknown, secret: string | null = SECRET) {
  const res = await handler(
    new Request("http://localhost/functions/v1/store-webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret === null ? {} : { Authorization: `Bearer ${secret}` }),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, body: await res.json() };
}

async function subscriptionOf(userId: string) {
  const { data, error } = await admin.from("subscriptions")
    .select(
      "status, product, expires_at, cancelled, started_at, first_amount, currency, verified_at",
    )
    .eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

const iso = (ms: number) => new Date(ms).toISOString().replace(".000Z", "+00:00");

Deno.test("store-webhook", async (t) => {
  const email = `store-webhook-${crypto.randomUUID()}@example.com`;
  const user = await createReference(email, {
    storyDay: false,
    subscription: "none",
  });
  // The id the store knows the user by (0015): secret, unlike the user's id (D107).
  const found = await admin.from("purchase_ids").select("purchase_id").eq("user_id", user).single();
  if (found.error) throw found.error;
  const pid: string = found.data.purchase_id;
  try {
    await t.step(
      "an event naming a user's plain id, which other users can see, writes nothing (D107)",
      async () => {
        for (const type of ["INITIAL_PURCHASE", "CANCELLATION", "EXPIRATION"]) {
          const res = await send(event(user, type, { aliases: [user] }));
          assertEquals(res, {
            status: 200,
            body: { result: "ignored", reason: "unknown user" },
          }, type);
        }
        assertEquals(await subscriptionOf(user), null);
      },
    );

    await t.step(
      "a wrong or missing secret is refused and writes nothing",
      async () => {
        for (
          const secret of [null, "not-the-secret", "cron-secret-for-tests"]
        ) {
          const res = await send(
            event(pid, "INITIAL_PURCHASE", { period_type: "TRIAL" }),
            secret,
          );
          assertEquals(res.status, 401);
          assertEquals(res.body.error.code, "unauthorized");
        }
        assertEquals(await subscriptionOf(user), null);
      },
    );

    await t.step(
      "the trial: status trial, started_at set, no payment yet",
      async () => {
        const res = await send(
          event(pid, "INITIAL_PURCHASE", { period_type: "TRIAL" }),
        );
        assertEquals(res, { status: 200, body: { result: "applied" } });
        assertEquals(await subscriptionOf(user), {
          status: "trial",
          product: "dilim_ai_yearly",
          expires_at: iso(T0 + 7 * DAY),
          cancelled: false,
          started_at: iso(T0),
          first_amount: null,
          currency: null,
          verified_at: iso(T0),
        });
      },
    );

    await t.step(
      "the trial converts: active, the first payment is kept",
      async () => {
        const renewal = event(pid, "RENEWAL", {
          is_trial_conversion: true,
          purchased_at_ms: T0 + 7 * DAY,
          expiration_at_ms: T0 + 372 * DAY,
          event_timestamp_ms: T0 + 7 * DAY,
          price: 27.5,
          price_in_purchased_currency: 849.99,
        });
        assertEquals((await send(renewal)).body, { result: "applied" });
        const row = await subscriptionOf(user);
        assertEquals(row?.status, "active");
        assertEquals(row?.expires_at, iso(T0 + 372 * DAY));
        assertEquals([row?.first_amount, row?.currency], [849.99, "TRY"]);
        assertEquals(
          row?.started_at,
          iso(T0),
          "day 1 of the guarantee does not move",
        );
      },
    );

    await t.step(
      "a later renewal moves the period, not the first payment",
      async () => {
        const renewal = event(pid, "RENEWAL", {
          purchased_at_ms: T0 + 372 * DAY,
          expiration_at_ms: T0 + 737 * DAY,
          event_timestamp_ms: T0 + 372 * DAY,
          price_in_purchased_currency: 999.99,
        });
        await send(renewal);
        const row = await subscriptionOf(user);
        assertEquals([row?.status, row?.expires_at], [
          "active",
          iso(T0 + 737 * DAY),
        ]);
        assertEquals([row?.first_amount, row?.started_at], [849.99, iso(T0)]);
      },
    );

    await t.step(
      "cancellation keeps the period, uncancellation turns renewal back on",
      async () => {
        const at = T0 + 400 * DAY;
        const common = {
          expiration_at_ms: T0 + 737 * DAY,
          purchased_at_ms: T0 + 372 * DAY,
        };
        await send(event(pid, "CANCELLATION", {
          ...common,
          cancel_reason: "UNSUBSCRIBE",
          event_timestamp_ms: at,
        }));
        let row = await subscriptionOf(user);
        assertEquals([row?.status, row?.cancelled, row?.expires_at], [
          "active",
          true,
          iso(T0 + 737 * DAY),
        ]);
        await send(
          event(pid, "UNCANCELLATION", {
            ...common,
            event_timestamp_ms: at + 1000,
          }),
        );
        row = await subscriptionOf(user);
        assertEquals([row?.status, row?.cancelled, row?.verified_at], [
          "active",
          false,
          iso(at + 1000),
        ]);
      },
    );

    await t.step(
      "an event older than the last one applied is ignored",
      async () => {
        const before = await subscriptionOf(user);
        const stale = event(pid, "CANCELLATION", {
          event_timestamp_ms: T0 + 1 * DAY,
        });
        assertEquals((await send(stale)).body, {
          result: "ignored",
          reason: "stale",
        });
        assertEquals(await subscriptionOf(user), before);
      },
    );

    await t.step(
      "a billing issue keeps access through the store's grace period",
      async () => {
        const at = T0 + 737 * DAY;
        await send(event(pid, "BILLING_ISSUE", {
          expiration_at_ms: at,
          grace_period_expiration_at_ms: at + 16 * DAY,
          event_timestamp_ms: at,
        }));
        const row = await subscriptionOf(user);
        assertEquals([row?.status, row?.expires_at], [
          "active",
          iso(at + 16 * DAY),
        ]);
      },
    );

    await t.step("expiration: status expired", async () => {
      const at = T0 + 753 * DAY;
      await send(event(pid, "EXPIRATION", {
        expiration_at_ms: at,
        expiration_reason: "BILLING_ERROR",
        event_timestamp_ms: at,
      }));
      const row = await subscriptionOf(user);
      assertEquals([row?.status, row?.expires_at, row?.first_amount], [
        "expired",
        iso(at),
        849.99,
      ]);
    });

    await t.step(
      "events that do not change a subscription are answered and ignored",
      async () => {
        const before = await subscriptionOf(user);
        for (
          const type of [
            "TEST",
            "TRANSFER",
            "PRODUCT_CHANGE",
            "NON_RENEWING_PURCHASE",
          ]
        ) {
          const res = await send(
            event(pid, type, { event_timestamp_ms: T0 + 800 * DAY }),
          );
          assertEquals(res, {
            status: 200,
            body: { result: "ignored", reason: "event type" },
          }, type);
        }
        assertEquals(await subscriptionOf(user), before);
      },
    );

    await t.step(
      "an unknown or anonymous user is answered and ignored",
      async () => {
        for (
          const id of [
            crypto.randomUUID(),
            "$RCAnonymousID:8069238d6049ce87cc529853916d624c",
          ]
        ) {
          const res = await send(
            event(id, "INITIAL_PURCHASE", { aliases: [id] }),
          );
          assertEquals(res, {
            status: 200,
            body: { result: "ignored", reason: "unknown user" },
          });
        }
      },
    );

    await t.step(
      "a new purchase after a guarantee claim is applied and logged for a refund by hand",
      async () => {
        const claim = { user_id: user, started_on: "2027-01-04", amount: 849.99, currency: "TRY" };
        const inserted = await admin.from("guarantee_claims").insert(claim);
        if (inserted.error) throw inserted.error;
        const warnings: string[] = [];
        const warn = console.warn;
        console.warn = (...args: unknown[]) => warnings.push(args.join(" "));
        try {
          const at = T0 + 900 * DAY;
          const renewal = event(pid, "RENEWAL", {
            event_timestamp_ms: at,
            purchased_at_ms: at,
            expiration_at_ms: at + 365 * DAY,
            price_in_purchased_currency: 849.99,
          });
          assertEquals((await send(renewal)).body, { result: "applied" });
          const cancel = event(pid, "CANCELLATION", { event_timestamp_ms: at + 1000 });
          assertEquals((await send(cancel)).body, { result: "applied" });
        } finally {
          console.warn = warn;
          await admin.from("guarantee_claims").delete().eq("user_id", user);
        }
        assertEquals(warnings.length, 1, "the renewal only, not the cancellation");
        assert(warnings[0]!.includes(user), warnings[0]);
        assert(warnings[0]!.includes("refund by hand"), warnings[0]);
      },
    );

    await t.step(
      "a purchase without a trial sets started_at and the payment at once",
      async () => {
        await admin.from("subscriptions").delete().eq("user_id", user);
        const anonymous = "$RCAnonymousID:87c6049c58069238dce29853916d624c";
        const purchase = event(anonymous, "INITIAL_PURCHASE", {
          aliases: [anonymous, pid], // bought before logIn; the alias is the account
          product_id: "dilim_ai_monthly",
          expiration_at_ms: T0 + 31 * DAY,
          price_in_purchased_currency: 149.99,
        });
        assertEquals((await send(purchase)).body, { result: "applied" });
        const row = await subscriptionOf(user);
        assertEquals(row, {
          status: "active",
          product: "dilim_ai_monthly",
          expires_at: iso(T0 + 31 * DAY),
          cancelled: false,
          started_at: iso(T0),
          first_amount: 149.99,
          currency: "TRY",
          verified_at: iso(T0),
        });
      },
    );

    await t.step("a body that is not an event is invalid", async () => {
      assertEquals((await send({ event: { type: "RENEWAL" } })).status, 400);
      assertEquals((await send({ hello: "world" })).status, 400);
    });
  } finally {
    await removeUser(email);
  }
});
