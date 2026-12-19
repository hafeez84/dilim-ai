// POST store-webhook (contracts/api.md; research.md section 8): RevenueCat's webhook, with the
// secret STORE_WEBHOOK_SECRET as `Authorization: Bearer <secret>` (set as the authorization
// header in RevenueCat's dashboard). Each event updates the user's subscriptions row through one
// table, EVENTS. RevenueCat's events and fields as its documentation describes them
// (integrations/webhooks/event-types-and-fields, read 2026-12-18). The development purchase of
// D66 (account, action dev-purchase) builds the same events and calls applyEvent.
//
// Every request that is an event is answered 200, also when it is ignored, so that RevenueCat
// does not retry an event that can never apply (an unknown user, a type that changes nothing).

import { z } from "zod";
import { admin, handle, json } from "../_shared/guard.ts";

/** What an event does to subscriptions: the status (`period`: trial while the store's period
 * type is TRIAL, otherwise active), whether renewal is off (left alone when absent), and which
 * time becomes expires_at (the store's billing grace period on a billing issue, when it has
 * one). Other event types (TEST, TRANSFER, PRODUCT_CHANGE, NON_RENEWING_PURCHASE,
 * SUBSCRIPTION_PAUSED, REFUND_REVERSED, ...) change nothing. */
// ponytail: PRODUCT_CHANGE is ignored; the product column follows at the next renewal, which
// carries the new product id. Read it here if the subscription screen must show a switch at once.
const EVENTS: Record<
  string,
  { status: "period" | "expired"; cancelled?: boolean; expires?: "billing_grace" }
> = {
  INITIAL_PURCHASE: { status: "period", cancelled: false },
  RENEWAL: { status: "period", cancelled: false },
  UNCANCELLATION: { status: "period", cancelled: false },
  CANCELLATION: { status: "period", cancelled: true }, // renewal off, or a refund (period ended)
  SUBSCRIPTION_EXTENDED: { status: "period" },
  BILLING_ISSUE: { status: "period", expires: "billing_grace" },
  EXPIRATION: { status: "expired" },
};

const ms = z.number().int().nullish();

/** The fields of an event this function reads; the rest of RevenueCat's payload is ignored. */
export const StoreEvent = z.object({
  type: z.string(),
  event_timestamp_ms: z.number().int(),
  app_user_id: z.string().nullish(),
  aliases: z.array(z.string()).nullish(),
  product_id: z.string().nullish(),
  period_type: z.string().nullish(),
  purchased_at_ms: ms,
  expiration_at_ms: ms,
  grace_period_expiration_at_ms: ms,
  price_in_purchased_currency: z.number().nullish(),
  currency: z.string().nullish(),
});
export type StoreEvent = z.output<typeof StoreEvent>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FOREIGN_KEY = "23503";

export type Applied = { result: "applied" } | {
  result: "ignored";
  reason: "event type" | "unknown user" | "stale";
};

const time = (value: number | null | undefined) =>
  value === null || value === undefined ? null : new Date(value).toISOString();

/**
 * Applies one event to the user whose purchase id (purchase_ids, 0015) is the event's app user id
 * or one of its aliases (a purchase made before the login). The Supabase user id is not accepted:
 * other users can see it, so it could not tell the owner's purchase from a stranger's (D107). An
 * event with no known purchase id is ignored.
 */
export async function applyEvent(event: StoreEvent): Promise<Applied> {
  if (!EVENTS[event.type]) return { result: "ignored", reason: "event type" };
  const ids = [event.app_user_id, ...(event.aliases ?? [])].filter((id): id is string =>
    !!id && UUID.test(id)
  );
  if (!ids.length) return { result: "ignored", reason: "unknown user" };
  const { data, error } = await admin().from("purchase_ids").select("user_id")
    .in("purchase_id", ids).limit(1);
  if (error) throw error;
  if (!data.length) return { result: "ignored", reason: "unknown user" };
  return await applyTo(data[0]!.user_id, event);
}

/**
 * Applies one event to the subscriptions row of `userId`. An event older than the last one applied (verified_at) is ignored, so a
 * late retry cannot undo a newer state. The first event sets started_at (day 1 of the result
 * guarantee) and the first paid one first_amount and currency; neither moves afterwards.
 */
// ponytail: read, then upsert; two events of one user at the same moment could interleave. Take
// a row lock (an SQL function) or ask RevenueCat's REST API for the subscriber when it matters.
export async function applyTo(userId: string, event: StoreEvent): Promise<Applied> {
  const change = EVENTS[event.type];
  if (!change) return { result: "ignored", reason: "event type" };

  const db = admin();
  const { data: row, error } = await db.from("subscriptions")
    .select(
      "status, product, expires_at, cancelled, started_at, first_amount, currency, verified_at",
    )
    .eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (row?.verified_at && Date.parse(row.verified_at) > event.event_timestamp_ms) {
    return { result: "ignored", reason: "stale" };
  }

  const status = change.status === "expired"
    ? "expired"
    : event.period_type === "TRIAL"
    ? "trial"
    : "active";
  const expires = change.expires === "billing_grace"
    ? event.grace_period_expiration_at_ms ?? event.expiration_at_ms
    : event.expiration_at_ms;
  const price = event.price_in_purchased_currency ?? 0;
  const paid = !row?.first_amount && price > 0 && event.currency;
  const { error: upsertError } = await db.from("subscriptions").upsert({
    user_id: userId,
    status,
    product: event.product_id ?? row?.product ?? null,
    expires_at: time(expires) ?? row?.expires_at ?? null,
    cancelled: change.cancelled ?? row?.cancelled ?? false,
    started_at: row?.started_at ?? time(event.purchased_at_ms ?? event.event_timestamp_ms),
    first_amount: paid ? price : row?.first_amount ?? null,
    currency: paid ? event.currency : row?.currency ?? null,
    verified_at: time(event.event_timestamp_ms),
  });
  if (upsertError?.code === FOREIGN_KEY) return { result: "ignored", reason: "unknown user" };
  if (upsertError) throw upsertError;
  if (NEW_CHARGE.includes(event.type) && await claimed(userId)) {
    // D70: a claim ends the paid features for good, and the store cannot be refused; the
    // publisher refunds this charge by hand (store/guarantee.md).
    console.warn(
      `GUARANTEE: ${event.type} for user ${userId}, who has a guarantee claim: no access is ` +
        "given; refund by hand (store/guarantee.md)",
    );
  }
  return { result: "applied" };
}

/** The events that charge the user or start a trial. */
const NEW_CHARGE = ["INITIAL_PURCHASE", "RENEWAL"];

/** True when a guarantee claim (not rejected) ended the user's paid features (D70). */
export async function claimed(userId: string): Promise<boolean> {
  const { data, error } = await admin().rpc("subscription_access", { p_user_id: userId });
  if (error) throw error;
  return data === "claimed";
}

export const handler = handle(
  { auth: "webhook", body: z.object({ event: StoreEvent }) },
  async ({ body }) => json(await applyEvent(body.event)),
);
