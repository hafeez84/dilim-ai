// Migration 0023 (D146, D147): the move reminder's switch in profiles.reminders and the tone of
// the reminders, both written by the user on board 58.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/move_tone.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { admin, REFERENCE, removeUser, signIn } from "./fixtures/reference.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const FIVE = { pre_meal: true, missed_meal: true, weigh_in: true, evening: true, water: false };

Deno.test("profiles: the move switch and the notification tone (0023)", async () => {
  const email = `f95-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  try {
    const inserted = await admin.from("profiles").insert({ id, ...REFERENCE.profile });
    assertEquals(inserted.error, null);
    const db = createClient(url, anon, {
      ...options,
      global: { headers: { Authorization: `Bearer ${await signIn(email)}` } },
    });
    const own = () =>
      db.from("profiles").select("reminders, notification_tone").eq("id", id).single();

    // A new profile: the move reminder off, the tone "Bana göre".
    assertEquals((await own()).data, {
      reminders: { ...FIVE, move: false },
      notification_tone: "personal",
    });

    // The user writes both (board 58).
    const update = (change: Record<string, unknown>) =>
      db.from("profiles").update(change).eq("id", id);
    assertEquals(
      (await update({ reminders: { ...FIVE, move: true }, notification_tone: "neutral" })).error,
      null,
    );
    assertEquals((await own()).data, {
      reminders: { ...FIVE, move: true },
      notification_tone: "neutral",
    });

    // Five switches without `move`, as written before 0023, still pass.
    assertEquals((await update({ reminders: FIVE })).error, null);

    // Refused: a move switch that is not true or false, a seventh switch, an unknown tone.
    for (
      const change of [
        { reminders: { ...FIVE, move: "yes" } },
        { reminders: { ...FIVE, move: true, walk: true } },
        { notification_tone: "loud" },
      ]
    ) {
      const { error } = await update(change);
      assert(error?.code === "23514", `accepted ${JSON.stringify(change)}`);
    }
  } finally {
    await removeUser(email);
  }
});
