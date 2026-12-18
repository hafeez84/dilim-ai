// foods.ts without the database: the prompt lines, the lookup, the scaling and the range checks.
//
//   deno test -A _shared/foods.test.ts

import { assertEquals } from "@std/assert";
import {
  findFood,
  type Food,
  indexFoods,
  inRange,
  nameIn,
  per100Problems,
  promptLines,
  rounded,
  scaled,
} from "./foods.ts";

/** Two rows as the seed holds them (data/foods/foods_tr.csv), in the order a query may return. */
const KEBAP: Food = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "adana_kebap",
  name_tr: "Adana kebap",
  name_en: "Adana kebab",
  name_de: null,
  category: "protein",
  portion_label_tr: "1 şiş (150 g)",
  portion_g: 150,
  kcal: 383,
  protein_g: 22.5,
  carbs_g: 0.6,
  fat_g: 31.6,
  fiber_g: 0.2,
  sugar_g: 0.4,
  sodium_mg: 661,
};
const BREAD: Food = {
  ...KEBAP,
  id: "00000000-0000-4000-8000-000000000002",
  slug: "yumurtali_ekmek",
  name_tr: "Yumurtalı ekmek",
  name_en: "Eggy bread",
  name_de: "Arme Ritter",
  category: "bread",
  portion_label_tr: "2 dilim", // a label without its weight
  portion_g: 130,
  kcal: 329,
};

Deno.test("prompt lines: slug|name|portion|kcal, sorted by slug, the same for any row order", () => {
  const lines = promptLines([BREAD, KEBAP]);
  assertEquals(
    lines,
    "adana_kebap|Adana kebap|1 şiş (150 g)|383\nyumurtali_ekmek|Yumurtalı ekmek|2 dilim (130 g)|329",
  );
  assertEquals(promptLines([KEBAP, BREAD]), lines, "byte-identical, so the block stays cached");
});

Deno.test("lookup by id or by slug; anything else is not in the list", () => {
  const index = indexFoods([KEBAP, BREAD]);
  assertEquals(findFood(index, "adana_kebap"), KEBAP);
  assertEquals(findFood(index, KEBAP.id), KEBAP);
  assertEquals(findFood(index, "Adana kebap"), undefined);
  assertEquals(findFood(index, null), undefined);
});

Deno.test("nutrition scaled by grams, rounded as meal_items stores it", () => {
  assertEquals(scaled(KEBAP, 150), {
    kcal: 383,
    protein_g: 22.5,
    carbs_g: 0.6,
    fat_g: 31.6,
    fiber_g: 0.2,
    sugar_g: 0.4,
    sodium_mg: 661,
  });
  assertEquals(scaled(KEBAP, 300), {
    kcal: 766,
    protein_g: 45,
    carbs_g: 1.2,
    fat_g: 63.2,
    fiber_g: 0.4,
    sugar_g: 0.8,
    sodium_mg: 1322,
  });
  assertEquals(scaled(KEBAP, 100).kcal, 255); // 255.33
});

Deno.test("a model estimate is rounded the same way", () => {
  assertEquals(
    rounded({
      kcal: 189.6,
      protein_g: 5.94,
      carbs_g: 36.25,
      fat_g: 3.04,
      fiber_g: 0,
      sugar_g: 1.06,
      sodium_mg: 417.5,
    }),
    {
      kcal: 190,
      protein_g: 5.9,
      carbs_g: 36.3,
      fat_g: 3,
      fiber_g: 0,
      sugar_g: 1.1,
      sodium_mg: 418,
    },
  );
});

Deno.test("range checks: 1 to 2,000 g and at most 9.5 kcal a gram", () => {
  assertEquals(inRange(150, 380), true);
  assertEquals(inRange(1, 9.5), true);
  assertEquals(inRange(2000, 0), true);
  assertEquals(inRange(0.9, 5), false);
  assertEquals(inRange(2001, 500), false);
  assertEquals(inRange(10, 96), false, "9.6 kcal a gram is more than pure fat");
});

Deno.test("printed values per 100 g: plausible or the reasons they are not", () => {
  const ayran = { kcal: 37.3, protein_g: 1.67, carbs_g: 2.67, fat_g: 2.33, sugar_g: 2.67 };
  assertEquals(per100Problems(ayran), []);
  assertEquals(
    per100Problems({ ...ayran, kcal: 0.4, protein_g: 0, carbs_g: 0, fat_g: 0, sugar_g: 0 }),
    [],
  );
  assertEquals(per100Problems({ kcal: 900, protein_g: 0, carbs_g: 0, fat_g: 100, sugar_g: 0 }), []);
  assertEquals(per100Problems({ ...ayran, kcal: 901 }), [
    "energy above 900 kcal",
    "energy does not match the macros",
  ]);
  assertEquals(per100Problems({ ...ayran, kcal: 156 }), ["energy does not match the macros"]); // kJ
  assertEquals(per100Problems({ ...ayran, kcal: NaN }), ["energy missing"]);
  assertEquals(per100Problems({ ...ayran, fat_g: 99, protein_g: 20 }), [
    "macros above 100 g",
    "energy does not match the macros",
  ]);
  assertEquals(per100Problems({ ...ayran, sugar_g: 3.5 }), ["more sugar than carbohydrate"]);
});

Deno.test("the name in the user's language, Turkish when there is no translation", () => {
  assertEquals(nameIn(KEBAP, "en"), "Adana kebab");
  assertEquals(nameIn(KEBAP, "de"), "Adana kebap");
  assertEquals(nameIn(BREAD, "de"), "Arme Ritter");
  assertEquals(nameIn(BREAD, "tr"), "Yumurtalı ekmek");
});
