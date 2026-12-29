// account (contracts/api.md, `POST account`: export, delete, support, and dev-purchase of D66)
// against the local stack: the handler is called directly with real sessions (D24) and a mail
// sender that records instead of sending (no e-mail provider is chosen; nothing leaves this
// machine). The guarantee claim has its own file, guarantee.test.ts. The users are deleted at the
// end, and their rows and files with them.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/account.test.ts

import { assert, assertEquals, assertMatch } from "jsr:@std/assert@1.0.19";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { config } from "../../functions/_shared/config.ts";
import { createHandler, type Mail, removeFolder } from "../../functions/account/handler.ts";
import { admin, createReference, removeUser, signIn } from "../fixtures/reference.ts";

const SUPPORT = "destek@example.com";

function recorder() {
  const sent: Mail[] = [];
  const fn = createHandler({
    mail: (mail) => {
      sent.push(mail);
      return Promise.resolve(true);
    },
    supportEmail: SUPPORT,
  });
  return { sent, fn };
}

async function call(
  fn: (req: Request) => Promise<Response>,
  token: string | null,
  body: unknown,
) {
  const res = await fn(
    new Request("http://localhost/functions/v1/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

function throwIf(error: unknown) {
  if (error) throw error;
}

/** The owner column of each table in the export (export_user: profiles by id). */
const OWNERS: Record<string, string> = {
  profiles: "id",
  foods: "owner_id",
  groups: "owner_id",
  reports: "reporter_id",
  blocks: "blocker_id",
};
const ownerOf = (table: string) => OWNERS[table] ?? "user_id";

Deno.test("account", async (t) => {
  const emails = [0, 1].map((n) => `account-${n}-${crypto.randomUUID()}@example.com`) as [
    string,
    string,
  ];
  const [a, b] = await Promise.all(
    emails.map((email) => createReference(email, { menu: true })),
  ) as [string, string];
  const [tokenA, tokenB] = await Promise.all(emails.map(signIn)) as [
    string,
    string,
  ];
  // Rows in the tables the fixture leaves empty, for both users: a support message, a claim, an
  // own food, a saved meal, a note, a chat message, and a dietitian's list with a swap (D154 (4)).
  const { data: food, error: foodError } = await admin.from("foods").select("id")
    .eq("slug", "izgara_hindi").single();
  throwIf(foodError);
  for (const id of [a, b]) {
    const list = await admin.from("dietitian_lists").insert({
      user_id: id,
      slots: [],
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
    }).select("id").single();
    throwIf(list.error);
    throwIf(
      (await admin.from("list_swaps").insert({
        user_id: id,
        list_id: list.data!.id,
        local_date: "2026-12-28",
        slot: 5,
        option: 1,
        item: 1,
        food_id: food!.id,
        multiple: 1,
      })).error,
    );
    throwIf(
      (await admin.from("support_messages").insert({
        user_id: id,
        body: "Merhaba",
      })).error,
    );
    throwIf(
      (await admin.from("guarantee_claims").insert({
        user_id: id,
        started_on: "2026-12-17",
        amount: 849.99,
        currency: "TRY",
        status: "rejected",
        resolved_at: new Date().toISOString(),
      })).error,
    );
    throwIf(
      (await admin.from("foods").insert({
        owner_id: id,
        name_tr: "Annemin kuru fasulyesi",
        category: "mixed",
        portion_label_tr: "1 kase",
        portion_g: 250,
        kcal: 310,
        protein_g: 15,
        carbs_g: 40,
        fat_g: 10,
        fiber_g: 12,
        sugar_g: 3,
        sodium_mg: 600,
      })).error,
    );
    throwIf(
      (await admin.from("chat_messages").insert({
        user_id: id,
        role: "assistant",
        content: "Günaydın Deniz.",
        local_date: "2026-12-28",
      })).error,
    );
  }

  try {
    await t.step("without a session: 401", async () => {
      const { fn } = recorder();
      assertEquals((await call(fn, null, { action: "export" })).status, 401);
    });

    await t.step(
      "an unknown action is 404, as if it did not exist",
      async () => {
        const { fn } = recorder();
        const res = await call(fn, tokenA, { action: "nonsense" });
        assertEquals([res.status, res.body.error.code], [404, "not_found"]);
        assertEquals(
          (await call(fn, tokenA, {})).status,
          400,
          "no action at all",
        );
      },
    );

    let link = "";
    await t.step(
      "export: a private file of the user's rows, its link mailed to them",
      async () => {
        const { sent, fn } = recorder();
        const before = Date.now();
        const res = await call(fn, tokenA, { action: "export" });
        assertEquals(res.status, 202);
        const expires = Date.parse(res.body.expires_at);
        const days = (expires - before) / 86_400_000;
        assert(
          days > config.exportDays - 0.01 && days < config.exportDays + 0.01,
          `${days} days`,
        );

        assertEquals(sent.length, 1);
        assertEquals(sent[0]!.to, emails[0]);
        link = /https?:\/\/\S+/.exec(sent[0]!.text)?.[0] ?? "";
        assertMatch(link, /\/storage\/v1\/object\/sign\/exports\//);
        assert(sent[0]!.text.includes(a), "the path names the user's folder");
        // The signed link's token expires with the file's 7 days.
        const token = new URL(link).searchParams.get("token")!;
        const claims = JSON.parse(
          atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/")),
        );
        assertEquals(claims.exp - claims.iat, config.exportDays * 86_400);

        const { data: files } = await admin.storage.from("exports").list(a);
        assertEquals(files?.length, 1, "one file in the user's folder");
      },
    );

    await t.step(
      "export: every table's rows of the user and nobody else's",
      async () => {
        const res = await fetch(link);
        assertEquals(res.status, 200);
        const text = await res.text();
        const file = JSON.parse(text);
        assertEquals(file.user_id, a);
        assert(!text.includes(b), "B's id is nowhere in A's export");
        const tables: Record<string, Record<string, unknown>[]> = file.tables;
        for (
          const name of [
            "profiles",
            "consents",
            "plans",
            "weigh_ins",
            "subscriptions",
            "meals",
            "meal_items",
            "water_logs",
            "exercise_logs",
            "activity_days",
            "weekly_menus",
            "menu_meals",
            "foods",
            "chat_messages",
            "guarantee_claims",
            "support_messages",
            "dietitian_lists",
            "list_swaps",
          ]
        ) {
          assert(tables[name]?.length, `${name} has A's rows`);
        }
        for (const [name, rows] of Object.entries(tables)) {
          const owner = ownerOf(name);
          assert(
            rows.every((row) => row[owner] === a),
            `${name}: only A's rows`,
          );
          const { count, error } = await admin.from(name).select("*", {
            count: "exact",
            head: true,
          })
            .eq(owner, a);
          throwIf(error);
          assertEquals(rows.length, count, `${name}: all of A's rows`);
        }
      },
    );

    await t.step(
      "export: a session cannot reach the file without the link",
      async () => {
        const db = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { Authorization: `Bearer ${tokenA}` } },
          },
        );
        const { data: files } = await admin.storage.from("exports").list(a);
        const path = `${a}/${files![0]!.name}`;
        assert(
          (await db.storage.from("exports").download(path)).error,
          "A without the link",
        );
      },
    );

    await t.step(
      "support: stored with the user and mailed to support",
      async () => {
        const { sent, fn } = recorder();
        const message = "Aboneliğim görünmüyor, yardım eder misiniz?";
        const res = await call(fn, tokenA, { action: "support", message });
        assertEquals(res.status, 202);
        const { data } = await admin.from("support_messages").select("id, body")
          .eq("user_id", a).eq("body", message);
        assertEquals(data, [{ id: res.body.id, body: message }]);
        assertEquals(sent.length, 1);
        assertEquals(sent[0]!.to, SUPPORT);
        assert(
          sent[0]!.text.includes(a) && sent[0]!.text.includes(emails[0]),
          "user attached",
        );
        assert(sent[0]!.text.includes(message));

        for (const bad of ["", "   ", "a".repeat(2001)]) {
          const invalid = await call(fn, tokenA, {
            action: "support",
            message: bad,
          });
          assertEquals(invalid.status, 400, JSON.stringify(bad));
        }
        assertEquals(sent.length, 1);
      },
    );

    await t.step(
      "support: no support address configured, still stored",
      async () => {
        const sent: Mail[] = [];
        const fn = createHandler({
          mail: (mail) => {
            sent.push(mail);
            return Promise.resolve(true);
          },
          supportEmail: null,
        });
        const res = await call(fn, tokenA, {
          action: "support",
          message: "İkinci mesaj",
        });
        assertEquals(res.status, 202);
        assertEquals(sent, []);
      },
    );

    await t.step(
      "dev-purchase: 404 without DEV_PURCHASES=1, as if it did not exist",
      async () => {
        const { fn } = recorder();
        Deno.env.delete("DEV_PURCHASES");
        for (const flag of [undefined, "0", "true"]) {
          if (flag) Deno.env.set("DEV_PURCHASES", flag);
          const res = await call(fn, tokenB, {
            action: "dev-purchase",
            product: "yearly",
            kind: "trial",
          });
          assertEquals(
            [res.status, res.body.error.code],
            [404, "not_found"],
            String(flag),
          );
          const bad = await call(fn, tokenB, {
            action: "dev-purchase",
            product: "weekly",
          });
          assertEquals(bad.status, 404, "an invalid body too");
        }
        Deno.env.delete("DEV_PURCHASES");
        const { data } = await admin.from("subscriptions").select("status").eq(
          "user_id",
          b,
        ).single();
        assertEquals(data?.status, "trial", "the fixture's trial, untouched");
      },
    );

    await t.step(
      "dev-purchase: trial, purchase, cancel, restore, resume, expire as the webhook writes",
      async () => {
        const { fn } = recorder();
        Deno.env.set("DEV_PURCHASES", "1");
        try {
          throwIf(
            (await admin.from("subscriptions").delete().eq("user_id", b)).error,
          );
          const buy = (body: Record<string, unknown>) =>
            call(fn, tokenB, { action: "dev-purchase", ...body });
          const day = 86_400_000;

          const start = Date.now();
          const trial = await buy({ product: "yearly", kind: "trial" });
          assertEquals(trial.status, 200);
          const s1 = trial.body.subscription;
          assertEquals([s1.status, s1.product, s1.cancelled, s1.first_amount], [
            "trial",
            "dilim_ai_yearly",
            false,
            null,
          ]);
          const trialDays = (Date.parse(s1.expires_at) - start) / day;
          assert(
            Math.abs(trialDays - config.trialDays) < 0.01,
            `${trialDays} days`,
          );
          assert(
            Math.abs(Date.parse(s1.started_at) - start) < 60_000,
            "started now",
          );

          const paid = await buy({ product: "yearly", kind: "purchase" });
          const s2 = paid.body.subscription;
          assertEquals(
            [s2.status, s2.first_amount, s2.currency, s2.started_at],
            [
              "active",
              849.99,
              "TRY",
              s1.started_at,
            ],
          );
          assert(Date.parse(s2.expires_at) - Date.now() > 364 * day, "a year");

          const cancelled = await buy({ kind: "cancel" });
          const s3 = cancelled.body.subscription;
          assertEquals([s3.status, s3.cancelled, s3.expires_at], [
            "active",
            true,
            s2.expires_at,
          ]);

          const restored = await buy({ kind: "restore" });
          assertEquals(
            restored.body.subscription,
            s3,
            "restore changes nothing the store holds",
          );

          // Board 104's "Aboneliği sürdür": renewal back on, as the store's UNCANCELLATION does.
          const resumed = await buy({ kind: "resume" });
          assertEquals(resumed.status, 200);
          const r = resumed.body.subscription;
          assertEquals([r.status, r.cancelled, r.expires_at, r.first_amount], [
            "active",
            false,
            s2.expires_at,
            849.99,
          ]);
          const again = await buy({ kind: "resume" });
          assertEquals([again.status, again.body.error.code], [400, "invalid"], "not cancelled");
          await buy({ kind: "cancel" });

          const expired = await buy({ kind: "expire" });
          const s4 = expired.body.subscription;
          assertEquals([s4.status, s4.first_amount], ["expired", 849.99]);
          assert(Date.parse(s4.expires_at) <= Date.now());

          const { data: row } = await admin.from("subscriptions").select("*")
            .eq("user_id", b)
            .single();
          assertEquals(row.status, "expired", "written to the table");
          assertEquals((await buy({ kind: "resume" })).status, 400, "the period has ended");
          throwIf(
            (await admin.from("subscriptions").update({
              status: "active",
              cancelled: true,
              expires_at: new Date(Date.now() - 60_000).toISOString(),
            }).eq("user_id", b)).error,
          );
          assertEquals((await buy({ kind: "resume" })).status, 400, "cancelled, period over");

          assertEquals(
            (await buy({ product: "weekly", kind: "trial" })).status,
            400,
          );
          assertEquals(
            (await buy({ product: "yearly", kind: "gift" })).status,
            400,
          );
          throwIf(
            (await admin.from("subscriptions").delete().eq("user_id", b)).error,
          );
          assertEquals(
            (await buy({ kind: "cancel" })).status,
            400,
            "nothing to cancel",
          );
          assertEquals((await buy({ kind: "resume" })).status, 400, "nothing to resume");
          assertEquals((await buy({ kind: "restore" })).body, {
            subscription: null,
          });
        } finally {
          Deno.env.delete("DEV_PURCHASES");
        }
      },
    );

    await t.step(
      "delete: files, rows and the user go; sign-in no longer finds it",
      async () => {
        const { fn } = recorder();
        const photo = new Blob([new Uint8Array(4)], { type: "image/jpeg" });
        for (const id of [a, b]) {
          throwIf(
            (await admin.storage.from("plates").upload(
              `${id}/plate.jpg`,
              photo,
            )).error,
          );
        }
        // Folders below the user's folder (the policy refuses them now; older files may exist).
        for (const path of [`${a}/sub/deep.jpg`, `${a}/sub/more/deeper.jpg`]) {
          throwIf((await admin.storage.from("plates").upload(path, photo)).error);
        }
        // As the app calls it: supabase-js functions.invoke must read the empty 204 without an
        // error (a content type on an empty body made it fail, though everything was deleted).
        const app = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              headers: { Authorization: `Bearer ${tokenA}` },
              fetch: (input, init) => fn(new Request(input, init)),
            },
          },
        );
        const deleted = await app.functions.invoke("account", { body: { action: "delete" } });
        assertEquals(deleted.error, null);
        assertEquals(deleted.response?.status, 204);

        for (const bucket of ["plates", "exports"]) {
          assertEquals(
            (await admin.storage.from(bucket).list(a)).data,
            [],
            `${bucket}: A's files`,
          );
        }
        assert(
          (await admin.auth.admin.getUserById(a)).error,
          "the auth user is gone",
        );
        const { data: rows } = await admin.rpc("export_user", { p_user_id: a });
        for (
          const [name, list] of Object.entries(
            rows as Record<string, unknown[]>,
          )
        ) {
          assertEquals(list, [], name);
        }
        const anon = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          {
            auth: { persistSession: false, autoRefreshToken: false },
          },
        );
        const otp = await anon.auth.signInWithOtp({
          email: emails[0],
          options: { shouldCreateUser: false },
        });
        assert(otp.error, "no code is sent for the deleted address");

        // B is untouched.
        assertEquals(
          (await admin.storage.from("plates").list(b)).data?.length,
          1,
        );
        const { count } = await admin.from("meals").select("*", {
          count: "exact",
          head: true,
        })
          .eq("user_id", b);
        assert((count ?? 0) > 0, "B's meals");
      },
    );

    await t.step("export and support are limited per user and 24 hours (D105)", async () => {
      for (
        const [action, cap, body] of [
          ["export", config.rateLimits.export, { action: "export" }],
          ["support", config.rateLimits.support, { action: "support", message: "merhaba" }],
        ] as const
      ) {
        const { sent, fn } = recorder();
        const rows = Array.from({ length: cap }, () => ({ user_id: b, action }));
        throwIf((await admin.from("rate_slots").insert(rows)).error);
        const res = await call(fn, tokenB, body);
        assertEquals([res.status, res.body.error.code, res.body.error.limit], [
          429,
          "daily_limit",
          cap,
        ]);
        assertEquals(sent.length, 0, `${action}: nothing mailed`);
      }
    });
  } finally {
    await admin.storage.from("plates").remove([
      `${a}/plate.jpg`,
      `${b}/plate.jpg`,
    ]);
    const { data } = await admin.storage.from("exports").list(a);
    if (data?.length) {
      await admin.storage.from("exports").remove(
        data.map((f) => `${a}/${f.name}`),
      );
    }
    for (const email of emails) await removeUser(email);
  }
});

Deno.test("removeFolder: files that stay after its rounds are an error (D109)", async () => {
  const storage = {
    // A listing that never empties: the file is "removed" and listed again.
    list: () => Promise.resolve({ data: [{ id: "f", name: "a.jpg" }], error: null }),
    remove: () => Promise.resolve({ data: [], error: null }),
  };
  let thrown: unknown;
  await removeFolder(storage as never, "user").catch((err) => thrown = err);
  assert(thrown, "answered success with files left");
});
