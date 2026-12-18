// The food search of the app and of the chat tool search_foods (D65): food_search(p_query,
// p_lang, p_limit, p_user_id) against the local stack. Turkish letters fold (İ I ı i are one
// letter, ç is c, ş is s, and so on), a user sees the shared list and their own foods only, and
// rows come own foods first, then names that start with the query, then the shortest.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/food_search.test.ts

import { assert, assertEquals } from "jsr:@std/assert@1.0.19";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.0";
import { admin, createReference, removeUser, signIn } from "./fixtures/reference.ts";

type Food = Record<string, unknown> & { id: string; name_tr: string; owner_id: string | null };

async function asUser(email: string): Promise<{ id: string; db: SupabaseClient }> {
  const id = await createReference(email, { storyDay: false });
  const token = await signIn(email);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  return { id, db };
}

async function search(
  db: SupabaseClient,
  p_query: string,
  more: { p_lang?: string; p_limit?: number; p_user_id?: string } = {},
): Promise<Food[]> {
  const { data, error } = await db.rpc("food_search", { p_query, ...more });
  if (error) throw error;
  return data as Food[];
}

/** The folding the tests compare with: what a Turkish reader takes for the same letters. */
const fold = (s: string) =>
  s.replace(/[İIı]/g, "i").toLowerCase().replace(
    /[şçğöüâîû]/g,
    (c) => "scgouaiu"["şçğöüâîû".indexOf(c)]!,
  );

const ownFood = (owner_id: string, name_tr: string) => ({
  owner_id,
  name_tr,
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

Deno.test("food_search", async (t) => {
  const emails = [
    `search-a-${crypto.randomUUID()}@example.com`,
    `search-b-${crypto.randomUUID()}@example.com`,
  ];
  try {
    const a = await asUser(emails[0]!);
    const b = await asUser(emails[1]!);
    const { error } = await admin.from("foods").insert([
      ownFood(a.id, "Annemin ıspanaklı pilavı"),
      ownFood(b.id, "Gizli ıspanak tarifi"),
    ]);
    if (error) throw error;

    await t.step(
      "İ, I, ı and i are one letter: ISPANAK, ıspanak, ispanak find the same rows",
      async () => {
        const results = await Promise.all(
          ["ISPANAK", "ıspanak", "ispanak", "Ispanak", "İSPANAK"].map((q) => search(a.db, q)),
        );
        const ids = results.map((rows) => rows.map((r) => r.id));
        assert(ids[0]!.length >= 6, `${ids[0]!.length} rows`); // five dishes of the list and A's own
        for (const other of ids.slice(1)) assertEquals(other, ids[0]);
        assert(results[0]!.every((r) => fold(r.name_tr).includes("ispanak")));
      },
    );

    await t.step("corba finds the çorba dishes; MERCİMEK finds mercimek çorbası", async () => {
      const soups = await search(a.db, "corba");
      assert(soups.length >= 10, `${soups.length} soups`);
      assert(soups.every((r) => fold(r.name_tr).includes("corba")));
      assertEquals(soups.map((r) => r.id), (await search(a.db, "ÇORBA")).map((r) => r.id));
      const lentil = await search(a.db, "MERCİMEK");
      assert(lentil.some((r) => r.slug === "mercimek_corbasi"));
      assertEquals(lentil.map((r) => r.id), (await search(a.db, "mercimek")).map((r) => r.id));
      assertEquals(
        (await search(a.db, "  sehriyeli   tavuk ")).map((r) => r.slug),
        ["tavuk_corbasi"],
        "spaces collapsed, ş typed as s",
      );
    });

    await t.step("a user's own foods first, never another user's", async () => {
      const rows = await search(a.db, "ıspanak");
      assertEquals(rows[0]!.name_tr, "Annemin ıspanaklı pilavı");
      assert(rows.slice(1).every((r) => r.owner_id === null));
      assert(!rows.some((r) => r.name_tr === "Gizli ıspanak tarifi"), "B's own food");
      assertEquals((await search(b.db, "ıspanak"))[0]!.name_tr, "Gizli ıspanak tarifi");
      // The service role names the user it searches for, as the chat tool does.
      const forA = await search(admin, "ıspanak", { p_user_id: a.id });
      assertEquals(forA.map((r) => r.id), rows.map((r) => r.id));
      const forB = await search(a.db, "ıspanak", { p_user_id: b.id });
      assert(forB.every((r) => r.owner_id === null), "A asking for B gets the shared list only");
    });

    await t.step("then names that start with the query, then the shortest", async () => {
      // "pi": A's own food, then Pişi, Piyaz, Pirinç pilavı (they start with it, shortest
      // first), then the names that only contain it, shortest first.
      const rows = await search(a.db, "pi", { p_limit: 100 });
      assertEquals(rows[0]!.name_tr, "Annemin ıspanaklı pilavı");
      const shared = rows.slice(1);
      const key = (r: Food) => [fold(r.name_tr).startsWith("pi") ? 0 : 1, r.name_tr.length];
      for (let i = 1; i < shared.length; i++) {
        const [p0, l0] = key(shared[i - 1]!);
        const [p1, l1] = key(shared[i]!);
        assert(
          p0! < p1! || (p0 === p1 && l0! <= l1!),
          `${shared[i - 1]!.name_tr} before ${shared[i]!.name_tr}`,
        );
      }
      assert(shared.some((r) => key(r)[0] === 0) && shared.some((r) => key(r)[0] === 1));
      assertEquals(shared[0]!.name_tr, "Pişi", "the shortest name that starts with pi");
    });

    await t.step("p_lang en and de search their own column and name_tr", async () => {
      const slugs = async (q: string, p_lang: string) =>
        (await search(a.db, q, { p_lang })).map((r) => r.slug);
      assert((await slugs("LINSEN", "de")).includes("mercimek_corbasi"));
      assert((await slugs("lentil", "en")).includes("mercimek_corbasi"));
      assert((await slugs("mercimek", "en")).includes("mercimek_corbasi"), "name_tr as well");
      assertEquals(await slugs("lentil", "tr"), [], "a Turkish user searches name_tr only");
      assertEquals(await slugs("linsen", "en"), []);
    });

    await t.step(
      "p_limit; fewer than two letters return nothing; % and _ are letters",
      async () => {
        assertEquals((await search(a.db, "an", { p_limit: 3 })).length, 3);
        assertEquals((await search(a.db, "an")).length, 30, "30 by default");
        for (const q of ["", "a", " ı ", "  "]) assertEquals(await search(a.db, q), [], `"${q}"`);
        assertEquals(await search(a.db, "%%"), []);
        assertEquals(await search(a.db, "p_l"), []);
      },
    );

    await t.step("each row carries the columns of foods, brand included", async () => {
      const [row] = await search(a.db, "mercimek çorbası", { p_limit: 1 });
      for (
        const column of [
          "id",
          "owner_id",
          "barcode",
          "brand",
          "name_en",
          "portion_label_tr",
          "portion_g",
          "kcal",
          "sodium_mg",
        ]
      ) {
        assert(column in row!, column);
      }
    });

    await t.step("search_name folds and is not callable without a session", async () => {
      const { data } = await admin.rpc("search_name", {
        p_text: "  İÇ   PİLAV  Şehriyeli ĞÜÖ âîû ",
      });
      assertEquals(data, "ic pilav sehriyeli guo aiu");
      const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
      const denied = await anon.rpc("food_search", { p_query: "pilav" });
      assertEquals(denied.error?.message, "permission denied for function food_search");
    });
  } finally {
    for (const email of emails) await removeUser(email);
  }
});
