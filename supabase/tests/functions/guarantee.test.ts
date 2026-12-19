// The result guarantee's claim (contracts/api.md, `POST account` with `guarantee-claim`; FR-183 to
// FR-185; rules.ts `guarantee`) against the local stack: the handler is called directly with real
// sessions (D24), for users of the reference fixture whose guarantee period reaches day 30 today
// by the real clock (option `guarantee`), with a mail sender that records instead of sending.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/guarantee.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { checkBeforeAi, HttpError, localDateOf } from "../../functions/_shared/guard.ts";
import { addDays } from "../../functions/_shared/rules.ts";
import { createHandler, type Mail } from "../../functions/account/handler.ts";
import {
  admin,
  createReference,
  type GuaranteeState,
  removeUser,
  signIn,
} from "../fixtures/reference.ts";

const PUBLISHER = "destek@example.com";
const sent: Mail[] = [];
const fn = createHandler({
  mail: (mail) => {
    sent.push(mail);
    return Promise.resolve(true);
  },
  supportEmail: PUBLISHER,
});

async function claim(token: string) {
  const res = await fn(
    new Request("http://localhost/functions/v1/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: "guarantee-claim" }),
    }),
  );
  return { status: res.status, body: await res.json() };
}

async function claimsOf(userId: string) {
  const { data, error } = await admin.from("guarantee_claims").select("*").eq(
    "user_id",
    userId,
  );
  if (error) throw error;
  return data;
}

Deno.test("guarantee claim", async (t) => {
  const emails: string[] = [];
  const user = async (guarantee?: GuaranteeState) => {
    const email = `guarantee-${guarantee ?? "running"}-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, guarantee ? { guarantee } : {});
    return { id, token: await signIn(email) };
  };

  try {
    const claimable = await user("claimable");
    const today = await localDateOf(claimable.id);

    await t.step(
      "claimable: the claim is written, the publisher told, 202",
      async () => {
        const res = await claim(claimable.token);
        assertEquals(res.status, 202);
        const row = (await claimsOf(claimable.id))[0];
        assertEquals(res.body.claim.id, row.id);
        assertEquals(
          [
            row.started_on,
            row.amount,
            row.currency,
            row.status,
            row.resolved_at,
          ],
          [addDays(today, -29), 849.99, "TRY", "requested", null],
        );
        assertEquals(sent.length, 1);
        assertEquals(sent[0]!.to, PUBLISHER);
        assert(
          sent[0]!.text.includes(claimable.id),
          "the claim names the account",
        );
        assert(sent[0]!.text.includes("849.99 TRY"), "and the amount");
      },
    );

    await t.step(
      "records made today for past days do not count (D101): no claim on backdated rows",
      async () => {
        const faker = await user("claimable");
        // What a user can do through the table API: the same rows, all written just now.
        const now = new Date().toISOString();
        for (const table of ["meals", "weigh_ins"]) {
          const { error } = await admin.from(table).update({ created_at: now }).eq(
            "user_id",
            faker.id,
          );
          if (error) throw error;
        }
        const res = await claim(faker.token);
        assertEquals(res.status, 400);
        assertEquals((await claimsOf(faker.id)).length, 0);
      },
    );

    await t.step(
      "a second claim returns the first and writes nothing",
      async () => {
        const first = await claimsOf(claimable.id);
        const res = await claim(claimable.token);
        assertEquals(res.status, 202);
        assertEquals(res.body.claim.id, first[0].id);
        assertEquals(await claimsOf(claimable.id), first);
        assertEquals(sent.length, 1, "the publisher is told once");
      },
    );

    await t.step(
      "the claim ends access to the paid features (FR-185)",
      async () => {
        // Not plate: an account's first plate advice stays free while unused (FR-162).
        for (const route of ["chat", "menu", "text", "label"] as const) {
          const outcome = await checkBeforeAi(claimable.id, route, today).then(
            () => "ok",
            (err) => err instanceof HttpError ? err.code : String(err),
          );
          assertEquals(outcome, "subscription_required", route);
        }
        const { data } = await admin.rpc("subscription_access", {
          p_user_id: claimable.id,
        });
        assertEquals(data, "claimed");
      },
    );

    await t.step(
      "after a claim the development purchase starts no trial and no purchase (D70)",
      async () => {
        const send = async (body: Record<string, unknown>) => {
          const res = await fn(
            new Request("http://localhost/functions/v1/account", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${claimable.token}`,
              },
              body: JSON.stringify({ action: "dev-purchase", ...body }),
            }),
          );
          return { status: res.status, body: await res.json() };
        };
        const read = async () =>
          (await admin.from("subscriptions").select("*").eq("user_id", claimable.id).single())
            .data;
        Deno.env.set("DEV_PURCHASES", "1");
        try {
          const before = await read();
          for (const kind of ["trial", "purchase"]) {
            const res = await send({ product: "yearly", kind });
            assertEquals([res.status, res.body.error.code], [400, "invalid"], kind);
          }
          assertEquals(await read(), before, "nothing written");
          const restored = await send({ kind: "restore" });
          assertEquals([restored.status, restored.body.subscription.status], [200, "active"]);
          const cancelled = await send({ kind: "cancel" });
          assertEquals([cancelled.status, cancelled.body.subscription.cancelled], [200, true]);
          const resumed = await send({ kind: "resume" });
          assertEquals([resumed.status, resumed.body.subscription.cancelled], [200, false]);
        } finally {
          Deno.env.delete("DEV_PURCHASES");
        }
      },
    );

    await t.step(
      "met, not eligible, running: no claim, invalid with the status",
      async () => {
        for (
          const [state, status] of [
            ["met", "met"],
            ["not_eligible", "not_eligible"],
            [undefined, "running"],
          ] as const
        ) {
          const u = await user(state);
          if (!state) { // day 12 by the real clock
            const started_at = new Date(Date.now() - 11 * 86_400_000)
              .toISOString();
            const { error } = await admin.from("subscriptions").update({
              started_at,
            })
              .eq("user_id", u.id);
            if (error) throw error;
          }
          const res = await claim(u.token);
          assertEquals(
            [res.status, res.body.error.code, res.body.error.status],
            [
              400,
              "invalid",
              status,
            ],
          );
          assertEquals(await claimsOf(u.id), []);
        }
        assertEquals(sent.length, 1);
      },
    );

    await t.step(
      "claimable without a first payment: invalid, no claim",
      async () => {
        const u = await user("claimable");
        const { error } = await admin.from("subscriptions")
          .update({ first_amount: null, currency: null }).eq("user_id", u.id);
        if (error) throw error;
        const res = await claim(u.token);
        assertEquals(
          [res.status, res.body.error.status, res.body.error.reason],
          [
            400,
            "claimable",
            "no_payment",
          ],
        );
        assertEquals(await claimsOf(u.id), []);
      },
    );

    await t.step(
      "the claimed fixture: the existing claim comes back",
      async () => {
        const u = await user("claimed");
        const before = await claimsOf(u.id);
        assertEquals(before.length, 1);
        const res = await claim(u.token);
        assertEquals([res.status, res.body.claim.id], [202, before[0].id]);
      },
    );

    await t.step("another user's claim cannot be read", async () => {
      const other = await user();
      const session = (token: string) =>
        createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: `Bearer ${token}` } },
          },
        );
      const theirs = await session(other.token).from("guarantee_claims").select(
        "id",
      );
      assertEquals(theirs.data, [], "the other user sees no claim");
      const own = await session(claimable.token).from("guarantee_claims")
        .select("user_id");
      assertEquals(own.data, [{ user_id: claimable.id }]);
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
