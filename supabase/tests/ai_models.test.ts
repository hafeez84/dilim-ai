// The table ai_models (migrations 0017 and 0018, decisions.md D120) is server only: neither anon nor a
// signed-in user reads or writes it; the service role finds the six routes.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/ai_models.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { admin, removeUser, signIn } from "./fixtures/reference.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

Deno.test("ai_models: only the service role reads or writes it", async () => {
  const email = `f53-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  try {
    const token = await signIn(email);
    const clients = {
      anon: createClient(url, anon, options),
      user: createClient(url, anon, {
        ...options,
        global: { headers: { Authorization: `Bearer ${token}` } },
      }),
    };
    for (const [who, db] of Object.entries(clients)) {
      const read = await db.from("ai_models").select("model, model_unpaid");
      assert(read.error !== null || read.data?.length === 0, `${who} read the table`);
      const insert = await db.from("ai_models").insert({ route: "plate", model: "x:free" });
      assert(insert.error !== null, `${who} inserted`);
      const update = await db.from("ai_models").update({ model: "evil" }).eq("route", "plate")
        .select();
      assert(update.error !== null || update.data?.length === 0, `${who} updated`);
      const unpaid = await db.from("ai_models").update({ model_unpaid: "evil" }).eq(
        "route",
        "plate",
      )
        .select();
      assert(unpaid.error !== null || unpaid.data?.length === 0, `${who} updated model_unpaid`);
      const del = await db.from("ai_models").delete().eq("route", "plate").select();
      assert(del.error !== null || del.data?.length === 0, `${who} deleted`);
    }
    const { data, error } = await admin.from("ai_models").select("route, model, model_unpaid")
      .order("route");
    assertEquals(error, null);
    assertEquals(
      data!.map((r) => r.route),
      ["chat", "label", "list", "menu", "plate", "review", "text"],
    );
    assert(data!.every((r) => typeof r.model === "string" && r.model.length > 0));
    assert(data!.every((r) => r.model_unpaid === null), "nothing seeded for non-paying users");
  } finally {
    await removeUser(email);
  }
});
