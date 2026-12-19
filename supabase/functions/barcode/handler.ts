// GET barcode?code= (contracts/api.md; research.md section 6; D59): the food of a packaged
// product's barcode. A code stored in foods (a shared product, or the caller's own food with that
// barcode) is answered from there; an unknown code is asked of Open Food Facts once, checked,
// stored as a shared food with its barcode and returned; a code nobody knows is 404 not_found,
// which sends the app to the label photo or manual entry. No model call, so no consent,
// subscription or cap check (FR-081 keeps barcode logging free). The fetch is a parameter so that
// tests and the stub (AI_STUB=1) never reach the internet.

import { z } from "zod";
import { per100Problems, rounded } from "../_shared/foods.ts";
import { admin, checkRateLimit, handle, HttpError, json } from "../_shared/guard.ts";
import type { FoodCategory } from "../_shared/rules.ts";
import { productStubFetch } from "../_shared/stub.ts";

/** The columns the app gets, as the foods table has them. */
const FOOD = "id, owner_id, barcode, brand, name_tr, name_en, name_de, category, " +
  "portion_label_tr, portion_label_en, portion_label_de, portion_g, kcal, protein_g, carbs_g, " +
  "fat_g, fiber_g, sugar_g, sodium_mg";

const Code = z.string().regex(/^\d{8,14}$/); // EAN-8, UPC-A, EAN-13, GTIN-14

// Open Food Facts asks for a User-Agent that names the app and, before launch, a contact.
const OFF_FIELDS = "product_name,product_name_tr,product_name_en,product_name_de,brands," +
  "quantity,product_quantity,serving_size,serving_quantity,categories_tags,nutriments";
const USER_AGENT = "Dilim AI - server - 1.0 - scan";
const TIMEOUT_MS = 8000;

/** Open Food Facts' category tags, in order: the first that matches gives the food's category
 * (a dairy drink such as ayran is dairy before it is a beverage); otherwise mixed. */
const CATEGORIES: readonly [tag: string, category: FoodCategory][] = [
  ["en:dairies", "dairy"],
  ["en:breads", "bread"],
  ["en:sweet-snacks", "sweet"],
  ["en:confectioneries", "sweet"],
  ["en:biscuits-and-cakes", "sweet"],
  ["en:fats", "fat"],
  ["en:nuts", "fat"],
  ["en:meats", "protein"],
  ["en:fishes", "protein"],
  ["en:eggs", "protein"],
  ["en:legumes", "protein"],
  ["en:fruits", "fruit"],
  ["en:vegetables", "vegetable"],
  ["en:cereals-and-potatoes", "grain"],
];

const per100 = z.number().min(0).max(100);
const text = z.string().trim().optional().catch(undefined);

/** The part of a product the app uses, with the checks a stored food must pass: a name and
 * plausible values per 100 g (foods.ts per100Problems). */
const Product = z.object({
  product_name: text,
  product_name_tr: text,
  product_name_en: text,
  product_name_de: text,
  brands: text,
  quantity: text,
  product_quantity: z.coerce.number().optional().catch(undefined),
  serving_size: text,
  serving_quantity: z.coerce.number().optional().catch(undefined),
  categories_tags: z.array(z.string()).optional().catch(undefined),
  nutriments: z.object({
    "energy-kcal_100g": z.number().min(0).optional(),
    "energy-kj_100g": z.number().min(0).optional(),
    proteins_100g: per100,
    carbohydrates_100g: per100,
    fat_100g: per100,
    sugars_100g: per100.optional(),
    fiber_100g: per100.optional(),
    salt_100g: per100.optional(),
    sodium_100g: per100.optional(),
  }),
}).transform((p, ctx) => {
  const n = p.nutriments;
  const kcal = n["energy-kcal_100g"] ?? (n["energy-kj_100g"] ?? NaN) / 4.184;
  const name = p.product_name_tr || p.product_name || p.product_name_en || p.product_name_de;
  const problems = [
    ...(name ? [] : ["no name"]),
    ...per100Problems({
      kcal,
      protein_g: n.proteins_100g,
      carbs_g: n.carbohydrates_100g,
      fat_g: n.fat_100g,
      sugar_g: n.sugars_100g ?? 0,
    }),
  ];
  if (problems.length > 0) {
    ctx.addIssue({ code: "custom", message: problems.join("; ") });
    return z.NEVER;
  }
  return { ...p, name: name!, kcal };
});

/** The package when it is one serving (up to 500 g or ml), else the stated serving, else 100 g. */
function portionOf(p: z.output<typeof Product>): { grams: number; label: string } {
  const fits = (g: number | undefined, max: number): g is number =>
    g !== undefined && g >= 1 && g <= max;
  if (fits(p.product_quantity, 500)) {
    return { grams: p.product_quantity, label: p.quantity || `${p.product_quantity} g` };
  }
  if (fits(p.serving_quantity, 2000)) {
    return { grams: p.serving_quantity, label: p.serving_size || `${p.serving_quantity} g` };
  }
  return { grams: 100, label: "100 g" };
}

/** The foods row of a checked product: values per portion, salt turned into sodium (1 g = 400 mg)
 * when sodium is not given. Fibre, sugar and salt that are not given count as 0.
 * ponytail: `contains` (the exclusions) stays empty; read allergens_tags when a screen or the
 * menu uses products' exclusions. */
function foodRow(code: string, p: z.output<typeof Product>) {
  const { grams, label } = portionOf(p);
  const n = p.nutriments;
  const k = grams / 100;
  const sodium100 = n.sodium_100g !== undefined ? n.sodium_100g * 1000 : (n.salt_100g ?? 0) * 400;
  const tags = new Set(p.categories_tags ?? []);
  const short = (s: string | undefined, max: number) => s ? s.slice(0, max).trim() || null : null;
  return {
    owner_id: null,
    barcode: code,
    brand: short(p.brands?.split(",")[0], 60),
    name_tr: short(p.name, 80)!,
    name_en: short(p.product_name_en, 80),
    name_de: short(p.product_name_de, 80),
    category: CATEGORIES.find(([tag]) => tags.has(tag))?.[1] ?? "mixed",
    portion_label_tr: short(label, 40)!,
    portion_g: grams,
    ...rounded({
      kcal: p.kcal * k,
      protein_g: n.proteins_100g * k,
      carbs_g: n.carbohydrates_100g * k,
      fat_g: n.fat_100g * k,
      fiber_g: (n.fiber_100g ?? 0) * k,
      sugar_g: (n.sugars_100g ?? 0) * k,
      sodium_mg: sodium100 * k,
    }),
  };
}

/** The product of `code` from Open Food Facts, checked, or null when it is not known, not
 * plausible, or the service cannot be reached (logged: the app offers the label photo either way). */
async function lookUp(code: string, fetchOff: typeof fetch) {
  let res: Response;
  try {
    res = await fetchOff(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${OFF_FIELDS}`,
      { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
  } catch (err) {
    console.error(`barcode ${code}: Open Food Facts unreachable`, err);
    return null;
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    console.error(`barcode ${code}: Open Food Facts answered ${res.status}`);
    return null;
  }
  const body = await res.json().catch(() => null) as { status?: number; product?: unknown } | null;
  if (body?.status !== 1) return null;
  const product = Product.safeParse(body.product);
  if (!product.success) {
    console.warn(`barcode ${code}: not stored, ${z.prettifyError(product.error)}`);
    return null;
  }
  return foodRow(code, product.data);
}

/** The shared product, or the user's own food, with this barcode (the user's own first). */
async function storedFood(code: string, userId: string) {
  const { data, error } = await admin().from("foods").select(FOOD).eq("barcode", code)
    .or(`owner_id.is.null,owner_id.eq.${userId}`).order("owner_id", { nullsFirst: false })
    .limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

/** The function with the fetch of `fetchFor` (the stub's canned products, or the real fetch when
 * it returns undefined); tests pass their own. */
export function createHandler(fetchFor: () => typeof fetch | undefined = productStubFetch) {
  return handle({ auth: "user", body: z.null() }, async ({ req, userId }) => {
    const code = Code.safeParse(new URL(req.url).searchParams.get("code"));
    if (!code.success) throw new HttpError("invalid", "code: 8 to 14 digits");
    await checkRateLimit(userId, "barcode");
    const known = await storedFood(code.data, userId);
    if (known) return json({ food: known });

    const row = await lookUp(code.data, fetchFor() ?? fetch);
    if (!row) throw new HttpError("not_found", "no product with this barcode");
    const inserted = await admin().from("foods").insert(row).select(FOOD).single();
    if (inserted.error?.code === "23505") { // stored meanwhile by another request
      return json({ food: await storedFood(code.data, userId) });
    }
    if (inserted.error) throw inserted.error;
    return json({ food: inserted.data });
  });
}

export const handler = createHandler();
