// The dietitian's list (D152, D153) on Selin's synthetic list (listRoute.ts SELIN_READING, the
// numbers of build-state/f98-shots/selin.py and boards 172 to 177) and the food list as
// data/foods/foods_tr.csv holds it.
//
//   deno test -A _shared/dietitianList.test.ts

import { assert, assertEquals } from "@std/assert";
import {
  correctLine,
  dayRange,
  type ExchangeGroup,
  listDay,
  type ListFood,
  listFoodIds,
  matchFood,
  multipleOf,
  parseLine,
  portionLabel,
  replacedIndex,
  resolveItem,
  resolveList,
  SWAP_TOLERANCE,
  swaps,
} from "./dietitianList.ts";
import { SELIN_READING } from "./listRoute.ts";
import type { FoodCategory, MealSlot } from "./rules.ts";
import { PARAMS } from "./rules.ts";

const CSV = new URL("../../../data/foods/foods_tr.csv", import.meta.url);
const GROUPS: ExchangeGroup[] = [
  "starch",
  "lean_protein",
  "fatty_protein",
  "milk",
  "fruit",
  "fat",
  "free_vegetable",
  "none",
];

/** foods_tr.csv as the foods table holds it; the id stands for the row's uuid. */
function loadFoods(): ListFood[] {
  const [head, ...rows] = Deno.readTextFileSync(CSV).trim().split("\n");
  const columns = head!.split(";");
  return rows.map((row) => {
    const v = Object.fromEntries(row.split(";").map((cell, i) => [columns[i], cell]));
    const list = (cell: string) => cell.split(" ").filter(Boolean);
    return {
      id: `id-${v.slug}`,
      slug: v.slug!,
      name_tr: v.name_tr!,
      category: v.category as FoodCategory,
      exchange_group: v.exchange_group as ExchangeGroup,
      menu_slots: list(v.menu_slots!) as MealSlot[],
      contains: list(v.contains!),
      portion_label_tr: v.portion_label_tr!,
      portion_g: Number(v.portion_g),
      kcal: Number(v.kcal),
      sodium_mg: Number(v.sodium_mg),
    };
  });
}

const FOODS = loadFoods();
const BY_ID = new Map(FOODS.map((f) => [f.id, f]));
const SLOTS = resolveList(SELIN_READING.slots, FOODS);
const slot = (title: string) => SLOTS.find((s) => s.title === title)!;
const read = (name: string, amount: number | null = 1, unit: string | null = null) => ({
  text: name,
  amount,
  unit,
  name,
  fixed: false,
  note: null,
  confidence: 1,
});

Deno.test("data: every food has an exchange group", () => {
  assertEquals(FOODS.length, 305);
  for (const f of FOODS) {
    assert(GROUPS.includes(f.exchange_group!), `${f.slug}: ${f.exchange_group}`);
  }
});

Deno.test("data: D153's groups: cheese is protein, kavurma is not lean, soup has none", () => {
  const group = (slug: string) => FOODS.find((f) => f.slug === slug)!.exchange_group;
  assertEquals(group("izgara_tavuk"), "lean_protein");
  assertEquals(group("lor_peyniri"), "lean_protein");
  assertEquals(group("beyaz_peynir"), "fatty_protein");
  assertEquals(group("kavurma"), "fatty_protein");
  assertEquals(group("tam_bugday_ekmegi"), "starch");
  assertEquals(group("kefir"), "milk");
  assertEquals(group("sebze_corbasi"), "none");
});

Deno.test("match: every line of Selin's list finds its food in code", () => {
  const expected: Record<string, string> = {
    "ılık su": "su",
    "tam buğday ekmeği": "tam_bugday_ekmegi",
    "beyaz peynir": "beyaz_peynir",
    "haşlanmış yumurta": "haslanmis_yumurta",
    "yeşil zeytin": "yesil_zeytin",
    "domates, salatalık": "domates_salatalik",
    "lor peyniri": "lor_peyniri",
    "ceviz": "ceviz",
    "sütlü yulaf": "yulaf_ezmesi_sutlu",
    "kivi": "kivi",
    "elma": "elma",
    "armut": "armut",
    "mercimek çorbası": "mercimek_corbasi",
    "tavuklu salata": "tavuklu_salata",
    "ton balıklı salata": "ton_balikli_salata",
    "ayran": "ayran",
    "portakal": "portakal",
    "mandalina": "mandalina",
    "zeytinyağlı taze fasulye": "zeytinyagli_taze_fasulye",
    "bulgur pilavı": "bulgur_pilavi",
    "cacık": "cacik",
    "sebze çorbası": "sebze_corbasi",
    "ızgara tavuk göğsü": "izgara_tavuk",
    "ızgara hindi göğsü": "izgara_hindi",
    "kefir": "kefir",
  };
  for (const [name, slug] of Object.entries(expected)) {
    assertEquals(matchFood(name, FOODS)?.slug, slug, name);
  }
  assertEquals(matchFood("limon", FOODS), undefined); // not limonata
  assertEquals(matchFood("peynir", FOODS), undefined); // four cheeses: the user picks
  assertEquals(matchFood("", FOODS), undefined);
});

Deno.test("amounts: the food's own unit, a porsiyon, then measures.csv", () => {
  const food = (slug: string) => FOODS.find((f) => f.slug === slug)!;
  assertEquals(multipleOf(2, "yk", food("lor_peyniri")), 1); // "2 yemek kaşığı (50 g)"
  assertEquals(multipleOf(2, null, food("mandalina")), 1); // "2 adet (150 g)"
  assertEquals(multipleOf(3, "tam", food("ceviz")), 1); // "3 tam (15 g)"
  assertEquals(multipleOf(1, "su bardağı", food("ayran")), 1); // "1 bardak (200 ml)"
  assertEquals(multipleOf(null, null, food("domates_salatalik")), 1);
  assertEquals(multipleOf(1, "porsiyon", food("mercimek_corbasi")), 1);
  assertEquals(multipleOf(1, "tk", food("zeytinyagi")), 0.5); // 5 g of a 10 g spoon
  assertEquals(multipleOf(1, "çay bardağı", food("sut")), 0.5); // 100 of 200 ml
  assertEquals(resolveItem(read("pirinç pilavı", 4, "yk"), FOODS).kcal, 67); // 40 of 150 g
  assertEquals(multipleOf(1, "tutam", food("sut")), undefined);
});

Deno.test("list: Selin's options as boards 172 to 177 show them", () => {
  const kcal = (title: string) => slot(title).options.map((o) => o.kcal);
  assertEquals(kcal("Sabah uyanınca"), [0]);
  assertEquals(kcal("Kahvaltı"), [348, 334, 341]);
  assertEquals(kcal("Ara öğün 1"), [94, 97]);
  assertEquals(kcal("Öğle"), [468, 398]);
  assertEquals(kcal("Ara öğün 2"), [85, 80]);
  assertEquals(kcal("Akşam"), [479, 431, 422]);
  assertEquals(kcal("Gece"), [100]);
  assertEquals(dayRange(SLOTS), { min: 1430, max: 1580 });
  // board 172: two lines to look at, one unread (the handwritten note), one without a food
  const lines = SLOTS.flatMap((s) => s.options.flatMap((o) => o.items));
  assertEquals(lines.filter((i) => i.status !== "ok").map((i) => [i.text, i.status]), [
    ["yarım limon sıkılır", "no_food"],
    ["kivi yerine ……… olur", "unread"],
  ]);
  const tavuk = slot("Akşam").options[1]!.items[1]!;
  assertEquals(
    [tavuk.food_id, tavuk.group, tavuk.multiple, tavuk.grams, tavuk.kcal],
    ["id-izgara_tavuk", "lean_protein", 1, 130, 224],
  );
});

Deno.test("correction: the user's line is parsed and counted (board 173)", () => {
  const line = parseLine("kivi yerine 2 mandalina olur");
  assertEquals([line.amount, line.unit, line.name], [2, null, "mandalina"]);
  const item = resolveItem(line, FOODS);
  assertEquals([item.status, item.food_id, item.kcal], ["ok", "id-mandalina", 80]);
  const spoon = parseLine("2 yk lor peyniri");
  assertEquals([spoon.amount, spoon.unit, spoon.name], [2, "yk", "lor peyniri"]);
  assertEquals(resolveItem(parseLine("yarım porsiyon bulgur pilavı"), FOODS).kcal, 93);
});

Deno.test("correction: 'kivi yerine 2 mandalina olur' replaces the kivi (board 173, D155)", () => {
  const items = slot("Kahvaltı").options[2]!.items;
  const mandalina = resolveItem(parseLine("kivi yerine 2 mandalina olur"), FOODS);
  // Written on the hand-written note (line 2): the kivi (line 1) is replaced, the note goes.
  assertEquals(replacedIndex(items, 2, mandalina.text), 1);
  const fixed = correctLine(items, 2, mandalina);
  assertEquals(fixed.map((i) => i.name), ["sütlü yulaf", "mandalina"]);
  // A line that names nothing on the option replaces the line being corrected.
  const plain = resolveItem(parseLine("2 mandalina"), FOODS);
  assertEquals(replacedIndex(items, 2, plain.text), 2);
  assertEquals(correctLine(items, 2, plain).map((i) => i.name), [
    "sütlü yulaf",
    "kivi",
    "mandalina",
  ]);
  // "muz yerine": no muz on the option, so the corrected line itself is replaced.
  const muz = resolveItem(parseLine("muz yerine 2 mandalina"), FOODS);
  assertEquals(correctLine(items, 2, muz).map((i) => i.name), ["sütlü yulaf", "kivi", "mandalina"]);
  // Corrected on the kivi line itself: replaced in place.
  assertEquals(correctLine(items, 1, mandalina).map((i) => i.name), [
    "sütlü yulaf",
    "mandalina",
    "",
  ]);
});

Deno.test("swaps: Selin's ızgara tavuk (board 175)", () => {
  const tavuk = slot("Akşam").options[1]!.items[1]!;
  const found = swaps(tavuk, "dinner", FOODS, [], listFoodIds(SLOTS), []);
  // Board 175 also shows kadınbudu köfte and tavuk haşlama: 65 % and 56 % of their energy is fat,
  // so under D153 they are fatty_protein and never replace chicken breast.
  assertEquals(found.map((s) => [s.name, s.portion_label, s.kcal, s.delta_kcal, s.in_list]), [
    ["Izgara hindi göğsü", "1 porsiyon (130 g)", 215, -9, true],
    ["Izgara palamut", "1 porsiyon (150 g)", 238, 14, false],
  ]);
  // A user who eats no fish: the hindi only.
  assertEquals(
    swaps(tavuk, "dinner", FOODS, ["seafood"], new Set(), []).map((s) => s.name),
    ["Izgara hindi göğsü"],
  );
});

Deno.test("swaps: same group, same slot, within 10 %, at most five, closest first", () => {
  const ekmek = slot("Kahvaltı").options[0]!.items[0]!; // 2 dilim, 142 kcal, starch
  const found = swaps(ekmek, "breakfast", FOODS, [], new Set(), []);
  assert(found.length > 0 && found.length <= 5);
  for (const s of found) {
    const food = BY_ID.get(s.food_id)!;
    assertEquals(food.exchange_group, "starch");
    assert(food.menu_slots.includes("breakfast"));
    assert(Math.abs(s.kcal - 142) <= SWAP_TOLERANCE * 142, s.name);
    assert([1, 0.5].includes(s.multiple));
  }
  const deltas = found.map((s) => Math.abs(s.delta_kcal));
  assertEquals(deltas, [...deltas].sort((a, b) => a - b));
});

Deno.test("swaps: none for a soup (board 176), an unread line or a slot without a meal", () => {
  const corba = slot("Akşam").options[1]!.items[0]!;
  assertEquals(corba.group, "none");
  assertEquals(swaps(corba, "dinner", FOODS, [], new Set(), []), []);
  const note = slot("Kahvaltı").options[2]!.items[2]!;
  assertEquals(swaps(note, "breakfast", FOODS, [], new Set(), []), []);
  const water = slot("Sabah uyanınca").options[0]!.items[0]!;
  assertEquals(swaps(water, null, FOODS, [], new Set(), []), []);
});

Deno.test("swaps: none for a fixed item; with hypertension or heart_kidney no salty swap (f111)", () => {
  const kefir = slot("Gece").options[0]!.items[0]!;
  assert(kefir.fixed);
  assertEquals(swaps(kefir, "evening_snack", FOODS, [], new Set(), []), []);
  assert(swaps({ ...kefir, fixed: false }, "evening_snack", FOODS, [], new Set(), []).length > 0);
  // Over every line of Selin's list: a low-sodium user's swaps are the others' without those over
  // 600 mg a portion or saltier than the line itself, and at least one line loses one.
  let dropped = 0;
  SLOTS.forEach((s) =>
    s.options.forEach((o) =>
      o.items.forEach((item) => {
        const food = BY_ID.get(item.food_id ?? "");
        if (!food) return;
        const all = swaps({ ...item, fixed: false }, s.kind, FOODS, [], new Set(), []);
        for (const c of PARAMS.lowSodiumConditions) {
          const low = swaps({ ...item, fixed: false }, s.kind, FOODS, [], new Set(), [
            c,
            "thyroid",
          ]);
          const sodium = (w: { food_id: string; multiple: number }) =>
            BY_ID.get(w.food_id)!.sodium_mg * w.multiple;
          const limit = Math.min(PARAMS.swapMaxSodiumMg, food.sodium_mg * item.multiple!);
          assert(low.every((w) => sodium(w) <= limit), item.name);
          const kept = new Set(low.map((w) => w.food_id));
          assert(all.filter((w) => sodium(w) <= limit).every((w) => kept.has(w.food_id)));
          dropped += all.length - low.length;
        }
      })
    )
  );
  assert(dropped > 0);
});

Deno.test("portion labels of half a portion (board 175)", () => {
  const food = (slug: string) => FOODS.find((f) => f.slug === slug)!;
  assertEquals(portionLabel(food("kadinbudu_kofte"), 0.5), "1 adet (70 g)");
  assertEquals(portionLabel(food("tavuk_haslama"), 0.5), "yarım porsiyon (140 g)");
  assertEquals(portionLabel(food("kefir"), 0.5), "yarım su bardağı (100 ml)");
});

Deno.test("day: Selin on Monday 28 December at 19:05 (board 174)", () => {
  const s = (title: string) => SLOTS.findIndex((x) => x.title === title);
  const day = {
    // logged: Kahvaltı S2, Ara 1 elma, Öğle S1, Ara 2 mandalina; picked: Akşam S2
    logged: [
      { slot: s("Kahvaltı"), kcal: 334 },
      { slot: s("Ara öğün 1"), kcal: 94 },
      { slot: s("Öğle"), kcal: 468 },
      { slot: s("Ara öğün 2"), kcal: 80 },
    ],
    picks: [{ slot: s("Akşam"), option: 1 }],
    swaps: [],
  };
  assertEquals(listDay(SLOTS, day, BY_ID, "female"), {
    eaten_kcal: 976,
    list_kcal: 1507,
    left_kcal: 531,
    minimum_kcal: 1200,
    below_minimum: false,
  });
  // The hindi swapped in for the tavuk: 9 kcal less.
  const swapped = {
    ...day,
    swaps: [{ slot: s("Akşam"), option: 1, item: 1, food_id: "id-izgara_hindi", multiple: 1 }],
  };
  assertEquals(listDay(SLOTS, swapped, BY_ID, "female").list_kcal, 1498);
});

Deno.test("day: the quiet note reads the list's own day, not the meals logged (f111, f107 5d)", () => {
  const small = SLOTS.slice(0, 4); // 910 kcal, under 1,200
  // A big lunch logged does not hide the note: the list itself is under the minimum
  const ate = listDay(
    small,
    { logged: [{ slot: 3, kcal: 900 }], picks: [], swaps: [] },
    BY_ID,
    "female",
  );
  assertEquals([ate.list_kcal, ate.below_minimum], [1342, true]);
  // a small lunch logged on Selin's full list does not raise it
  const full = listDay(
    SLOTS,
    { logged: [{ slot: 3, kcal: 50 }], picks: [], swaps: [] },
    BY_ID,
    "female",
  );
  assertEquals(full.below_minimum, false);
  // a list with a line not read is not blamed for it
  const unread = small.map((s, i) =>
    i === 3
      ? {
        ...s,
        options: s.options.map((o, j) =>
          j === 0
            ? {
              ...o,
              items: o.items.map((it, k) => k === 0 ? { ...it, status: "unread" as const } : it),
            }
            : o
        ),
      }
      : s
  );
  assertEquals(
    listDay(unread, { logged: [], picks: [], swaps: [] }, BY_ID, "female").below_minimum,
    false,
  );
});

Deno.test("day: a list under the minimum intake gets the quiet note (D153)", () => {
  const small = SLOTS.slice(0, 4); // up to lunch: 0 + 348 + 94 + 468
  const day = listDay(small, { logged: [], picks: [], swaps: [] }, BY_ID, "female");
  assertEquals([day.list_kcal, day.below_minimum, day.minimum_kcal], [910, true, 1200]);
  assertEquals(
    listDay(SLOTS, { logged: [], picks: [], swaps: [] }, BY_ID, "male").minimum_kcal,
    1500,
  );
});
