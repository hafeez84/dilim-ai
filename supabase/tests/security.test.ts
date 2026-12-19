// The holes of the security review r2 (D101) as attacks against the local stack; each step fails
// without migration 0013 and passes with it.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/security.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { admin } from "./fixtures/reference.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const emails: string[] = [];

/** A user with a session from the e-mail code, as the app signs in. */
async function user(name: string) {
  const email = `f40-${name}-${crypto.randomUUID().slice(0, 8)}@example.com`;
  emails.push(email);
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const client = createClient(url, anon, options);
  const { data, error } = await client.auth.verifyOtp({
    email,
    token: link.data.properties.email_otp,
    type: "email",
  });
  if (error || !data.session) throw error ?? new Error("no session");
  return { id: link.data.user.id, email, client };
}

async function cleanUp() {
  for (const email of emails) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (!link.error) await admin.auth.admin.deleteUser(link.data.user.id);
  }
}

Deno.test("security", async (t) => {
  try {
    await t.step("1: no sign-up with a password; the e-mail code still creates users", async () => {
      const email = `f40-takeover-${crypto.randomUUID().slice(0, 8)}@example.com`;
      emails.push(email);
      const attacker = createClient(url, anon, options);
      const signUp = await attacker.auth.signUp({ email, password: "attacker-password-1" });
      assert(signUp.error !== null || signUp.data.session === null, "a session was given");
      // The victim signs in with the code: a user is created, and the password is not theirs.
      const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
      if (link.error) throw link.error;
      const victim = createClient(url, anon, options);
      const code = await victim.auth.verifyOtp({
        email,
        token: link.data.properties.email_otp,
        type: "email",
      });
      assert(code.data.session !== null, "the code sign-in works");
      const login = await createClient(url, anon, options).auth.signInWithPassword({
        email,
        password: "attacker-password-1",
      });
      assert(login.error !== null && login.data.session === null, "the attacker's password works");
    });

    await t.step("2: a file in a sub-folder or of another type is refused in plates", async () => {
      const a = await user("plates");
      const plates = a.client.storage.from("plates");
      const jpeg = new Blob([new Uint8Array(100)], { type: "image/jpeg" });
      assertEquals((await plates.upload(`${a.id}/ok.jpg`, jpeg)).error, null, "a plate");
      const nested = await plates.upload(`${a.id}/sub/deep.jpg`, jpeg);
      assert(nested.error !== null, "a file in a sub-folder was accepted");
      const text = await plates.upload(
        `${a.id}/secret.jpg`,
        new Blob(["text"], { type: "text/plain" }),
      );
      assert(text.error !== null, "text/plain was accepted");
      const big = await plates.upload(
        `${a.id}/big.jpg`,
        new Blob([new Uint8Array(7 * 1024 * 1024)], { type: "image/jpeg" }),
      );
      assert(big.error !== null, "7 MiB was accepted");
    });

    await t.step("3: a person who blocked you does not appear in your profiles", async () => {
      const [a, b] = [await user("blocker"), await user("blocked")];
      for (const [u, name] of [[a, "A"], [b, "B"]] as const) {
        const { error } = await admin.from("profiles").insert({
          id: u.id,
          sex: "male",
          birth_date: "1996-03-14",
          height_cm: 178,
          workouts: "0-2",
          goal: "lose",
          target_weight_kg: 80,
          display_name: name,
        });
        if (error) throw error;
      }
      const group = await a.client.from("groups").insert({ name: "f40", owner_id: a.id })
        .select("id, invite_token").single();
      if (group.error) throw group.error;
      const join = await b.client.rpc("join_group", { p_token: group.data.invite_token });
      if (join.error) throw join.error;
      const before = await b.client.rpc("group_profile", { p_user: a.id });
      assertEquals(before.data?.length, 1, "the member sees the owner before the block");
      const block = await a.client.from("blocks").insert({ blocker_id: a.id, blocked_id: b.id });
      if (block.error) throw block.error;
      const after = await b.client.rpc("group_profile", { p_user: a.id });
      assertEquals(after.data?.length, 0, "the blocked person still sees the blocker");
      const listed = await b.client.from("public_profiles").select("user_id").eq("user_id", a.id);
      assertEquals(listed.data?.length, 0, "public_profiles lists the blocker");
      const mine = await a.client.rpc("group_profile", { p_user: b.id });
      assertEquals(mine.data?.length, 1, "the blocker still sees the blocked person (board 98)");
    });

    await t.step("5: reserve_ai_call is atomic and counts a rolling 24 hours", async () => {
      const a = await user("cap");
      const reserve = () =>
        admin.rpc("reserve_ai_call", { p_user_id: a.id, p_route: "plate", p_cap: 5 });
      const results = await Promise.all(Array.from({ length: 20 }, reserve));
      assertEquals(results.filter((r) => r.data === true).length, 5, "parallel calls pass the cap");
      // A real row replaces a reservation; an old row (yesterday's date) still counts in 24 hours.
      const other = await user("cap2");
      const old = new Date(Date.now() - 23 * 3_600_000).toISOString();
      await admin.from("ai_calls").insert({
        user_id: other.id,
        route: "plate",
        model: "m",
        latency_ms: 1,
        ok: true,
        local_date: "2020-01-01",
        created_at: old,
      });
      const r = await admin.rpc("reserve_ai_call", {
        p_user_id: other.id,
        p_route: "plate",
        p_cap: 1,
      });
      assertEquals(r.data, false, "a call 23 hours ago counts whatever its local_date");
    });

    await t.step("7: exercise_logs.kcal is bounded", async () => {
      const a = await user("exercise");
      const log = (kcal: number) =>
        a.client.from("exercise_logs").insert({
          user_id: a.id,
          local_date: "2026-12-19",
          kind: "walk",
          minutes: 30,
          intensity: "light",
          kcal,
        });
      assertEquals((await log(120)).error, null);
      assert((await log(2_000_000_000)).error !== null, "2 billion kcal accepted");
    });
  } finally {
    await cleanUp();
  }
});
