// Migration 0026 (D160): the consents `analytics` and `renewal` a user writes, the renewal
// reminder's chat template, and retention_sweep, the daily cron's deletion of support messages
// after 2 years, ai_calls after 1 year and replaced dietitian's lists 12 months after replacement.
// The sweep runs with the real clock: only rows made old here (and truly old ones) go.
//
//   supabase db reset && deno test -A --config supabase/functions/deno.json supabase/tests/legal.test.ts

import { assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { admin, createReference, removeUser, signIn } from "./fixtures/reference.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

function throwIf(error: unknown) {
  if (error) throw error;
}

Deno.test("0026: consents, the renewal template and the retention sweep", async (t) => {
  const email = `legal-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const id = await createReference(email, { storyDay: false });
  try {
    const db = createClient(url, anon, {
      ...options,
      global: { headers: { Authorization: `Bearer ${await signIn(email)}` } },
    });

    await t.step("the user records the analytics choice and a renewal confirmation", async () => {
      for (const kind of ["analytics", "renewal"]) {
        const { error } = await db.from("consents")
          .insert({ user_id: id, kind, granted: true, text_version: "2026-12-30" });
        assertEquals(error, null, kind);
      }
      const { data } = await db.from("consents").select("kind, text_version")
        .in("kind", ["analytics", "renewal"]).order("kind");
      assertEquals(data, [
        { kind: "analytics", text_version: "2026-12-30" },
        { kind: "renewal", text_version: "2026-12-30" },
      ]);
    });

    await t.step("chat_messages takes the renewal template", async () => {
      const { error } = await admin.from("chat_messages").insert({
        user_id: id,
        role: "assistant",
        content: "Yıllık aboneliğin yenilenir.",
        template: "renewal",
        local_date: "2027-01-10",
      });
      assertEquals(error, null);
    });

    await t.step("a session cannot run the sweep", async () => {
      const { error } = await db.rpc("retention_sweep", { p_now: new Date().toISOString() });
      assertEquals(error?.code, "42501");
    });

    // Rows just past and just inside each period.
    throwIf(
      (await admin.from("support_messages").insert([
        { user_id: id, body: "eski", created_at: ago(2 * 365 + 2) },
        { user_id: id, body: "yeni", created_at: ago(2 * 365 - 2) },
      ])).error,
    );
    const call = { user_id: id, route: "chat", model: "stub", latency_ms: 1, ok: true };
    throwIf(
      (await admin.from("ai_calls").insert([
        { ...call, created_at: ago(367), local_date: ago(367).slice(0, 10) },
        { ...call, created_at: ago(363), local_date: ago(363).slice(0, 10) },
      ])).error,
    );
    const list = (replaced_at: string | null) => ({
      user_id: id,
      slots: [],
      status: replaced_at ? "replaced" : "confirmed",
      confirmed_at: ago(800),
      replaced_at,
    });
    const lists = await admin.from("dietitian_lists")
      .insert([list(ago(370)), list(ago(360)), list(null)]).select("id");
    throwIf(lists.error);
    const [oldList, recentList, currentList] = lists.data!.map((l) => l.id as string);

    await t.step("retention_sweep deletes only what is past its period", async () => {
      const { data, error } = await admin.rpc("retention_sweep", {
        p_now: new Date().toISOString(),
      });
      throwIf(error);
      // Other users' truly old rows may go too; this user's count is checked below.
      assertEquals(typeof data.support_messages, "number");

      const support = await admin.from("support_messages").select("body").eq("user_id", id);
      assertEquals(support.data, [{ body: "yeni" }], "support messages: 2 years");
      const calls = await admin.from("ai_calls").select("id").eq("user_id", id);
      assertEquals(calls.data?.length, 1, "ai_calls: 1 year");
      const left = await admin.from("dietitian_lists").select("id").eq("user_id", id);
      assertEquals(
        left.data!.map((l) => l.id).sort(),
        [recentList, currentList].sort(),
        "replaced lists: 12 months after replacement; the confirmed one stays",
      );
      assertEquals(left.data!.some((l) => l.id === oldList), false);
    });

    await t.step("a second sweep finds nothing more", async () => {
      const { data, error } = await admin.rpc("retention_sweep", {
        p_now: new Date().toISOString(),
      });
      throwIf(error);
      assertEquals(data, { support_messages: 0, ai_calls: 0, dietitian_lists: 0 });
    });
  } finally {
    await removeUser(email);
  }
});
