// push.ts: the request the Expo push service receives and how its tickets are read, against a
// fake `fetch`; nothing leaves the machine (decisions.md D38).
//
//   deno test -A _shared/push.test.ts

import { assertEquals } from "@std/assert";
import { expoSender, pushSender, recordingSender } from "./push.ts";

/** A fetch that records each request and answers with `reply(messages)`. */
function fakeFetch(reply: (messages: { to: string }[]) => Response) {
  const requests: {
    url: string;
    headers: Headers;
    body: { to: string; body: string; sound?: string }[];
  }[] = [];
  const fetcher = ((url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    requests.push({ url, headers: new Headers(init.headers), body });
    return Promise.resolve(reply(body));
  }) as typeof fetch;
  return { requests, fetcher };
}

const token = (i: number) => `ExponentPushToken[${i}]`;
const ok = (messages: unknown[]) => Response.json({ data: messages.map(() => ({ status: "ok" })) });

Deno.test("expoSender: batches of 100 with the access token, one result per message", async () => {
  const { requests, fetcher } = fakeFetch(ok);
  const messages = Array.from({ length: 250 }, (_, i) => ({ to: token(i), body: "Merhaba" }));
  const results = await expoSender("access-token", fetcher)(messages);

  assertEquals(requests.map((r) => r.body.length), [100, 100, 50]);
  assertEquals(requests[0]!.url, "https://exp.host/--/api/v2/push/send");
  assertEquals(requests[0]!.headers.get("Authorization"), "Bearer access-token");
  assertEquals(requests[0]!.headers.get("Content-Type"), "application/json");
  assertEquals(requests[0]!.body[0], { to: token(0), body: "Merhaba", sound: "default" });
  assertEquals(requests[2]!.body[49]!.to, token(249));
  assertEquals(results.length, 250);
  assertEquals(new Set(results), new Set(["ok"]));
});

Deno.test("expoSender: DeviceNotRegistered is an invalid token, other ticket errors are not", async () => {
  const { fetcher } = fakeFetch(() =>
    Response.json({
      data: [
        { status: "ok", id: "a" },
        {
          status: "error",
          message: '"ExponentPushToken[1]" is not a registered push notification recipient',
          details: { error: "DeviceNotRegistered" },
        },
        { status: "error", message: "too big", details: { error: "MessageTooBig" } },
      ],
    })
  );
  const results = await expoSender("t", fetcher)(
    [0, 1, 2].map((i) => ({ to: token(i), body: "x" })),
  );
  assertEquals(results, ["ok", "invalid_token", "error"]);
});

Deno.test("expoSender: a refused or failed request is an error for each message, never a throw", async () => {
  const two = [0, 1].map((i) => ({ to: token(i), body: "x" }));
  const refused = fakeFetch(() =>
    Response.json({ errors: [{ code: "TOO_MANY_REQUESTS", message: "slow down" }] }, {
      status: 429,
    })
  );
  assertEquals(await expoSender("t", refused.fetcher)(two), ["error", "error"]);
  const down = (() => Promise.reject(new TypeError("network"))) as typeof fetch;
  assertEquals(await expoSender("t", down)(two), ["error", "error"]);
  const html = fakeFetch(() => new Response("<html>502</html>", { status: 502 }));
  assertEquals(await expoSender("t", html.fetcher)(two), ["error", "error"]);
});

Deno.test("pushSender: without EXPO_ACCESS_TOKEN nothing is sent and no token counts as invalid", async () => {
  const before = Deno.env.get("EXPO_ACCESS_TOKEN");
  Deno.env.delete("EXPO_ACCESS_TOKEN");
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = (() => {
    called = true;
    return Promise.reject(new Error("no request expected"));
  }) as typeof fetch;
  try {
    assertEquals(await pushSender()([{ to: token(0), body: "x" }]), ["error"]);
    assertEquals(called, false);
  } finally {
    globalThis.fetch = realFetch;
    if (before !== undefined) Deno.env.set("EXPO_ACCESS_TOKEN", before);
  }
});

Deno.test("recordingSender: records and answers invalid_token for the listed tokens", async () => {
  const { sent, send } = recordingSender([token(1)]);
  const results = await send([0, 1].map((i) => ({ to: token(i), body: "x" })));
  assertEquals(results, ["ok", "invalid_token"]);
  assertEquals(sent.map((m) => m.to), [token(0), token(1)]);
});
