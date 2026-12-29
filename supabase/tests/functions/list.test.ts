// list-read and list-swap (D152, contracts/api.md) against the local stack, for the reference
// user (Deniz, who eats no seafood) with Selin's synthetic list as the stubbed model's reading
// (listRoute.ts SELIN_READING): the handlers are called directly with a real session and the real
// SDK on a fake `fetch`, so nothing leaves the machine. The users made here are deleted at the end.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/

import { assert, assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { SYSTEM } from "../../functions/_shared/prompts/system.ts";
import { LIST_SYSTEM, SELIN_READING } from "../../functions/_shared/listRoute.ts";
import { fakeClient, type Sent } from "../../functions/_shared/stub.ts";
import { createHandler } from "../../functions/list-read/handler.ts";
import { handler as swapHandler } from "../../functions/list-swap/handler.ts";
import { admin, createReference, removeUser, signIn } from "../fixtures/reference.ts";

type Body = Record<string, unknown>;

async function post(fn: (req: Request) => Promise<Response>, token: string, body: unknown) {
  const res = await fn(
    new Request("http://localhost/functions/v1/list", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  );
  const json = await res.json();
  return { status: res.status, code: json.error?.code as string | undefined, body: json as Body };
}

/** The app's client for a signed-in user: row-level security applies. */
const userClient = (token: string) =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

const photo = () => ({
  kind: "photo",
  image: { media_type: "image/jpeg", data: btoa(`list ${crypto.randomUUID()}`) },
});

Deno.test("list-read and list-swap", async (t) => {
  const emails: string[] = [];
  const reference = async () => {
    const email = `list-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, { storyDay: false });
    return { id, email, token: await signIn(email) };
  };
  const sent: Sent[] = [];
  const read = createHandler(() =>
    fakeClient((s) => {
      sent.push(s);
      return SELIN_READING;
    })
  );

  try {
    const deniz = await reference();
    let listId = "";

    await t.step("a photo: the list counted in code and stored as read", async () => {
      const reply = await post(read, deniz.token, photo());
      assertEquals(reply.status, 200);
      const slots = reply.body.slots as { title: string; options: { kcal: number }[] }[];
      assertEquals(
        slots.map((s) => [s.title, s.options.map((o) => o.kcal)]),
        [
          ["Sabah uyanınca", [0]],
          ["Kahvaltı", [348, 334, 341]],
          ["Ara öğün 1", [94, 97]],
          ["Öğle", [468, 398]],
          ["Ara öğün 2", [85, 80]],
          ["Akşam", [479, 431, 422]],
          ["Gece", [100]],
        ],
      );
      assertEquals(reply.body.day_kcal, { min: 1430, max: 1580 });
      assertEquals(reply.body.to_check, 2);
      assertEquals(reply.body.week, "3. hafta");
      listId = String(reply.body.id);

      const row = await admin.from("dietitian_lists").select().eq("id", listId).single();
      assertEquals(row.error, null);
      assertObjectMatch(row.data!, { user_id: deniz.id, status: "read", week: "3. hafta" });
      assertEquals(row.data!.slots, reply.body.slots);
      assertEquals(row.data!.notes, SELIN_READING.notes);

      const calls = await admin.from("ai_calls").select().eq("user_id", deniz.id);
      assertEquals(calls.data?.map((c) => [c.route, c.ok]), [["list", true]]);
    });

    await t.step("the request: the two system blocks and the photo, nothing of the user", () => {
      assertEquals(sent.length, 1);
      const { system, messages } = sent[0]!;
      assertEquals(system.map((b) => b.text), [SYSTEM, LIST_SYSTEM]);
      const content = messages[0]!.content as { type: string }[];
      assertEquals(content.map((c) => c.type), ["image"]);
      for (const identity of ["Deniz", deniz.email, deniz.id]) {
        assert(!JSON.stringify(messages).includes(identity), `the request contains ${identity}`);
      }
    });

    await t.step("a dark photo is unreadable", async () => {
      const dark = createHandler(() =>
        fakeClient(() => ({ quality: "dark", week: null, notes: [], slots: [] }))
      );
      const reply = await post(dark, deniz.token, photo());
      assertEquals([reply.status, reply.code], [422, "unreadable"]);
    });

    await t.step("a corrected line is counted without a model call (board 173)", async () => {
      const before = sent.length;
      const reply = await post(read, deniz.token, {
        kind: "line",
        text: "kivi yerine 2 mandalina olur",
      });
      assertEquals(reply.status, 200);
      assertObjectMatch(reply.body.item as Body, {
        status: "ok",
        amount: 2,
        name: "mandalina",
        group: "fruit",
        kcal: 80,
      });
      assertEquals(sent.length, before);
    });

    await t.step("the user confirms the list through row-level security", async () => {
      const { error } = await userClient(deniz.token).from("dietitian_lists")
        .update({ status: "confirmed", confirmed_at: new Date().toISOString() }).eq("id", listId);
      assertEquals(error, null);
    });

    await t.step("swaps for the ızgara tavuk: the hindi, no fish for Deniz", async () => {
      const reply = await post(swapHandler, deniz.token, {
        list_id: listId,
        slot: 5,
        option: 1,
        item: 1,
      });
      assertEquals(reply.status, 200);
      assertObjectMatch(reply.body.item as Body, { group: "lean_protein", kcal: 224 });
      const swaps = reply.body.swaps as Body[];
      assertEquals(
        swaps.map((s) => [s.name, s.kcal, s.delta_kcal, s.in_list]),
        [["Izgara hindi göğsü", 215, -9, true]],
      );

      const soup = await post(swapHandler, deniz.token, {
        list_id: listId,
        slot: 5,
        option: 1,
        item: 0,
      });
      assertEquals([soup.status, soup.body.swaps], [200, []]);

      const missing = await post(swapHandler, deniz.token, {
        list_id: listId,
        slot: 5,
        option: 9,
        item: 0,
      });
      assertEquals([missing.status, missing.code], [404, "not_found"]);

      // The chosen swap, kept for the day by the app.
      const { error } = await userClient(deniz.token).from("list_swaps").insert({
        user_id: deniz.id,
        list_id: listId,
        local_date: "2026-12-28",
        slot: 5,
        option: 1,
        item: 1,
        food_id: swaps[0]!.food_id as string,
        multiple: 1,
      });
      assertEquals(error, null);
    });

    await t.step("another user sees and swaps nothing of it", async () => {
      const other = await reference();
      const rows = await userClient(other.token).from("dietitian_lists").select().eq("id", listId);
      assertEquals([rows.error, rows.data], [null, []]);
      const swapRows = await userClient(other.token).from("list_swaps").select()
        .eq("list_id", listId);
      assertEquals([swapRows.error, swapRows.data], [null, []]);
      const reply = await post(swapHandler, other.token, {
        list_id: listId,
        slot: 5,
        option: 1,
        item: 1,
      });
      assertEquals([reply.status, reply.code], [404, "not_found"]);
    });

    await t.step("without health-data consent nothing is read", async () => {
      const { error } = await admin.from("consents").insert({
        user_id: deniz.id,
        kind: "health_data",
        granted: false,
        text_version: "2026-12-17",
      });
      assertEquals(error, null);
      const reply = await post(read, deniz.token, photo());
      assertEquals([reply.status, reply.code], [403, "consent_required"]);
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
