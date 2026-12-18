// chat (contracts/api.md, POST chat; contracts/agent.md, chat) against the local stack: the
// handler is called directly with a real session (D24) and a stubbed model (D7), the real SDK with
// a `fetch` that answers like the API's event stream, so nothing leaves the machine. The users
// created here are deleted at the end, and their rows with them.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/chat.test.ts

import { assert, assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { MAX_TOOL_ROUNDS } from "../../functions/_shared/claude.ts";
import { config } from "../../functions/_shared/config.ts";
import { localDateOf } from "../../functions/_shared/guard.ts";
import { CHAT_SYSTEM } from "../../functions/_shared/prompts/chat.ts";
import { SYSTEM } from "../../functions/_shared/prompts/system.ts";
import { CHAT_PLAIN, fakeClient, type Reply, type Sent } from "../../functions/_shared/stub.ts";
import { eveningMessage } from "../../functions/_shared/templates.ts";
import { createHandler, handler, sentenceFilter } from "../../functions/chat/handler.ts";
import { macros } from "../../functions/_shared/rules.ts";
import {
  admin,
  createReference,
  referencePlan,
  removeUser,
  signIn,
} from "../fixtures/reference.ts";

const STORY_EVENING = "2026-12-28T19:34:00+03:00";
const QUESTION = "Akşam dışarıdayım, kebapçıya gidiyoruz.";
const at = (hhmm: string) => `2026-12-28T${hhmm}:00+03:00`;

type Fn = (req: Request) => Promise<Response>;
interface Event {
  event: string;
  data: Record<string, unknown>;
}

/** A handler whose model answers with `reply(sent, n)` (n counts the model calls), and the
 * requests the model received. */
function withModel(reply: (sent: Sent, n: number) => Reply | string) {
  const sent: Sent[] = [];
  const client = fakeClient((s) => {
    sent.push(s);
    return reply(s, sent.length - 1);
  }, "claude-haiku-5-5");
  return { sent, fn: createHandler(() => client) };
}

const text = (value: string) => ({ type: "text" as const, text: value });
const call = (id: string, name: string, input: unknown) => ({
  type: "tool_use" as const,
  id,
  name,
  input,
});

async function post(fn: Fn, token: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await fn(
    new Request("http://localhost/functions/v1/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, ...headers },
      body: JSON.stringify(body),
    }),
  );
  const raw = await res.text();
  const type = res.headers.get("content-type") ?? "";
  const events: Event[] = type.startsWith("text/event-stream")
    ? raw.split("\n\n").filter(Boolean).map((block) => {
      const [event, data] = block.split("\n");
      return {
        event: event!.replace(/^event: /, ""),
        data: JSON.parse(data!.replace(/^data: /, "")),
      };
    })
    : [];
  const json = type.startsWith("application/json") && raw ? JSON.parse(raw) : null;
  return { status: res.status, type, events, json, code: json?.error?.code as string | undefined };
}

const ask = (fn: Fn, token: string, message = QUESTION, local_time = STORY_EVENING) =>
  post(fn, token, { message, local_time });
const sync = (fn: Fn, token: string, local_time: string) =>
  post(fn, token, { sync: true, local_time });

/** The text of the delta events, joined, and the done event's data. */
function answer(events: Event[]) {
  const deltas = events.filter((e) => e.event === "delta");
  assert(deltas.length > 0, "at least one delta");
  assertEquals(events.at(-1)!.event, "done");
  assertEquals(events.slice(0, -1).map((e) => e.event), deltas.map(() => "delta"));
  return { text: deltas.map((e) => e.data.text).join(""), done: events.at(-1)!.data };
}

async function messagesOf(userId: string) {
  const { data, error } = await admin.from("chat_messages")
    .select("id, role, content, template, local_date, slot, action").eq("user_id", userId)
    .order("created_at").order("role", { ascending: false });
  if (error) throw error;
  return data;
}

async function aiCalls(userId: string) {
  const { data, error } = await admin.from("ai_calls").select().eq("user_id", userId)
    .order("created_at");
  if (error) throw error;
  return data;
}

/** The tool results the model received in the request `sent`, by tool_use id. */
function toolResults(sent: Sent) {
  const content = sent.messages.at(-1)!.content as {
    type: string;
    tool_use_id: string;
    content: string;
    is_error?: boolean;
  }[];
  return new Map(content.filter((b) => b.type === "tool_result").map((b) => [b.tool_use_id, b]));
}

/** A meal of `kcal` in one item, written as the app writes it. */
async function meal(userId: string, date: string, slot: string, kcal: number, title = "Ev yemeği") {
  const row = await admin.from("meals").insert({
    user_id: userId,
    local_date: date,
    eaten_at: `${date}T12:00:00+03:00`,
    slot,
    source: "manual",
    title,
  }).select("id").single();
  if (row.error) throw row.error;
  const item = await admin.from("meal_items").insert({
    user_id: userId,
    meal_id: row.data.id,
    name: title,
    grams: 200,
    category: "mixed",
    kcal,
    protein_g: 10,
    carbs_g: 30,
    fat_g: 10,
    fiber_g: 2,
    sugar_g: 2,
    sodium_mg: 200,
  });
  if (item.error) throw item.error;
}

/** Words that would praise eating little (FR-175). */
const PRAISE = /aferin|harika|tebrik|süper|bravo|mükemmel|başardın/i;

Deno.test("sentenceFilter: whole sentences whose calorie numbers are in the data", () => {
  const known = new Set([650, 770]);
  const pieces: string[] = [];
  const removed: string[] = [];
  const filter = sentenceFilter(known, {
    shown: (piece) => pieces.push(piece),
    removed: (sentence) => removed.push(sentence),
  });
  for (
    const part of ["Akşam için 6", "50 kcal ayırdım. Bence 1.200 kcal ", "yeter. Afiyet", " olsun"]
  ) {
    filter.add(part);
  }
  assertEquals(pieces, ["Akşam için 650 kcal ayırdım."], "a sentence is shown once complete");
  assertEquals(filter.end(), "Akşam için 650 kcal ayırdım. Afiyet olsun");
  assertEquals(pieces, ["Akşam için 650 kcal ayırdım.", " Afiyet olsun"]);
  assertEquals(removed, ["Bence 1.200 kcal yeter."]);
  // a number learnt later (a tool result) lets a later sentence through
  const late = sentenceFilter(new Set([650]));
  late.add("Bugün 770 kcal kaldı. ");
  assertEquals(late.end(), "");
  const grown = new Set([650]);
  const after = sentenceFilter(grown);
  grown.add(770);
  after.add("Bugün 770 kcal kaldı. ");
  assertEquals(after.end(), "Bugün 770 kcal kaldı.");
  // the answer ends at the last whole sentence within 2,000 characters
  const long = sentenceFilter(known);
  long.add("Sebzeyi bol tut. ".repeat(200));
  const shown = long.end();
  assert(shown.length <= 2000 && shown.length > 1980 && shown.endsWith("tut."), `${shown.length}`);
});

Deno.test("chat", async (t) => {
  const emails: string[] = [];
  const reference = async (options: { storyDay?: boolean; history?: boolean } = {}) => {
    const email = `chat-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, options);
    return { id, email, token: await signIn(email) };
  };

  try {
    const deniz = await reference();
    // Another user with rows that must never reach Deniz's tools.
    const other = await reference();
    await meal(other.id, "2026-12-28", "dinner", 700, "Gizli mantı tabağı");
    const ownFood = await admin.from("foods").insert({
      owner_id: other.id,
      name_tr: "Gizli tarif köftesi",
      category: "protein",
      portion_label_tr: "1 porsiyon",
      portion_g: 150,
      kcal: 330,
      protein_g: 25,
      carbs_g: 5,
      fat_g: 22,
      fiber_g: 0,
      sugar_g: 1,
      sodium_mg: 400,
    });
    if (ownFood.error) throw ownFood.error;

    await t.step("a message: the documented stream, both messages stored", async () => {
      const model = withModel(() => CHAT_PLAIN);
      const reply = await ask(model.fn, deniz.token);
      assertEquals([reply.status, reply.type], [200, "text/event-stream"]);
      const { text: streamed, done } = answer(reply.events);
      assertEquals(streamed, CHAT_PLAIN);
      assert(reply.events.length > 2, "streamed in parts");

      const stored = await messagesOf(deniz.id);
      assertEquals(stored.map(({ id: _, ...m }) => m), [
        {
          role: "user",
          content: QUESTION,
          template: null,
          local_date: "2026-12-28",
          slot: null,
          action: null,
        },
        {
          role: "assistant",
          content: CHAT_PLAIN,
          template: null,
          local_date: "2026-12-28",
          slot: null,
          action: null,
        },
      ]);
      assertEquals(done, { message_id: stored[1]!.id, action: null });

      const calls = await aiCalls(deniz.id);
      assertEquals(calls.length, 1);
      assertObjectMatch(calls[0]!, {
        route: "chat",
        model: "claude-haiku-5-5",
        ok: true,
        local_date: await localDateOf(deniz.id),
      });
    });

    await t.step(
      "the request: two cached system blocks, seven strict tools, the context then the message",
      async () => {
        const model = withModel(() => "Tamam.");
        await ask(model.fn, deniz.token, "Bugün ne kadar kaldı?");
        const { system, tools, tool_choice, messages } = model.sent[0]!;
        assertEquals(system, [
          { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
          { type: "text", text: CHAT_SYSTEM, cache_control: { type: "ephemeral" } },
        ]);
        assertEquals(tools!.map((tool) => [tool.name, tool.strict]), [
          ["get_day", true],
          ["get_summary", true],
          ["get_menu", true],
          ["search_foods", true],
          ["meal_budget", true],
          ["remember_preference", true],
          ["suggest_action", true],
        ]);
        assertEquals(tool_choice, { type: "auto" });
        // The first exchange is history now; the new message comes last, after the context.
        assertEquals(messages.map((m) => m.role), ["user", "assistant", "user"]);
        assertEquals(messages[0]!.content, QUESTION);
        assertEquals(messages[1]!.content, CHAT_PLAIN);
        const last = messages[2]!.content as { type: string; text: string }[];
        assertEquals(last.length, 2);
        assert(last[0]!.text.startsWith("<user_context>"));
        assert(last[0]!.text.includes('"left_kcal":770'));
        assert(last[0]!.text.includes('"budget_kcal":650'));
        assertEquals(last[1]!.text, "Bugün ne kadar kaldı?");
        for (const identity of ["Deniz", deniz.email, deniz.id]) {
          assert(!JSON.stringify(messages).includes(identity), `the request contains ${identity}`);
        }
      },
    );

    await t.step(
      "history: the last 20 messages, from a user message on, roles alternating",
      async () => {
        const fresh = await reference();
        const roles = Array.from({ length: 23 }, (_, i) => (i % 2 === 0 ? "user" : "assistant"));
        roles[10] = "assistant"; // three answers in a row: 9, 10, 11
        const rows = roles.map((role, i) => ({
          user_id: fresh.id,
          role,
          content: `[mesaj ${String(i).padStart(2, "0")}]`,
          local_date: "2026-12-27",
          created_at: new Date(Date.UTC(2026, 11, 27, 9, i)).toISOString(),
        }));
        const inserted = await admin.from("chat_messages").insert(rows);
        if (inserted.error) throw inserted.error;
        const model = withModel(() => "Tamam.");
        await ask(model.fn, fresh.token);
        const messages = model.sent[0]!.messages;
        const sentRoles = messages.map((m) => m.role);
        assertEquals(sentRoles[0], "user");
        assertEquals(sentRoles.at(-1), "user");
        sentRoles.forEach((role, i) => i > 0 && assert(role !== sentRoles[i - 1], "alternating"));
        const all = JSON.stringify(messages);
        // The last 20 are 03 to 22; 03 is an answer before any question, so it is left out.
        for (let i = 0; i < 23; i++) {
          const marker = `[mesaj ${String(i).padStart(2, "0")}]`;
          assertEquals(all.includes(marker), i >= 4, marker);
        }
      },
    );

    await t.step("the user's active notes are in the context (FR-046)", async () => {
      const notes = await admin.from("dietitian_notes").insert([
        {
          user_id: deniz.id,
          kind: "pattern",
          key: "dinner_over_budget",
          text: "Akşam yemeklerinde porsiyonu aşmaya yatkın (12 günde 4 kez).",
          evidence: { count: 4, period_days: 12 },
        },
        { user_id: deniz.id, kind: "preference", key: "chat_gone", text: "Eski bir not." },
      ]).select("id, key");
      if (notes.error) throw notes.error;
      await admin.from("dietitian_notes").update({ deleted_at: new Date().toISOString() })
        .eq("key", "chat_gone").eq("user_id", deniz.id);
      const model = withModel(() => "Tamam.");
      await ask(model.fn, deniz.token);
      const context = JSON.stringify(model.sent[0]!.messages.at(-1)!.content);
      assert(context.includes("porsiyonu aşmaya yatkın"));
      assert(!context.includes("Eski bir not"));
    });

    await t.step(
      "tools read only the caller's rows, also when the model passes another user's id",
      async () => {
        const model = withModel((_sent, n) =>
          n === 0
            ? {
              content: [
                call("t_day", "get_day", { date: "2026-12-28" }),
                call("t_sum", "get_summary", { from: "2026-12-22", to: "2026-12-28" }),
                call("t_secret", "search_foods", { query: "Gizli tarif" }),
                call("t_search", "search_foods", { query: "mercimek" }),
                call("t_other", "get_day", { date: "2026-12-28", user_id: other.id }),
                call("t_budget", "meal_budget", { slot: "dinner" }),
                call("t_menu", "get_menu", { date: "2026-12-29" }),
              ],
              stop_reason: "tool_use",
            }
            : "Tamam."
        );
        const reply = await ask(model.fn, deniz.token, "Bugün ne yedim?");
        assertEquals(answer(reply.events).text, "Tamam.");
        assertEquals(model.sent.length, 2);
        const results = toolResults(model.sent[1]!);
        assertEquals(results.size, 7, "all results of the turn in one message");

        const day = JSON.parse(results.get("t_day")!.content);
        assertEquals(day.meals.map((m: { title: string }) => m.title), [
          "Menemen, peynir, ekmek",
          "Mercimek çorbası, ızgara tavuk",
          "Yoğurt, ceviz",
        ]);
        assertObjectMatch(day, {
          target_kcal: 2050,
          eaten_kcal: 1280,
          left_kcal: 770,
          water_ml: 1250, // agent.md: get_day returns the day's water
        });
        const summary = JSON.parse(results.get("t_sum")!.content);
        assertObjectMatch(summary, { logged_days: 1, target_kcal: 2050 });
        assertEquals(summary.weigh_ins.map((w: { date: string }) => w.date), [
          "2026-12-24",
          "2026-12-26",
          "2026-12-28",
        ]);
        assertEquals(JSON.parse(results.get("t_secret")!.content), [], "another user's own food");
        assert(JSON.parse(results.get("t_search")!.content).length > 0, "the food list");
        assertObjectMatch(results.get("t_other")!, { is_error: true });
        assert(results.get("t_other")!.content.startsWith("invalid input"));
        assertEquals(JSON.parse(results.get("t_budget")!.content), {
          slot: "dinner",
          time: "19:30",
          budget_kcal: 650,
          left_today_kcal: 770,
        });
        assertEquals(JSON.parse(results.get("t_menu")!.content).menu, null, "Deniz has no menu");

        const all = JSON.stringify([...results.values()]);
        for (const secret of ["Gizli", other.id]) {
          assert(!all.includes(secret), `a tool result contains ${secret}`);
        }
      },
    );

    await t.step(
      "remember_preference writes a preference note the user sees; once; not after a delete",
      async () => {
        const preference = "Tavuğu kırmızı ete tercih ediyor.";
        const remember = () =>
          withModel((_sent, n) =>
            n === 0
              ? {
                content: [call("t_pref", "remember_preference", { text: preference })],
                stop_reason: "tool_use",
              }
              : "Not ettim."
          );
        const first = remember();
        assertEquals(
          answer((await ask(first.fn, deniz.token, "Tavuğu severim.")).events).text,
          "Not ettim.",
        );
        const user = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: `Bearer ${deniz.token}` } },
          },
        );
        const seen = await user.from("dietitian_notes").select("id, kind, text, deleted_at")
          .eq("kind", "preference").is("deleted_at", null);
        if (seen.error) throw seen.error;
        assertEquals(seen.data.map((n) => [n.kind, n.text]), [["preference", preference]]);

        const again = remember();
        await ask(again.fn, deniz.token, "Tavuğu severim dedim.");
        assertEquals(toolResults(again.sent[1]!).get("t_pref")!.content, "Already in the notes.");

        // The user deletes it (board 26); the dietitian does not write it again (FR-045).
        const deleted = await user.from("dietitian_notes")
          .update({ deleted_at: new Date().toISOString() }).eq("id", seen.data[0]!.id);
        if (deleted.error) throw deleted.error;
        const third = remember();
        await ask(third.fn, deniz.token, "Tavuğu severim.");
        assertObjectMatch(toolResults(third.sent[1]!).get("t_pref")!, { is_error: true });
        const after = await user.from("dietitian_notes").select("id").eq("kind", "preference")
          .is("deleted_at", null);
        assertEquals(after.data, []);
      },
    );

    await t.step("suggest_action ends up in done and in the stored message", async () => {
      const model = withModel((_sent, n) =>
        n === 0
          ? {
            content: [
              text("Tabak gelince bakalım."),
              call("t_action", "suggest_action", { action: "open_scan" }),
            ],
            stop_reason: "tool_use",
          }
          : "Fotoğrafını çekmeyi unutma."
      );
      const reply = await ask(model.fn, deniz.token);
      const { text: streamed, done } = answer(reply.events);
      assertEquals(streamed, "Tabak gelince bakalım. Fotoğrafını çekmeyi unutma.");
      assertEquals(done.action, "open_scan");
      const stored = (await messagesOf(deniz.id)).find((m) => m.id === done.message_id)!;
      assertEquals([stored.content, stored.action], [streamed, "open_scan"]);
    });

    await t.step("the tool loop stops after five rounds and the model answers", async () => {
      const fresh = await reference();
      const model = withModel((sent, n) =>
        sent.tool_choice?.type === "none" ? "Şimdilik bu kadar." : {
          content: [call(`t_${n}`, "get_menu", { date: "2026-12-29" })],
          stop_reason: "tool_use",
        }
      );
      const reply = await ask(model.fn, fresh.token);
      assertEquals(answer(reply.events).text, "Şimdilik bu kadar.");
      assertEquals(model.sent.map((s) => s.tool_choice?.type), [
        ...Array(MAX_TOOL_ROUNDS).fill("auto"),
        "none",
      ]);
      assertEquals((await aiCalls(fresh.id)).length, MAX_TOOL_ROUNDS + 1);
      assertEquals((await messagesOf(fresh.id)).map((m) => m.role), ["user", "assistant"]);
    });

    await t.step(
      "a sentence with a calorie number that is not in the data is neither shown nor stored",
      async () => {
        const model = withModel(() =>
          "Akşam için 650 kcal ayırdım. Bence 1.200 kcal sana yeter. Afiyet olsun."
        );
        const reply = await ask(model.fn, deniz.token);
        const { text: streamed, done } = answer(reply.events);
        assertEquals(streamed, "Akşam için 650 kcal ayırdım. Afiyet olsun.");
        const stored = (await messagesOf(deniz.id)).find((m) => m.id === done.message_id)!;
        assertEquals(stored.content, streamed);
      },
    );

    await t.step("an answer over 2,000 characters ends at the last whole sentence", async () => {
      const model = withModel(() => "Sebzeyi bol tut, ekmeği az tut. ".repeat(100).trim());
      const { text: streamed, done } = answer((await ask(model.fn, deniz.token)).events);
      assert(streamed.length <= 2000 && streamed.length > 1900, `${streamed.length}`);
      assert(streamed.endsWith("tut."));
      const stored = (await messagesOf(deniz.id)).find((m) => m.id === done.message_id)!;
      assertEquals(stored.content, streamed);
    });

    await t.step("a refusal is ai_unavailable and stores no message", async () => {
      const fresh = await reference();
      const refusal = withModel(() => ({ content: [], stop_reason: "refusal" }));
      const reply = await ask(refusal.fn, fresh.token);
      assertEquals([reply.status, reply.code], [503, "ai_unavailable"]);

      // After a first sentence was streamed: an error event, no done, nothing stored.
      const late = withModel((_sent, n) =>
        n === 0
          ? {
            content: [
              text("Bir bakayım. Önce menüne bakıyorum."),
              call("t_menu", "get_menu", { date: "2026-12-29" }),
            ],
            stop_reason: "tool_use",
          }
          : { content: [], stop_reason: "refusal" }
      );
      const partial = await ask(late.fn, fresh.token);
      assertEquals(partial.status, 200);
      assertEquals(partial.events.map((e) => e.event), ["delta", "error"]);
      assertEquals(partial.events[0]!.data, { text: "Bir bakayım." });
      assertObjectMatch(partial.events[1]!.data, { error: { code: "ai_unavailable" } });

      assertEquals(await messagesOf(fresh.id), []);
      assertEquals((await aiCalls(fresh.id)).map((c) => c.ok), [false, true, false]);
    });

    await t.step("sync writes the messages due now, each once (boards 21 and 25)", async () => {
      const morning = await reference({ storyDay: false });
      assertEquals((await sync(handler, morning.token, at("07:50"))).status, 204);
      assertEquals((await sync(handler, morning.token, at("07:50"))).status, 204);
      await Promise.all(
        [at("07:55"), at("07:56")].map((time) => sync(handler, morning.token, time)),
      );
      assertEquals((await messagesOf(morning.id)).map(({ id: _, ...m }) => m), [
        {
          role: "assistant",
          content: "Günaydın Deniz. Bugünkü hedefin 2.050 kcal.",
          template: "morning",
          local_date: "2026-12-28",
          slot: null,
          action: null,
        },
        {
          role: "assistant",
          content:
            "Kahvaltıya 10 dakika var. Bugün 2.050 kcal hakkın kaldı, kahvaltı için 480 kcal ayırdım.",
          template: "pre_meal",
          local_date: "2026-12-28",
          slot: "breakfast",
          action: "open_scan",
        },
      ]);

      const evening = await reference(); // the story day: three meals, dinner not logged
      for (const time of ["19:15", "19:40", "20:05", "21:00", "21:40", "23:59"]) {
        assertEquals((await sync(handler, evening.token, at(time))).status, 204, time);
      }
      for (const time of ["19:15", "20:05", "21:40"]) await sync(handler, evening.token, at(time));
      assertEquals(
        (await messagesOf(evening.id)).map((m) => [m.template, m.slot, m.content, m.action]),
        [
          [
            "pre_meal",
            "dinner",
            "Akşam yemeğine 15 dakika var. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.",
            "open_scan",
          ],
          [
            "missed_meal",
            "dinner",
            "Akşam yemeği kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim.",
            "open_scan",
          ],
          [
            "evening",
            null,
            "Bugün 3 öğün kaydettin: toplam 1.280 kcal, hedefin 2.050 kcal.",
            null,
          ],
        ],
      );
      assertEquals((await aiCalls(evening.id)).length, 0, "no model call");
    });

    await t.step(
      "the menu: get_menu reads the day's menu meals, the morning greeting names its breakfast",
      async () => {
        const user = await reference({ storyDay: false });
        const menu = await admin.from("weekly_menus").insert({
          user_id: user.id,
          week_start: "2026-12-28",
          target_kcal: 2050,
          status: "ready",
        }).select("id").single();
        if (menu.error) throw menu.error;
        const item = (
          name: string,
          portion_label: string,
          kcal: number,
          protein_g: number,
        ) => ({
          food_id: null,
          name,
          portion_label,
          grams: 100,
          kcal,
          protein_g,
          carbs_g: 10,
          fat_g: 10,
        });
        const meals = await admin.from("menu_meals").insert([
          {
            user_id: user.id,
            menu_id: menu.data.id,
            day: "2026-12-28",
            slot: "lunch",
            title: "Mercimek çorbası, ızgara tavuk, bulgur",
            items: [
              item("Mercimek çorbası", "1 kase (250 g)", 149, 7.8),
              item("Izgara tavuk göğsü", "130 g", 224, 33.8),
            ],
            kcal: 373,
            note: null,
          },
          {
            user_id: user.id,
            menu_id: menu.data.id,
            day: "2026-12-28",
            slot: "breakfast",
            title: "Menemen, beyaz peynir, ekmek",
            items: [
              item("Beyaz peynir", "1 dilim (30 g)", 80, 4.3),
              item("Menemen", "1 porsiyon (220 g)", 283, 14),
            ],
            kcal: 363,
            note: "Menemeni az yağla pişir.",
          },
        ]);
        if (meals.error) throw meals.error;

        // Board 25: the breakfast's main dish (its item with the most protein) in the greeting.
        assertEquals(
          (await sync(handler, user.token, at("07:50"))).status,
          204,
        );
        const [morning] = await messagesOf(user.id);
        assertEquals(
          morning!.content,
          "Günaydın Deniz. Bugünkü hedefin 2.050 kcal. Kahvaltıda menemen var.",
        );

        const model = withModel((_sent, n) =>
          n === 0
            ? {
              content: [
                call("t_today", "get_menu", { date: "2026-12-28" }),
                call("t_next", "get_menu", { date: "2027-01-04" }),
              ],
              stop_reason: "tool_use",
            }
            : "Tamam."
        );
        await ask(model.fn, user.token, "Bugün menüde ne var?");
        const results = toolResults(model.sent[1]!);
        assertEquals(JSON.parse(results.get("t_today")!.content), {
          date: "2026-12-28",
          menu: {
            status: "ready",
            meals: [
              {
                slot: "breakfast",
                title: "Menemen, beyaz peynir, ekmek",
                kcal: 363,
                dishes: [
                  { name: "Beyaz peynir", portion: "1 dilim (30 g)", kcal: 80 },
                  { name: "Menemen", portion: "1 porsiyon (220 g)", kcal: 283 },
                ],
                note: "Menemeni az yağla pişir.",
              },
              {
                slot: "lunch",
                title: "Mercimek çorbası, ızgara tavuk, bulgur",
                kcal: 373,
                dishes: [
                  {
                    name: "Mercimek çorbası",
                    portion: "1 kase (250 g)",
                    kcal: 149,
                  },
                  { name: "Izgara tavuk göğsü", portion: "130 g", kcal: 224 },
                ],
                note: null,
              },
            ],
          },
        });
        assertEquals(
          JSON.parse(results.get("t_next")!.content).menu,
          null,
          "no menu that week",
        );
      },
    );

    await t.step(
      "get_summary still covers the days before a plan changed at a weigh-in (D51)",
      async () => {
        const user = await reference({ history: true });
        const plan = referencePlan();
        const faster = macros(1850, 80);
        const changed = await admin.rpc("weigh_in", {
          p_user_id: user.id,
          p_local_date: "2026-12-28",
          p_weight_kg: 90.9,
          p_plan: {
            ...plan,
            start_date: "2026-12-28",
            start_weight_kg: 90.9,
            deficit_kcal: 750,
            target_kcal: 1850,
            protein_g: faster.protein,
            carbs_g: faster.carbs,
            fat_g: faster.fat,
            target_date: "2027-04-19",
          },
        });
        if (changed.error) throw changed.error;
        const model = withModel((_sent, n) =>
          n === 0
            ? {
              content: [
                call("t_week", "get_summary", {
                  from: "2026-12-21",
                  to: "2026-12-27",
                }),
              ],
              stop_reason: "tool_use",
            }
            : "Tamam."
        );
        await ask(model.fn, user.token, "Geçen hafta nasıldı?");
        const week = JSON.parse(
          toolResults(model.sent[1]!).get("t_week")!.content,
        );
        assertObjectMatch(week, {
          target_kcal: 1850,
          logged_days: 7,
          planned: 28,
        });
      },
    );

    await t.step(
      "get_summary up to today does not count today's meals still to come (finding 6)",
      async () => {
        const user = await reference(); // the story day at 19:34: dinner not logged, still open
        const model = withModel((_sent, n) =>
          n === 0
            ? {
              content: [
                call("t_today", "get_summary", { from: "2026-12-28", to: "2026-12-28" }),
                call("t_late", "get_summary", { from: "2026-12-27", to: "2026-12-27" }),
              ],
              stop_reason: "tool_use",
            }
            : "Tamam."
        );
        await ask(model.fn, user.token, "Bugün planda mıyım?");
        const results = toolResults(model.sent[1]!);
        // breakfast, lunch and snack are logged; dinner (19:30) is open until 21:30
        assertObjectMatch(JSON.parse(results.get("t_today")!.content), { on_plan: 3, planned: 3 });
        // a past day keeps its four planned meals, logged or not
        assertObjectMatch(JSON.parse(results.get("t_late")!.content), { on_plan: 0, planned: 4 });
      },
    );

    await t.step(
      "search_foods takes five from food_search: the user's own, then names that start with the query, then the shortest",
      async () => {
        const user = await reference();
        const own = await admin.from("foods").insert({
          owner_id: user.id,
          name_tr: "Annemin uzun adlı ev yapımı pilavı",
          category: "grain",
          portion_label_tr: "1 tabak",
          portion_g: 200,
          kcal: 300,
          protein_g: 6,
          carbs_g: 55,
          fat_g: 6,
          fiber_g: 1,
          sugar_g: 0,
          sodium_mg: 300,
        });
        if (own.error) throw own.error;
        const query = "Pİ"; // more than twenty foods of the list contain it; İ is folded
        const { data: expected, error } = await admin.rpc("food_search", {
          p_query: query,
          p_lang: "tr",
          p_limit: 5,
          p_user_id: user.id,
        });
        if (error) throw error;
        const model = withModel((_sent, n) =>
          n === 0
            ? { content: [call("t_pi", "search_foods", { query })], stop_reason: "tool_use" }
            : "Tamam."
        );
        await ask(model.fn, user.token, "Pilav kaç kalori?");
        const found = JSON.parse(toolResults(model.sent[1]!).get("t_pi")!.content) as {
          name: string;
          own: boolean;
        }[];
        assertEquals(found.length, 5);
        assertEquals(found[0], {
          ...found[0]!,
          name: "Annemin uzun adlı ev yapımı pilavı",
          own: true,
        });
        // Pişi, Piyaz, Pirinç pilavı start with "pi", shortest first; then the shortest others.
        assertEquals(found.slice(1, 4).map((f) => f.name), ["Pişi", "Piyaz", "Pirinç pilavı"]);
        assertEquals(
          found.map((f) => f.name),
          (expected as { name_tr: string }[]).map((f) => f.name_tr),
        );
      },
    );

    await t.step(
      "the evening summary after two logged days under 70% checks in and does not praise",
      async () => {
        const thin = await reference({ storyDay: false });
        for (const date of ["2026-12-27", "2026-12-28"]) {
          for (const slot of ["breakfast", "lunch", "snack", "dinner"]) {
            await meal(thin.id, date, slot, 300); // 1,200 a day, under 70% of 2,050
          }
        }
        assertEquals((await sync(handler, thin.token, at("21:40"))).status, 204);
        const [summary] = await messagesOf(thin.id);
        assertEquals(
          summary!.content,
          eveningMessage("tr", { meals: 4, eatenKcal: 1200, targetKcal: 2050, underEating: true }),
        );
        assert(summary!.content.includes("hedefinin epey altında"));
        assert(!PRAISE.test(summary!.content), summary!.content);
      },
    );

    await t.step("consent, subscription and the daily cap return their codes", async () => {
      const user = await reference();
      const { fn, sent } = withModel(() => "Tamam.");
      const consent = {
        user_id: user.id,
        kind: "health_data",
        text_version: config.consentTextVersions.health_data,
      };
      await admin.from("consents").insert({ ...consent, granted: false });
      assertEquals((await ask(fn, user.token)).code, "consent_required");
      const synced = await sync(fn, user.token, at("19:15"));
      assertEquals([synced.status, synced.code], [403, "consent_required"]);
      await admin.from("consents").insert({ ...consent, granted: true });

      await admin.from("subscriptions").delete().eq("user_id", user.id);
      const unpaid = await ask(fn, user.token);
      assertEquals([unpaid.status, unpaid.code], [402, "subscription_required"]);
      assertEquals((await sync(fn, user.token, at("19:15"))).status, 204, "sync calls no model");

      const capped = await reference();
      const row = {
        user_id: capped.id,
        route: "chat",
        model: "claude-haiku-5-5",
        latency_ms: 1,
        ok: true,
        local_date: await localDateOf(capped.id),
      };
      await admin.from("ai_calls").insert(
        Array.from({ length: config.dailyCaps.chat! }, () => row),
      );
      const limited = await ask(fn, capped.token);
      assertEquals([limited.status, limited.code, limited.json.error.limit], [
        429,
        "daily_limit",
        100,
      ]);

      for (
        const body of [
          { message: "", local_time: STORY_EVENING },
          { message: "x".repeat(2001), local_time: STORY_EVENING },
          { message: QUESTION },
          { sync: false, local_time: STORY_EVENING },
        ]
      ) {
        assertEquals((await post(fn, user.token, body)).code, "invalid", JSON.stringify(body));
      }
      assertEquals(
        (await post(fn, "", { message: QUESTION, local_time: STORY_EVENING })).code,
        "unauthorized",
      );
      assertEquals(sent.length, 0, "no model call");
    });

    await t.step("D37: with AI_STUB=1 and no key the canned chat cases answer", async () => {
      const key = Deno.env.get("ANTHROPIC_API_KEY");
      Deno.env.delete("ANTHROPIC_API_KEY");
      Deno.env.set("AI_STUB", "1");
      try {
        const stubbed = await reference();
        const plain = await post(handler, stubbed.token, {
          message: QUESTION,
          local_time: STORY_EVENING,
        }, {
          "x-stub-case": "plain",
        });
        assertEquals(answer(plain.events).text, CHAT_PLAIN);
        const tool = await post(handler, stubbed.token, {
          message: QUESTION,
          local_time: STORY_EVENING,
        }, {
          "x-stub-case": "tool",
        });
        const { text: toolText, done } = answer(tool.events);
        assertEquals(
          toolText,
          "Bir bakayım. Akşam için 650 kcal ayırdım. Tabak gelince fotoğrafını çek, birlikte bakalım.",
        );
        assertEquals(done.action, "open_scan");
        const refuse = await post(handler, stubbed.token, {
          message: QUESTION,
          local_time: STORY_EVENING,
        }, {
          "x-stub-case": "refuse",
        });
        assertEquals([refuse.status, refuse.code], [503, "ai_unavailable"]);
        assertEquals((await aiCalls(stubbed.id)).map((c) => [c.model, c.ok]), [
          ["stub", true],
          ["stub", true],
          ["stub", true],
          ["stub", false],
        ]);
      } finally {
        Deno.env.delete("AI_STUB");
        if (key) Deno.env.set("ANTHROPIC_API_KEY", key);
      }
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});

Deno.test("chat tools in Ramadan mode: meal_budget and get_summary follow the fasting day (D78)", async () => {
  const { buildUserContext } = await import("../../functions/_shared/context.ts");
  const { chatTools } = await import("../../functions/_shared/chatTools.ts");
  const { RAMADAN_DATE } = await import("../fixtures/reference.ts");
  const email = `chat-${crypto.randomUUID()}@example.com`;
  try {
    // the fixture's test times (imsak 06:14, iftar 18:16) and its 800 kcal sahur at 05:10
    const id = await createReference(email, { ramadan: true, storyDay: false });
    const at = `${RAMADAN_DATE}T17:00:00+03:00`;
    const { tools } = chatTools(id, at, await buildUserContext(id, at));
    const run = async (name: string, input: unknown) =>
      JSON.parse(await tools.find((t) => t.definition.name === name)!.run(input) as string);
    assertEquals(await run("meal_budget", { slot: "iftar" }), {
      slot: "iftar",
      time: "18:16",
      budget_kcal: 900,
      left_today_kcal: 1250,
    });
    assertEquals(await run("meal_budget", { slot: "sahur" }), {
      slot: "sahur",
      logged_today: true,
    });
    // today: the sahur on plan, iftar and the snack still to come (not missed)
    const today = await run("get_summary", { from: RAMADAN_DATE, to: RAMADAN_DATE });
    assertEquals([today.on_plan, today.planned], [1, 1]);
  } finally {
    await removeUser(email);
  }
});

Deno.test("sync on a fasting day: sahur, iftar and the evening snack; nothing during the fast (D80)", async () => {
  const { addDays: plus } = await import("../../functions/_shared/rules.ts");
  const { RAMADAN_DATE } = await import("../fixtures/reference.ts");
  const email = `chat-${crypto.randomUUID()}@example.com`;
  try {
    // The fixture's test times for 16 February: imsak 06:13, iftar 18:17, so sahur at 05:28 and
    // the evening snack at 20:17 (rules.ts ramadanMealTimes); nothing is logged that day.
    const id = await createReference(email, { ramadan: true, storyDay: false });
    const token = await signIn(email);
    const day = plus(RAMADAN_DATE, 1);
    const times = [
      "04:00", // before the greeting (sahur − 60)
      "04:40", // the greeting
      "05:18", // 10 minutes before sahur
      "06:00", // sahur missed, before imsak
      "06:13", // imsak: from here nothing until iftar − 15
      "10:00",
      "18:00",
      "18:05", // 12 minutes before iftar
      "18:50", // iftar missed
      "20:05", // 12 minutes before the evening snack
      "20:50", // the evening snack missed
      "21:40", // the evening summary
    ];
    for (const time of times) {
      assertEquals((await sync(handler, token, `${day}T${time}:00+03:00`)).status, 204, time);
    }
    assertEquals((await messagesOf(id)).map((m) => [m.template, m.slot, m.content]), [
      ["morning", null, "Hayırlı sahurlar Deniz. Bugünkü hedefin 2.050 kcal."],
      [
        "pre_meal",
        "sahur",
        "Sahura 10 dakika var. Bugün 2.050 kcal hakkın kaldı, sahur için 800 kcal ayırdım.",
      ],
      ["missed_meal", "sahur", "Sahur kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim."],
      [
        "pre_meal",
        "iftar",
        "İftara 12 dakika var. Bugün 2.050 kcal hakkın kaldı, iftar için 1.350 kcal ayırdım.",
      ],
      ["missed_meal", "iftar", "İftar kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim."],
      [
        "pre_meal",
        "evening_snack",
        "Ara öğüne 12 dakika var. Bugün 2.050 kcal hakkın kaldı, ara öğün için 530 kcal ayırdım.",
      ],
      [
        "missed_meal",
        "evening_snack",
        "Ara öğün kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim.",
      ],
      ["evening", null, "Bugün kayıtlı öğün görünmüyor. Yediklerini eklemek istersen buradayım."],
    ]);

    // A day without the city's times (outside ramadan_times): no message is timed by the
    // stand-ins, so only the evening summary.
    const outside = plus(RAMADAN_DATE, 10);
    for (const time of ["04:40", "05:18", "06:00", "12:00", "18:05", "18:50", "20:50", "21:40"]) {
      await sync(handler, token, `${outside}T${time}:00+03:00`);
    }
    assertEquals(
      (await messagesOf(id)).filter((m) => m.local_date === outside).map((m) => m.template),
      ["evening"],
    );
    assert(SYSTEM.includes("When profile.ramadan is true the user fasts"), "the system prompt");
  } finally {
    await removeUser(email);
  }
});
