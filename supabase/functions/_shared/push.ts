// Push notifications that start on the server (the nudge of FR-047), through the Expo push
// service (docs.expo.dev/push-notifications/sending-notifications, read 2026-12-17):
// POST https://exp.host/--/api/v2/push/send with a JSON array of at most 100 messages, the access
// token as `Authorization: Bearer`, answered by one ticket per message in the same order. A ticket
// with `details.error` "DeviceNotRegistered" means the token can no longer receive pushes.
//
// No real push is sent until the owner has an Expo access token and a real phone (decisions.md
// D38): without EXPO_ACCESS_TOKEN `pushSender()` sends nothing, and tests pass `recordingSender`.

/** One notification: the Expo push token and the text. */
export interface PushMessage {
  to: string;
  body: string;
}

/** What the push service said about one message: accepted, the token is no longer valid (clear
 * it), or another failure (the message is lost; nothing to clean up). */
export type PushResult = "ok" | "invalid_token" | "error";

/** Sends messages and answers one result per message, in their order. Never throws. */
export type PushSender = (messages: readonly PushMessage[]) => Promise<PushResult[]>;

const EXPO_PUSH = "https://exp.host/--/api/v2/push/send";
const BATCH = 100;

interface Ticket {
  status: "ok" | "error";
  details?: { error?: string };
}

/** The Expo push service with `accessToken`. A batch the service refuses as a whole (HTTP error,
 * `errors`, no tickets) is `error` for each of its messages. */
// ponytail: no retry on 429 or 5xx and no receipt check (DeviceNotRegistered can also arrive in
// the receipts 15 minutes later); the nudge is daily and a lost push costs one message. Add both
// when pushes matter more (receipts need the ticket ids stored).
export function expoSender(accessToken: string, fetcher: typeof fetch = fetch): PushSender {
  return async (messages) => {
    const results: PushResult[] = [];
    for (let i = 0; i < messages.length; i += BATCH) {
      const batch = messages.slice(i, i + BATCH);
      let tickets: Ticket[] = [];
      try {
        const res = await fetcher(EXPO_PUSH, {
          method: "POST",
          headers: {
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Authorization": `Bearer ${accessToken}`,
          },
          body: JSON.stringify(batch.map((m) => ({ to: m.to, body: m.body, sound: "default" }))),
        });
        const json = await res.json() as { data?: Ticket[]; errors?: unknown[] };
        if (!res.ok || json.errors) console.error("push service refused a batch", json.errors);
        else tickets = json.data ?? [];
      } catch (err) {
        console.error("push request failed", err);
      }
      results.push(
        ...batch.map((_, j): PushResult => {
          const ticket = tickets[j];
          if (ticket?.status === "ok") return "ok";
          return ticket?.details?.error === "DeviceNotRegistered" ? "invalid_token" : "error";
        }),
      );
    }
    return results;
  };
}

/** The sender of this environment: Expo with EXPO_ACCESS_TOKEN, otherwise one that sends nothing
 * (D38) and answers `error`, so no token is cleared. */
export function pushSender(): PushSender {
  const token = Deno.env.get("EXPO_ACCESS_TOKEN");
  if (token) return expoSender(token);
  return (messages) => {
    console.warn(`EXPO_ACCESS_TOKEN is not set: ${messages.length} push(es) not sent`);
    return Promise.resolve(messages.map(() => "error"));
  };
}

/** For tests: records every message and answers `invalid_token` for the tokens in `invalid`,
 * `ok` for the others. */
export function recordingSender(invalid: readonly string[] = []) {
  const sent: PushMessage[] = [];
  const send: PushSender = (messages) => {
    sent.push(...messages);
    return Promise.resolve(messages.map((m) => invalid.includes(m.to) ? "invalid_token" : "ok"));
  };
  return { sent, send };
}
