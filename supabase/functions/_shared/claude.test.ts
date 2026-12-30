// claude.ts with a stubbed model and the local database (supabase start):
//
//   deno test -A _shared/claude.test.ts
//
// The client is the real SDK with a `fetch` that answers like the API, so the SDK builds the
// requests and parses the replies as it would in production, and nothing leaves the machine
// (decisions.md D7). Each test checks the request the stub received and the ai_calls rows.

import { assert, assertEquals, assertRejects } from "@std/assert";
import Anthropic from "@anthropic-ai/sdk";
import { chat, type ChatTool, MAX_TOOL_ROUNDS, routeConfig, structured } from "./claude.ts";
import { admin, checkDailyCap, HttpError } from "./guard.ts";
import { FREE_MODEL, ROUTES, routesFor } from "./models.ts";
import { PlateAnalysis, WeekMenu, WeekReview } from "./schemas.ts";
import type * as T from "./schemas.ts";

if (!Deno.env.get("SUPABASE_URL") || !Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) {
  const out = new Deno.Command("supabase", {
    args: ["status", "-o", "json"],
    cwd: new URL(".", import.meta.url).pathname,
    stderr: "null",
  }).outputSync();
  if (!out.success) throw new Error("local stack not running: run `supabase start`");
  const status = JSON.parse(new TextDecoder().decode(out.stdout));
  Deno.env.set("SUPABASE_URL", status.API_URL);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", status.SERVICE_ROLE_KEY);
}

// The tests below check D3's setup straight to Anthropic (bare ids, Sonnet's fallback); the tier a
// process really has comes from the environment and is checked in models.test.ts and in the step
// "the tiers" at the end.
const DEFAULT_ROUTES = { ...ROUTES };
Object.assign(ROUTES, routesFor("paid", false));

// The stub API ------------------------------------------------------------------------------

interface Block {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: unknown;
  thinking?: string;
  signature?: string;
}

interface Reply {
  content: Block[];
  stop_reason: string;
  model?: string;
}

/** The parts of a request body the tests look at. */
interface Sent {
  model: string;
  max_tokens: number;
  stream?: boolean;
  thinking?: unknown;
  fallbacks?: string;
  output_config: { effort: string; format?: { type: string } };
  system: unknown[];
  tools?: { name: string; strict?: boolean }[];
  tool_choice?: { type: string };
  messages: unknown[];
}

const USAGE = {
  input_tokens: 1200,
  output_tokens: 300,
  cache_creation_input_tokens: 2000,
  cache_read_input_tokens: 5000,
};

function events(message: Record<string, unknown> & { content: Block[] }): string {
  const list: object[] = [
    { type: "message_start", message: { ...message, content: [], stop_reason: null } },
  ];
  message.content.forEach((block, index) => {
    if (block.type === "text") {
      const text = block.text ?? "";
      const half = Math.ceil(text.length / 2);
      list.push({ type: "content_block_start", index, content_block: { type: "text", text: "" } });
      for (const part of [text.slice(0, half), text.slice(half)]) {
        list.push({
          type: "content_block_delta",
          index,
          delta: { type: "text_delta", text: part },
        });
      }
    } else if (block.type === "tool_use") {
      list.push({ type: "content_block_start", index, content_block: { ...block, input: {} } });
      list.push({
        type: "content_block_delta",
        index,
        delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) },
      });
    } else {
      list.push({ type: "content_block_start", index, content_block: block });
    }
    list.push({ type: "content_block_stop", index });
  });
  list.push({
    type: "message_delta",
    delta: { stop_reason: message.stop_reason, stop_sequence: null, stop_details: null },
    usage: USAGE,
  });
  list.push({ type: "message_stop" });
  return list.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`)
    .join("");
}

/** A real client whose `fetch` answers with `reply(body, n)`, or an HTTP error for a number. */
function stub(reply: (body: Sent, n: number) => Reply | number) {
  const sent: { body: Sent; beta: string }[] = [];
  const client = new Anthropic({
    apiKey: "test-key-not-real",
    maxRetries: 0,
    fetch: (_url, init) => {
      const body = JSON.parse(String(init?.body)) as Sent;
      sent.push({ body, beta: new Headers(init?.headers).get("anthropic-beta") ?? "" });
      const r = reply(body, sent.length - 1);
      if (typeof r === "number") {
        return Promise.resolve(
          Response.json({ type: "error", error: { type: "api_error", message: "down" } }, {
            status: r,
          }),
        );
      }
      const message = {
        id: `msg_${sent.length}`,
        type: "message",
        role: "assistant",
        model: r.model ?? body.model,
        content: r.content,
        stop_reason: r.stop_reason,
        stop_sequence: null,
        stop_details: null,
        usage: USAGE,
      };
      return Promise.resolve(
        body.stream
          ? new Response(events(message), { headers: { "content-type": "text/event-stream" } })
          : Response.json(message),
      );
    },
  });
  return { client, sent };
}

const text = (value: unknown): Block => ({
  type: "text",
  text: typeof value === "string" ? value : JSON.stringify(value),
});

// Fixtures ----------------------------------------------------------------------------------

const plate: T.PlateAnalysis = {
  quality: "ok",
  items: [{
    name: "Adana kebap",
    food_id: null,
    portion_label: "1 şiş, yaklaşık 150 g",
    grams: 150,
    category: "protein",
    kcal: 380,
    protein_g: 30,
    carbs_g: 2,
    fat_g: 28,
    fiber_g: 0,
    sugar_g: 0,
    sodium_mg: 620,
    confidence: 0.9,
  }],
  proposed: [{ index: 0, fraction: 1 }],
  explanation: "Kebap protein hedefin için kalsın.",
  questions: [],
};

const review: T.WeekReview = {
  went_well: ["Yedi günün yedisinde kayıt tuttun."],
  struggled: [],
  goal: "Akşam yemeğinde pilavı yarım porsiyona indir.",
  notes: [],
};

const menu: T.WeekMenu = {
  days: [{
    date: "2026-12-28",
    meals: [{
      slot: "dinner",
      title: "Izgara tavuk",
      note: "",
      items: [{
        food_id: null,
        name: "Izgara tavuk",
        portion_label: "150 g",
        grams: 150,
        kcal: 250,
        protein_g: 45,
        carbs_g: 0,
        fat_g: 7,
      }],
    }],
  }],
};

const system = { shared: "Sen Dilim AI'ın beslenme koçusun.", route: "Görev: tabaktaki yemekler." };
const CACHED = [
  { type: "text", text: system.shared, cache_control: { type: "ephemeral" } },
  { type: "text", text: system.route, cache_control: { type: "ephemeral" } },
];
const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: "{bağlam}" }];

const db = admin();

async function rowsOf(userId: string) {
  const { data, error } = await db.from("ai_calls").select().eq("user_id", userId)
    .order("created_at");
  if (error) throw error;
  return data;
}

/** The four token counts of a row, in usage order: input, output, cache read, cache write. */
const tokens = (row: Record<string, unknown>) => [
  row.input_tokens,
  row.output_tokens,
  row.cache_read_tokens,
  row.cache_write_tokens,
];
const USAGE_TOKENS = [1200, 300, 5000, 2000];

async function unavailable(promise: Promise<unknown>) {
  const err = await assertRejects(() => promise, HttpError);
  assertEquals(err.code, "ai_unavailable");
}

// Tests -------------------------------------------------------------------------------------

Deno.test("claude", async (t) => {
  const created = await db.auth.admin.createUser({
    email: `claude-${crypto.randomUUID()}@example.com`,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const userId = created.data.user.id;
  const who = { userId, localDate: "2026-12-28" };
  let rows = 0;
  /** The row of the last call; checks that the last `calls` calls wrote one row each. */
  const lastRow = async (calls = 1) => {
    const all = await rowsOf(userId);
    rows += calls;
    assertEquals(all.length, rows, "one ai_calls row per call");
    return all.at(-1)!;
  };

  try {
    await t.step("plate: the parsed reply, one row with the token counts", async () => {
      const { client, sent } = stub(() => ({ content: [text(plate)], stop_reason: "end_turn" }));
      const result = await structured(
        { ...who, route: "plate", system, messages, schema: PlateAnalysis },
        client,
      );
      assertEquals(result, plate);

      assertEquals(sent.length, 1);
      const { body, beta } = sent[0]!;
      assertEquals(body.model, "claude-haiku-5-5");
      assertEquals(body.max_tokens, 16_000);
      assertEquals(body.output_config.effort, "low");
      assertEquals(body.output_config.format?.type, "json_schema");
      assertEquals(body.system, CACHED);
      assertEquals(body.messages, messages);
      assertEquals(body.stream, undefined);
      assertEquals(body.thinking, undefined, "adaptive thinking by default");
      assertEquals(body.fallbacks, undefined, "Haiku 5.5 has no server-side fallback");
      assert(!beta.includes("server-side-fallback"), beta);

      const row = await lastRow();
      assertEquals(
        {
          route: row.route,
          model: row.model,
          input_tokens: row.input_tokens,
          output_tokens: row.output_tokens,
          cache_read_tokens: row.cache_read_tokens,
          cache_write_tokens: row.cache_write_tokens,
          ok: row.ok,
          local_date: row.local_date,
        },
        {
          route: "plate",
          model: "claude-haiku-5-5",
          input_tokens: 1200, // uncached input only
          output_tokens: 300,
          cache_read_tokens: 5000,
          cache_write_tokens: 2000,
          ok: true,
          local_date: "2026-12-28",
        },
      );
      assert(row.latency_ms >= 0);
    });

    await t.step("review on Sonnet: medium effort and the server-side fallback", async () => {
      const { client, sent } = stub(() => ({
        content: [text(review)],
        stop_reason: "end_turn",
        model: "claude-sonnet-5", // the fallback model served the reply
      }));
      const result = await structured(
        { ...who, route: "review", system, messages, schema: WeekReview },
        client,
      );
      assertEquals(result, review);
      const { body, beta } = sent[0]!;
      assertEquals(body.model, "claude-sonnet-5-5");
      assertEquals(body.output_config.effort, "medium");
      assertEquals(body.max_tokens, 16_000);
      assertEquals(body.fallbacks, "default");
      assert(beta.split(",").includes("server-side-fallback-2026-07-01"), beta);
      assertEquals(body.system, CACHED);
      const row = await lastRow();
      assertEquals([row.route, row.model, row.ok], ["review", "claude-sonnet-5", true]);
    });

    await t.step("menu: streamed and read with finalMessage()", async () => {
      const { client, sent } = stub(() => ({ content: [text(menu)], stop_reason: "end_turn" }));
      const result = await structured(
        { ...who, route: "menu", system, messages, schema: WeekMenu },
        client,
      );
      assertEquals(result, menu);
      const { body } = sent[0]!;
      assertEquals([body.stream, body.model, body.max_tokens], [true, "claude-sonnet-5-5", 32_000]);
      assertEquals([body.output_config.effort, body.fallbacks], ["medium", "default"]);
      const row = await lastRow();
      assertEquals([row.route, ...tokens(row)], ["menu", ...USAGE_TOKENS]);
    });

    await t.step("refusal, max_tokens and a reply outside the schema: ai_unavailable", async () => {
      const replies: [string, Reply | number][] = [
        ["refusal", { content: [text("Bu isteğe yardımcı olamam.")], stop_reason: "refusal" }],
        ["refusal, no text", { content: [], stop_reason: "refusal" }],
        ["max_tokens", {
          content: [text('{"quality":"ok","items":[{"na')],
          stop_reason: "max_tokens",
        }],
        ["three questions", {
          content: [
            text({
              ...plate,
              questions: [1, 2, 3].map(() => ({ key: "k", text: "?", options: ["a", "b"] })),
            }),
          ],
          stop_reason: "end_turn",
        }],
        ["no text block", {
          content: [{ type: "thinking", thinking: "", signature: "sig" }],
          stop_reason: "end_turn",
        }],
      ];
      for (const [name, reply] of replies) {
        const { client } = stub(() => reply);
        await unavailable(
          structured({ ...who, route: "plate", system, messages, schema: PlateAnalysis }, client),
        );
        const row = await lastRow();
        assertEquals([row.ok, ...tokens(row)], [false, ...USAGE_TOKENS], name);
      }
      for (const [route, schema] of [["plate", PlateAnalysis], ["menu", WeekMenu]] as const) {
        const { client } = stub(() => 500);
        await unavailable(structured({ ...who, route, system, messages, schema }, client));
        const row = await lastRow();
        assertEquals(
          [row.ok, row.model, ...tokens(row)],
          [false, ROUTES[route].model, 0, 0, 0, 0],
          `${route}: request failed`,
        );
      }
    });

    await t.step("chat: streams the text, runs the tools, one row per model call", async () => {
      const budget: unknown[] = [];
      const tools: ChatTool[] = [{
        definition: {
          name: "meal_budget",
          description: "The budget of a coming meal, from the rules module.",
          input_schema: {
            type: "object",
            properties: { slot: { type: "string" } },
            required: ["slot"],
            additionalProperties: false,
          },
        },
        run: (input) => {
          budget.push(input);
          return Promise.resolve('{"budget_kcal":650}');
        },
      }];
      const { client, sent } = stub((_body, n) =>
        n === 0
          ? {
            content: [
              text("Bakıyorum. "),
              { type: "tool_use", id: "toolu_1", name: "meal_budget", input: { slot: "dinner" } },
              { type: "tool_use", id: "toolu_2", name: "no_such_tool", input: {} },
            ],
            stop_reason: "tool_use",
          }
          : { content: [text("Akşam için 650 kcal ayırdım.")], stop_reason: "end_turn" }
      );
      const deltas: string[] = [];
      const answer = await chat(
        { ...who, system, messages, tools, onText: (d) => deltas.push(d) },
        client,
      );
      assertEquals(answer, "Bakıyorum. Akşam için 650 kcal ayırdım.");
      assertEquals(deltas.join(""), answer);
      assert(deltas.length > 2, "streamed in parts");
      assertEquals(budget, [{ slot: "dinner" }]);

      assertEquals(sent.length, 2);
      const first = sent[0]!.body;
      assertEquals([first.model, first.stream, first.output_config.effort], [
        "claude-haiku-5-5",
        true,
        "low",
      ]);
      assertEquals(first.output_config.format, undefined);
      assertEquals(first.system, CACHED);
      assertEquals(first.tools?.map((tool) => [tool.name, tool.strict]), [["meal_budget", true]]);
      assertEquals(first.tool_choice, { type: "auto" });
      assertEquals(first.fallbacks, undefined);

      const second = sent[1]!.body;
      assertEquals(second.messages.length, 3);
      assertEquals((second.messages[1] as { role: string }).role, "assistant");
      assertEquals(second.messages[2], {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_1", content: '{"budget_kcal":650}' },
          {
            type: "tool_result",
            tool_use_id: "toolu_2",
            content: "no tool named no_such_tool",
            is_error: true,
          },
        ],
      });
      const row = await lastRow(2);
      assertEquals([row.route, row.model, row.ok], ["chat", "claude-haiku-5-5", true]);
      assertEquals(tokens(row), USAGE_TOKENS);
    });

    await t.step("chat: after the last tool round the model must answer", async () => {
      const tools: ChatTool[] = [{
        definition: { name: "get_day", input_schema: { type: "object", properties: {} } },
        run: () => Promise.resolve("{}"),
      }];
      const { client, sent } = stub((body, n) =>
        body.tool_choice?.type === "none"
          ? { content: [text("Tamam.")], stop_reason: "end_turn" }
          : {
            content: [{ type: "tool_use", id: `toolu_${n}`, name: "get_day", input: {} }],
            stop_reason: "tool_use",
          }
      );
      assertEquals(
        await chat({ ...who, system, messages, tools, onText: () => {} }, client),
        "Tamam.",
      );
      assertEquals(sent.map((s) => s.body.tool_choice?.type), [
        ...Array(MAX_TOOL_ROUNDS).fill("auto"),
        "none",
      ]);
      await lastRow(MAX_TOOL_ROUNDS + 1);
    });

    await t.step("chat: the cap counts messages, not the rows they write (D109)", async () => {
      const tools: ChatTool[] = [{
        definition: { name: "get_day", input_schema: { type: "object", properties: {} } },
        run: () => Promise.resolve("{}"),
      }];
      const { client } = stub((body, n) =>
        body.tool_choice?.type === "none"
          ? { content: [text("Tamam.")], stop_reason: "end_turn" }
          : {
            content: [{ type: "tool_use", id: `toolu_${n}`, name: "get_day", input: {} }],
            stop_reason: "tool_use",
          }
      );
      // A user of their own, so that the other steps' rows do not count.
      const other = await admin().auth.admin.createUser({
        email: `claude-cap-${crypto.randomUUID()}@example.com`,
        email_confirm: true,
      });
      if (other.error) throw other.error;
      const mine = { userId: other.data.user.id, localDate: "2026-12-28" };
      try {
        for (let i = 0; i < 3; i++) {
          await checkDailyCap(mine.userId, "chat", 3);
          await chat({ ...mine, system, messages, tools, onText: () => {} }, client);
        }
        const limited = await checkDailyCap(mine.userId, "chat", 3).catch((err) => err);
        assertEquals(limited.code, "daily_limit", "the 4th message");
      } finally {
        await admin().auth.admin.deleteUser(mine.userId);
      }
    });

    await t.step("chat: a refusal is ai_unavailable and still a row", async () => {
      const { client } = stub(() => ({ content: [text("Üzgünüm")], stop_reason: "refusal" }));
      await unavailable(chat({ ...who, system, messages, tools: [], onText: () => {} }, client));
      const row = await lastRow();
      assertEquals([row.ok, ...tokens(row)], [false, ...USAGE_TOKENS]);
    });

    await t.step(
      "the tiers: free sends only a free model and no routing field, paid asks for ZDR",
      async () => {
        const run = async () => {
          const { client, sent } = stub(() => ({
            content: [text(plate)],
            stop_reason: "end_turn",
          }));
          await structured(
            { ...who, route: "plate", system, messages, schema: PlateAnalysis },
            client,
          );
          await lastRow();
          return { ...sent[0]!.body } as Sent & Record<string, unknown>;
        };
        try {
          Object.assign(ROUTES, routesFor("free", true));
          const free = await run();
          assertEquals(free.model, FREE_MODEL);
          for (const field of ["fallbacks", "betas", "provider"]) {
            assert(!(field in free), `free request has ${field}`);
          }
          Object.assign(ROUTES, routesFor("paid", true));
          const paid = await run();
          assertEquals(paid.model, "anthropic/claude-haiku-5.5");
          assertEquals(paid.provider, { zdr: true });
          assert(!("fallbacks" in paid));
        } finally {
          Object.assign(ROUTES, DEFAULT_ROUTES);
        }
      },
    );

    await t.step("the routes are those of ai_calls.route in the latest migration", () => {
      // 0001_core.sql's check, or the latest that replaces it (0024: route list).
      const dir = new URL("../../migrations/", import.meta.url);
      const names = [...Deno.readDirSync(dir)].map((e) => e.name).filter((n) => n.endsWith(".sql"))
        .sort();
      const sql = names.map((n) => Deno.readTextFileSync(new URL(n, dir))).join("\n");
      const checks = [
        ...sql.matchAll(
          /(?:route text not null|ai_calls_route_check)\s+check \(route in \(([^)]*)\)\)/g,
        ),
      ];
      const check = checks.at(-1)![1]!;
      const routes = [...check.matchAll(/'([^']*)'/g)].map(([, r]) => r).sort();
      assertEquals(Object.keys(ROUTES).sort(), routes);
    });
  } finally {
    await db.auth.admin.deleteUser(userId);
  }
});

// routeConfig (D120, D122) through a stand-in database client: no table is read or written -----

type Read = { data: unknown; error: { message: string } | null };

function standIn(row: Read, access: Read) {
  const asked: { table?: string; route?: string; rpc?: string; user?: string } = {};
  const db = {
    from: (table: string) => ({
      select: () => ({
        eq: (_column: string, route: string) => ({
          maybeSingle: () => {
            Object.assign(asked, { table, route });
            return Promise.resolve(row);
          },
        }),
      }),
    }),
    rpc: (name: string, args: { p_user_id: string }) => {
      Object.assign(asked, { rpc: name, user: args.p_user_id });
      return Promise.resolve(access);
    },
  } as unknown as Parameters<typeof routeConfig>[2];
  return { db, asked };
}

const ok = (data: unknown): Read => ({ data, error: null });
const failed: Read = { data: null, error: { message: "boom" } };
const ROW = ok({ model: "claude-opus-5-5", model_unpaid: "claude-sonnet-5-5" });

async function withEnv<T>(env: Record<string, string | undefined>, run: () => Promise<T>) {
  const before = Object.keys(env).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(env)) {
    v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
  }
  try {
    return await run();
  } finally {
    for (const [k, v] of before) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
  }
}

const PAID = { AI_TIER: "paid", ANTHROPIC_API_KEY: "k", OPENROUTER_API_KEY: undefined };

Deno.test("routeConfig reads the route's row and the user's access, and picks the model by access", async () => {
  await withEnv(PAID, async () => {
    for (const [state, model] of [["active", "claude-opus-5-5"], ["grace", "claude-opus-5-5"]]) {
      const { db, asked } = standIn(ROW, ok(state));
      assertEquals((await routeConfig("menu", "user-1", db)).model, model, state);
      assertEquals(asked, {
        table: "ai_models",
        route: "menu",
        rpc: "subscription_access",
        user: "user-1",
      });
    }
    for (const state of ["claimed", "none", null, "unknown"]) {
      const { db } = standIn(ROW, ok(state));
      assertEquals((await routeConfig("menu", "u", db)).model, "claude-sonnet-5-5", String(state));
    }
  });
});

Deno.test("routeConfig: a failed or missing read is the default, never the dearer model by mistake", async () => {
  const quiet = console.warn;
  console.warn = () => {};
  try {
    await withEnv(PAID, async () => {
      // access unreadable: not paying, so the row's model_unpaid (not its dearer model), and
      // without a row the non-paying default of the paid tier (Haiku)
      assertEquals(
        (await routeConfig("menu", "u", standIn(ROW, failed).db)).model,
        "claude-sonnet-5-5",
      );
      const noAccess = await routeConfig("menu", "u", standIn(ok(null), failed).db);
      assertEquals(noAccess.model, "claude-haiku-5-5");
      assertEquals(noAccess.fallbacks, undefined);
      // row unreadable or missing: a paying user gets the route's default, anyone else Haiku
      for (const row of [failed, ok(null)]) {
        assertEquals(
          (await routeConfig("menu", "u", standIn(row, ok("active")).db)).model,
          ROUTES.menu.model,
        );
        assertEquals(
          (await routeConfig("menu", "u", standIn(row, ok("none")).db)).model,
          "claude-haiku-5-5",
        );
      }
    });
  } finally {
    console.warn = quiet;
  }
});

Deno.test("routeConfig in the free tier: free models for everyone; a wrong AI_TIER throws", async () => {
  const base = { ANTHROPIC_API_KEY: undefined, OPENROUTER_API_KEY: "k" };
  await withEnv({ ...base, AI_TIER: undefined }, async () => {
    for (const state of ["active", "none"]) {
      const row = ok({ model: "anthropic/claude-opus-5.5", model_unpaid: "other:free" });
      const { model } = await routeConfig("plate", "u", standIn(row, ok(state)).db);
      // a paid id in the table is refused; the unpaid free id is accepted
      assertEquals(model, state === "active" ? ROUTES.plate.model : "other:free", state);
    }
  });
  for (const AI_TIER of ["Paid", "prod", "paid "]) {
    await withEnv({ ...base, AI_TIER }, async () => {
      const { db, asked } = standIn(ROW, ok("active"));
      await assertRejects(() => routeConfig("plate", "u", db), Error, "AI_TIER");
      assertEquals(asked, {}); // before any read
    });
  }
});
