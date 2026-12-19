// barcode (contracts/api.md, `GET barcode?code=`) against the local stack: the handler is called
// directly with a real session (D24) and a fake Open Food Facts, so no test reaches the internet
// (D7, D59). The users and products created here are deleted at the end.
//
//   deno test -A --config supabase/functions/deno.json supabase/tests/functions/barcode.test.ts

import { assert, assertEquals, assertObjectMatch } from "jsr:@std/assert@1.0.19";
import { createHandler, handler } from "../../functions/barcode/handler.ts";
import { STUB_BARCODES } from "../../functions/_shared/stub.ts";
import { admin, createReference, removeUser, signIn } from "../fixtures/reference.ts";

/** Open Food Facts' answer for a product, as its API v2 sends it. */
const offProduct = (code: string, product: Record<string, unknown>) => ({
  code,
  product,
  status: 1,
  status_verbose: "product found",
});

/** Ayran of board 46 as Open Food Facts describes it: 300 ml, per 100 g 37.3 kcal. */
const AYRAN = {
  product_name: "Ayran",
  brands: "Örnek Süt, Örnek Grup",
  quantity: "300 ml",
  product_quantity: 300,
  serving_quantity: 300,
  categories_tags: ["en:dairies", "en:fermented-milk-products", "en:beverages", "en:ayran"],
  nutriments: {
    "energy-kcal_100g": 37.3,
    proteins_100g: 1.67,
    carbohydrates_100g: 2.67,
    sugars_100g: 2.67,
    fat_100g: 2.33,
    salt_100g: 0.25,
  },
};

const NOT_FOUND = { code: "", status: 0, status_verbose: "product not found" };

/** A fake Open Food Facts: `answer` gives the status and body for a code; every request is kept. */
function fakeOff(answer: (code: string) => [number, unknown]) {
  const requests: { url: string; userAgent: string | null }[] = [];
  const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    requests.push({ url, userAgent: new Headers(init?.headers).get("User-Agent") });
    const code = /\/product\/(\d+)\.json/.exec(url)?.[1] ?? "";
    const [status, body] = answer(code);
    return Promise.resolve(Response.json(body, { status }));
  };
  return { requests, fn: createHandler(() => fetch) };
}

/** A barcode no other run uses: 869 (Turkey) and ten random digits. */
const newCode = () => `869${String(Math.floor(Math.random() * 1e10)).padStart(10, "0")}`;

async function get(fn: (req: Request) => Promise<Response>, token: string | null, code: string) {
  const res = await fn(
    new Request(`http://localhost/functions/v1/barcode?code=${encodeURIComponent(code)}`, {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  );
  const json = await res.json();
  return { status: res.status, code: json.error?.code as string | undefined, body: json };
}

async function stored(code: string) {
  const { data, error } = await admin.from("foods").select().eq("barcode", code);
  if (error) throw error;
  return data;
}

Deno.test("barcode", async (t) => {
  const emails: string[] = [];
  const codes: string[] = [];
  const user = async () => {
    const email = `barcode-${crypto.randomUUID()}@example.com`;
    emails.push(email);
    const id = await createReference(email, { storyDay: false });
    return { id, token: await signIn(email) };
  };
  const code = () => {
    const c = newCode();
    codes.push(c);
    return c;
  };

  try {
    const deniz = await user();

    await t.step("a stored code returns its food without asking Open Food Facts", async () => {
      const known = code();
      const { data: food, error } = await admin.from("foods").insert({
        owner_id: null,
        barcode: known,
        brand: "Örnek",
        name_tr: "Simit",
        category: "bread",
        portion_label_tr: "1 adet",
        portion_g: 100,
        kcal: 280,
        protein_g: 9,
        carbs_g: 50,
        fat_g: 5,
        fiber_g: 2,
        sugar_g: 3,
        sodium_mg: 500,
      }).select().single();
      if (error) throw error;
      const off = fakeOff(() => [500, {}]);
      const reply = await get(off.fn, deniz.token, known);
      assertEquals(reply.status, 200);
      assertObjectMatch(reply.body.food, {
        id: food.id,
        barcode: known,
        brand: "Örnek",
        name_tr: "Simit",
        kcal: 280,
        portion_g: 100,
      });
      assertEquals(off.requests.length, 0);
    });

    await t.step(
      "an unknown code is asked once, stored as a shared food and returned",
      async () => {
        const fresh = code();
        const off = fakeOff((c) => (c === fresh ? [200, offProduct(c, AYRAN)] : [404, NOT_FOUND]));
        const reply = await get(off.fn, deniz.token, fresh);
        assertEquals(reply.status, 200);
        assertEquals(off.requests.length, 1);
        const { url, userAgent } = off.requests[0]!;
        assert(
          url.startsWith(`https://world.openfoodfacts.org/api/v2/product/${fresh}.json?fields=`),
        );
        assert(userAgent?.startsWith("Dilim AI"), `User-Agent ${userAgent}`);

        const food = reply.body.food;
        assertObjectMatch(food, {
          owner_id: null,
          barcode: fresh,
          brand: "Örnek Süt",
          name_tr: "Ayran",
          name_en: null,
          category: "dairy", // a dairy drink is dairy, not a drink
          portion_label_tr: "300 ml",
          portion_g: 300,
          kcal: 112, // board 46
          protein_g: 5,
          carbs_g: 8,
          fat_g: 7,
          fiber_g: 0,
          sugar_g: 8,
          sodium_mg: 300, // 0.25 g salt per 100 g × 400 mg × 3
        });
        assertEquals((await stored(fresh)).map((f) => f.id), [food.id]);

        const again = await get(off.fn, deniz.token, fresh);
        assertEquals([again.status, again.body.food.id], [200, food.id]);
        assertEquals(off.requests.length, 1, "asked once");
      },
    );

    await t.step("a code nobody knows is 404 not_found and nothing is stored", async () => {
      const unknown = code();
      const off = fakeOff(() => [404, NOT_FOUND]);
      const reply = await get(off.fn, deniz.token, unknown);
      assertEquals([reply.status, reply.code], [404, "not_found"]);
      assertEquals(await stored(unknown), []);
    });

    await t.step("an implausible product is not stored: not_found", async () => {
      for (
        const product of [
          { ...AYRAN, product_name: "  " }, // no name
          { ...AYRAN, nutriments: { ...AYRAN.nutriments, "energy-kcal_100g": 1200 } }, // > 900
          { ...AYRAN, nutriments: { ...AYRAN.nutriments, "energy-kcal_100g": 156 } }, // kJ as kcal
          { ...AYRAN, nutriments: { ...AYRAN.nutriments, fat_100g: 99, proteins_100g: 20 } },
          { ...AYRAN, nutriments: { "energy-kcal_100g": 37 } }, // no macros
        ]
      ) {
        const bad = code();
        const off = fakeOff((c) => [200, offProduct(c, product)]);
        const reply = await get(off.fn, deniz.token, bad);
        assertEquals([reply.status, reply.code], [404, "not_found"], JSON.stringify(product));
        assertEquals(await stored(bad), []);
      }
    });

    await t.step("a long name is cut to 80 characters, energy in kJ is converted", async () => {
      const long = code();
      const name = "Ayran ".repeat(20).trim();
      const nutriments = {
        ...AYRAN.nutriments,
        "energy-kcal_100g": undefined,
        "energy-kj_100g": 156,
      };
      const off = fakeOff((
        c,
      ) => [200, offProduct(c, { ...AYRAN, product_name: name, nutriments })]);
      const reply = await get(off.fn, deniz.token, long);
      assertEquals(reply.status, 200);
      assertEquals(reply.body.food.name_tr, name.slice(0, 80).trim());
      assertEquals(reply.body.food.kcal, 112); // 156 kJ / 4.184 = 37.3 kcal per 100 g
    });

    await t.step("Open Food Facts unreachable or refusing: not_found, nothing stored", async () => {
      const down = code();
      const failing = createHandler(() => () => Promise.reject(new TypeError("network down")));
      assertEquals((await get(failing, deniz.token, down)).code, "not_found");
      const limited = fakeOff(() => [429, {}]);
      assertEquals((await get(limited.fn, deniz.token, down)).code, "not_found");
      assertEquals(await stored(down), []);
    });

    await t.step("two lookups of the same new code at once store it once", async () => {
      const raced = code();
      // Another request stores the product while this one waits for Open Food Facts.
      const fn = createHandler(() => async () => {
        const { error } = await admin.from("foods").insert({
          owner_id: null,
          barcode: raced,
          name_tr: "Ayran",
          category: "dairy",
          portion_label_tr: "300 ml",
          portion_g: 300,
          kcal: 112,
          protein_g: 5,
          carbs_g: 8,
          fat_g: 7,
          fiber_g: 0,
          sugar_g: 8,
          sodium_mg: 300,
        });
        if (error) throw error;
        return Response.json(offProduct(raced, AYRAN));
      });
      const reply = await get(fn, deniz.token, raced);
      assertEquals(reply.status, 200);
      const rows = await stored(raced);
      assertEquals(rows.length, 1);
      assertEquals(reply.body.food.id, rows[0]!.id, "the row the other request stored");
    });

    await t.step("a user's own food with that barcode is that user's answer", async () => {
      const own = code();
      const { data: food, error } = await admin.from("foods").insert({
        owner_id: deniz.id,
        barcode: own,
        name_tr: "Ev yoğurdu",
        category: "dairy",
        portion_label_tr: "1 kase",
        portion_g: 150,
        kcal: 95,
        protein_g: 5,
        carbs_g: 7,
        fat_g: 5,
        fiber_g: 0,
        sugar_g: 7,
        sodium_mg: 60,
      }).select("id").single();
      if (error) throw error;
      const off = fakeOff(() => [404, NOT_FOUND]);
      assertEquals((await get(off.fn, deniz.token, own)).body.food.id, food.id);
      const other = await user();
      assertEquals((await get(off.fn, other.token, own)).code, "not_found", "another user's food");
    });

    await t.step(
      "a code that is not 8 to 14 digits is invalid; no session is unauthorized",
      async () => {
        const off = fakeOff(() => [404, NOT_FOUND]);
        for (const bad of ["", "1234567", "123456789012345", "86900000000a1", "8690000000012;"]) {
          assertEquals((await get(off.fn, deniz.token, bad)).code, "invalid", bad);
        }
        assertEquals((await get(off.fn, null, newCode())).code, "unauthorized");
        assertEquals(off.requests.length, 0);
      },
    );

    await t.step("AI_STUB=1: canned products answer and nothing reaches the internet", async () => {
      const key = Deno.env.get("ANTHROPIC_API_KEY");
      const realFetch = globalThis.fetch;
      Deno.env.delete("ANTHROPIC_API_KEY");
      Deno.env.set("AI_STUB", "1");
      // Only the local stack may be reached; anything else that fetches here fails the step.
      const local = new URL(Deno.env.get("SUPABASE_URL")!).host;
      const outside: string[] = [];
      globalThis.fetch = (input, init) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.host === local) return realFetch(input, init);
        outside.push(url.href);
        return Promise.reject(new Error("the stub must not reach the internet"));
      };
      try {
        await admin.from("foods").delete().eq("barcode", STUB_BARCODES.known).is("owner_id", null);
        const known = await get(handler, deniz.token, STUB_BARCODES.known);
        assertEquals(known.status, 200);
        assertObjectMatch(known.body.food, {
          barcode: STUB_BARCODES.known,
          name_tr: "Ayran",
          brand: "[MARKA]",
          portion_label_tr: "300 ml şişe",
          kcal: 112,
          protein_g: 5,
          carbs_g: 8,
          fat_g: 7,
        });
        const unknown = await get(handler, deniz.token, STUB_BARCODES.unknown);
        assertEquals([unknown.status, unknown.code], [404, "not_found"]);
        assertEquals(outside, [], "requests outside the machine");
      } finally {
        globalThis.fetch = realFetch;
        Deno.env.delete("AI_STUB");
        if (key) Deno.env.set("ANTHROPIC_API_KEY", key);
      }
    });
    await t.step("the 201st call of 24 hours is refused with daily_limit (D105)", async () => {
      const busy = await user();
      const rows = Array.from({ length: 200 }, () => ({ user_id: busy.id, action: "barcode" }));
      const filled = await admin.from("rate_slots").insert(rows);
      if (filled.error) throw filled.error;
      const off = fakeOff(() => [200, offProduct("1", AYRAN)]);
      const reply = await get(off.fn, busy.token, code());
      assertEquals([reply.status, reply.code, reply.body.error.limit], [429, "daily_limit", 200]);
      assertEquals(off.requests.length, 0, "nothing asked outside");
    });
  } finally {
    for (const email of emails) await removeUser(email);
    if (codes.length > 0) await admin.from("foods").delete().in("barcode", codes);
  }
});
