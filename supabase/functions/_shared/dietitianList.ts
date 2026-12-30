// The dietitian's list (D143, D152, D153): the model only transcribes the photo (ListReading in
// listRoute.ts); everything else is here, in code. Each item is matched to a food of the shared
// list by its name, its household amount becomes a multiple of that food's portion (the food's own
// label, else data/foods/measures.csv), and its calories are the food's. Swaps stay inside one
// exchange group and slot, within 10 % of the item's energy. Pure: no I/O, so the app can load it
// as it loads rules.ts.

import MEASURES from "./measures.json" with { type: "json" };
import {
  type FoodCategory,
  type HealthCondition,
  type MealSlot,
  PARAMS,
  type Sex,
} from "./rules.ts";

export type ExchangeGroup =
  | "starch"
  | "lean_protein"
  | "fatty_protein"
  | "milk"
  | "fruit"
  | "fat"
  | "free_vegetable"
  | "none";

/** The columns of a shared food the list needs; values are per portion. */
export interface ListFood {
  id: string;
  slug: string;
  name_tr: string;
  category: FoodCategory;
  exchange_group: ExchangeGroup | null;
  menu_slots: readonly MealSlot[];
  contains: readonly string[];
  portion_label_tr: string;
  portion_g: number;
  kcal: number;
  sodium_mg: number;
}

/** A list slot's kind: the meal it stands for, or null (a morning drink, a rule). */
export type SlotKind = Exclude<MealSlot, "iftar" | "sahur">;

/** One line as the model read it: no food, no number but the written amount. */
export interface ReadItem {
  text: string;
  amount: number | null;
  unit: string | null;
  name: string;
  fixed: boolean;
  note: string | null;
  confidence: number;
}

export interface ReadOption {
  days_min: number | null;
  days_max: number | null;
  items: ReadItem[];
}

export interface ReadSlot {
  title: string;
  kind: SlotKind | null;
  start: string | null;
  end: string | null;
  options: ReadOption[];
}

/** ok; unread (the model was not sure, or no name); no_food (no single food of the list matches);
 * no_amount (the unit cannot be turned into grams for that food). Only `ok` lines count. */
export type ItemStatus = "ok" | "unread" | "no_food" | "no_amount";

export interface ListItem extends ReadItem {
  status: ItemStatus;
  food_id: string | null;
  group: ExchangeGroup;
  /** Of the food's portion. */
  multiple: number | null;
  grams: number | null;
  kcal: number | null;
}

export interface ListOption extends Omit<ReadOption, "items"> {
  items: ListItem[];
  kcal: number;
}

export interface ListSlot extends Omit<ReadSlot, "options"> {
  options: ListOption[];
}

/** Below this confidence a line is shown as unread (board 172). */
export const MIN_CONFIDENCE = 0.6;
/** A swap's energy is within this share of the item's (D152). */
export const SWAP_TOLERANCE = 0.1;
export const MAX_SWAPS = 5;
const SWAP_MULTIPLES = [1, 0.5] as const;

// Words ----------------------------------------------------------------------------------------

const FOLD: Record<string, string> = {
  "ç": "c",
  "ğ": "g",
  "ı": "i",
  "ö": "o",
  "ş": "s",
  "ü": "u",
  "â": "a",
  "î": "i",
  "û": "u",
};
/** Size and temperature words of a list line that are not part of a food's name. */
const NOT_NAME = new Set(["orta", "boy", "buyuk", "kucuk", "ilik", "sicak", "soguk", "adet"]);

/** A word without the possessive ending a compound name carries ("ekmeği", "peyniri",
 * "çorbası"), with the softened last consonant restored ("ekmeğ" -> "ekmek"). Both the food's name
 * and the list's line go through it, so only the two spellings need to meet. */
function stem(word: string): string {
  if (word.length < 5) return word;
  const bare = word.replace(/(si|su)$/, "").replace(/(i|u)$/, "");
  return bare.replace(/g$/, "k");
}

/** The words of a name, folded to ASCII and stemmed. */
export function words(text: string): string[] {
  return text.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => FOLD[c]!)
    .split(/[^a-z0-9]+/).filter(Boolean).map(stem);
}

/**
 * The food a line names: the one whose name's words contain the line's, or are contained in them,
 * with the fewest words left over; none when two foods tie (the user picks, board 173).
 */
export function matchFood(name: string, foods: readonly ListFood[]): ListFood | undefined {
  const line = new Set(words(name).filter((w) => !NOT_NAME.has(w)));
  if (line.size === 0) return undefined;
  let best: ListFood | undefined;
  let bestLeft = Infinity;
  let tie = false;
  for (const food of foods) {
    const own = new Set(words(food.name_tr));
    const shared = [...own].filter((w) => line.has(w)).length;
    if (shared !== own.size && shared !== line.size) continue;
    const left = own.size + line.size - 2 * shared;
    if (left < bestLeft) [best, bestLeft, tie] = [food, left, false];
    else if (left === bestLeft) tie = true;
  }
  return tie ? undefined : best;
}

// Amounts --------------------------------------------------------------------------------------

/** Written units as measures.csv names them; counts ("adet", "tane", "tam", "orta boy") are one. */
const UNIT: Record<string, string> = {
  "yk": "yemek kaşığı",
  "y.k.": "yemek kaşığı",
  "yemek kaşığı": "yemek kaşığı",
  "çorba kaşığı": "yemek kaşığı",
  "tk": "tatlı kaşığı",
  "t.k.": "tatlı kaşığı",
  "tatlı kaşığı": "tatlı kaşığı",
  "su bardağı": "su bardağı",
  "bardak": "su bardağı",
  "sb": "su bardağı",
  "çay bardağı": "çay bardağı",
  "çb": "çay bardağı",
  "fincan": "fincan",
  "dilim": "dilim",
  "kase": "kase",
  "kâse": "kase",
  "avuç": "avuç",
  "porsiyon": "porsiyon",
  "adet": "adet",
  "tane": "adet",
  "tam": "adet",
  "orta boy": "adet",
  "büyük boy": "adet",
  "küçük boy": "adet",
  "yumurta": "adet",
  "": "adet",
};
const unitOf = (written: string | null) => UNIT[(written ?? "").trim().toLocaleLowerCase("tr")];

/** "2 adet (140 g)" -> { count: 2, unit: "adet", grams: 140 }; "1 kase" -> grams null. */
export function parseLabel(label: string) {
  const m = /^(\d+(?:,\d+)?|yarım)\s*(.*?)\s*(?:\((\d+(?:,\d+)?) (g|ml)\))?$/.exec(label.trim());
  if (!m) return null;
  const count = m[1] === "yarım" ? 0.5 : Number(m[1]!.replace(",", "."));
  return { count, written: m[2]!, unit: unitOf(m[2]!), byVolume: m[4] === "ml" };
}

/** Grams of one `unit` of this food in measures.csv: its slug's row, else its category's, else
 * any food's; undefined without a row. */
export function gramsOf(unit: string, food: ListFood): number | undefined {
  const rows = (MEASURES as Record<string, Record<string, number>>)[unit];
  return rows?.[food.slug] ?? rows?.[food.category] ?? rows?.["*"];
}

/** How many of the food's portions the written amount is: the food's own unit when the line uses
 * it, a "porsiyon" as one portion, else grams from measures.csv; no amount is one portion;
 * undefined when the unit is unknown. */
export function multipleOf(
  amount: number | null,
  writtenUnit: string | null,
  food: ListFood,
): number | undefined {
  if (amount === null) return 1;
  const unit = unitOf(writtenUnit);
  if (unit === undefined) return undefined;
  const label = parseLabel(food.portion_label_tr);
  if (label && label.unit === unit) return amount / label.count;
  if (unit === "porsiyon") return amount;
  const grams = gramsOf(unit, food);
  return grams === undefined ? undefined : amount * grams / food.portion_g;
}

// The list -------------------------------------------------------------------------------------

/** A line matched and counted: its food, group, multiple, grams and calories (food x multiple). */
export function resolveItem(item: ReadItem, foods: readonly ListFood[]): ListItem {
  const none = { food_id: null, group: "none" as const, multiple: null, grams: null, kcal: null };
  if (item.confidence < MIN_CONFIDENCE || item.name.trim() === "") {
    return { ...item, status: "unread", ...none };
  }
  const food = matchFood(item.name, foods);
  if (!food) return { ...item, status: "no_food", ...none };
  const multiple = multipleOf(item.amount, item.unit, food);
  const matched = { food_id: food.id, group: food.exchange_group ?? "none" };
  if (multiple === undefined) {
    return { ...item, status: "no_amount", ...matched, multiple: null, grams: null, kcal: null };
  }
  return {
    ...item,
    status: "ok",
    ...matched,
    multiple: Math.round(multiple * 1000) / 1000,
    grams: Math.round(food.portion_g * multiple),
    kcal: Math.round(food.kcal * multiple),
  };
}

/** An option's calories: its counted lines, summed before rounding. */
function optionKcal(items: readonly ListItem[], foods: ReadonlyMap<string, ListFood>): number {
  return Math.round(items.reduce((sum, item) => {
    const food = item.status === "ok" && item.food_id ? foods.get(item.food_id) : undefined;
    return sum + (food ? food.kcal * item.multiple! : 0);
  }, 0));
}

export function resolveList(slots: readonly ReadSlot[], foods: readonly ListFood[]): ListSlot[] {
  const byId = new Map(foods.map((f) => [f.id, f]));
  return slots.map((slot) => ({
    ...slot,
    options: slot.options.map((option) => {
      const items = option.items.map((item) => resolveItem(item, foods));
      return { ...option, items, kcal: optionKcal(items, byId) };
    }),
  }));
}

/** Board 177's "günde 1.430–1.580 kcal": the smallest and largest option of every slot, summed
 * and rounded to 10. */
export function dayRange(slots: readonly ListSlot[]): { min: number; max: number } {
  const sum = (pick: (kcals: number[]) => number) =>
    slots.reduce(
      (total, s) => total + (s.options.length ? pick(s.options.map((o) => o.kcal)) : 0),
      0,
    );
  const ten = (x: number) => Math.floor(x / 10 + 0.5) * 10;
  return { min: ten(sum((k) => Math.min(...k))), max: ten(sum((k) => Math.max(...k))) };
}

/** A line the user typed to correct one (board 173): "2 mandalina", "1 yk lor peyniri", or "kivi
 * yerine 2 mandalina olur" (the part after "yerine"). Confidence 1: the user wrote it. */
export function parseLine(text: string): ReadItem {
  const said = text.trim().replace(/^.*\byerine\s+/iu, "").replace(/\s+olur\.?$/iu, "").trim();
  const m = /^(\d+(?:[.,]\d+)?|yarım)?\s*(.*)$/u.exec(said)!;
  const amount = m[1] === undefined
    ? null
    : m[1] === "yarım"
    ? 0.5
    : Number(m[1].replace(",", "."));
  let rest = m[2]!;
  let unit: string | null = null;
  const lower = rest.toLocaleLowerCase("tr");
  const written = Object.keys(UNIT).filter((u) => u !== "" && lower.startsWith(`${u} `))
    .sort((a, b) => b.length - a.length)[0];
  if (written) [unit, rest] = [written, rest.slice(written.length).trim()];
  return { text: text.trim(), amount, unit, name: rest, fixed: false, note: null, confidence: 1 };
}

/** The line of `items` a correction names with "X yerine" ("kivi yerine 2 mandalina olur": the
 * kivi), other than the corrected line `at`; `at` itself when the text names no line of them. */
export function replacedIndex(items: readonly ReadItem[], at: number, text: string): number {
  const named = /^(.*?)\s+yerine\s/iu.exec(text.trim())?.[1];
  if (!named) return at;
  const want = words(named).filter((w) => !NOT_NAME.has(w));
  if (want.length === 0) return at;
  const found = items.findIndex((item, i) => {
    const own = new Set(words(item.name));
    return i !== at && want.every((w) => own.has(w));
  });
  return found === -1 ? at : found;
}

/** The option's lines after line `at` is corrected to `next` (board 173): the line the correction
 * names is replaced and the corrected line (a note like "kivi yerine ... olur") dropped; otherwise
 * the corrected line is replaced. */
export function correctLine<T extends ReadItem>(items: readonly T[], at: number, next: T): T[] {
  const target = replacedIndex(items, at, next.text);
  return items.flatMap((item, i) => i === target ? [next] : i === at ? [] : [item]);
}

// Swaps ----------------------------------------------------------------------------------------

export interface Swap {
  food_id: string;
  name: string;
  multiple: number;
  portion_label: string;
  grams: number;
  kcal: number;
  /** The swap's calories minus the item's. */
  delta_kcal: number;
  /** The food is on the dietitian's list already ("Listende var"). */
  in_list: boolean;
}

const decimal = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",");

/** The label of `multiple` of the food's portion: its own label, or half of it ("2 adet (140 g)"
 * -> "1 adet (70 g)", "1 porsiyon (280 g)" -> "yarım porsiyon (140 g)"). */
export function portionLabel(food: ListFood, multiple: number): string {
  if (multiple === 1) return food.portion_label_tr;
  const label = parseLabel(food.portion_label_tr);
  const unit = label?.written ?? "porsiyon";
  const count = (label?.count ?? 1) * multiple;
  const head = count === 0.5 ? `yarım ${unit}` : `${decimal(count)} ${unit}`;
  return `${head.trim()} (${decimal(food.portion_g * multiple)} ${label?.byVolume ? "ml" : "g"})`;
}

/**
 * Up to five foods that can replace `item` in a slot of kind `kind`: the same exchange group (none
 * for "none"), served in that slot, none of the user's exclusions, one or half a portion within
 * 10 % of the item's calories. Foods on the list come first, then the closest in energy. None for
 * a fixed item; with a condition of `PARAMS.lowSodiumConditions` none over 600 mg of sodium or
 * saltier than the item (f111).
 */
export function swaps(
  item: ListItem,
  kind: SlotKind | null,
  foods: readonly ListFood[],
  exclusions: readonly string[],
  listFoodIds: ReadonlySet<string>,
  conditions: readonly HealthCondition[],
): Swap[] {
  if (item.status !== "ok" || item.group === "none" || kind === null || !item.kcal) return [];
  if (item.fixed) return [];
  const own = foods.find((f) => f.id === item.food_id);
  const maxSodium = conditions.some((c) => PARAMS.lowSodiumConditions.includes(c))
    ? Math.min(PARAMS.swapMaxSodiumMg, own ? own.sodium_mg * item.multiple! : 0)
    : Infinity;
  const target = item.kcal;
  const found: Swap[] = [];
  for (const food of foods) {
    if (food.id === item.food_id || food.exchange_group !== item.group) continue;
    if (!food.menu_slots.includes(kind) || food.contains.some((c) => exclusions.includes(c))) {
      continue;
    }
    const multiple = SWAP_MULTIPLES.find((m) =>
      Math.abs(food.kcal * m - target) <= SWAP_TOLERANCE * target
    );
    if (multiple === undefined || food.sodium_mg * multiple > maxSodium) continue;
    const kcal = Math.round(food.kcal * multiple);
    found.push({
      food_id: food.id,
      name: food.name_tr,
      multiple,
      portion_label: portionLabel(food, multiple),
      grams: Math.round(food.portion_g * multiple),
      kcal,
      delta_kcal: kcal - target,
      in_list: listFoodIds.has(food.id),
    });
  }
  return found.sort((a, b) =>
    Number(b.in_list) - Number(a.in_list) ||
    Math.abs(a.delta_kcal) - Math.abs(b.delta_kcal) || b.multiple - a.multiple
  ).slice(0, MAX_SWAPS);
}

/** The ids of every food matched on the list. */
export function listFoodIds(slots: readonly ListSlot[]): Set<string> {
  return new Set(
    slots.flatMap((s) => s.options.flatMap((o) => o.items.flatMap((i) => i.food_id ?? []))),
  );
}

// The day --------------------------------------------------------------------------------------

/** A swap kept for the day (table list_swaps). */
export interface DaySwap {
  slot: number;
  option: number;
  item: number;
  food_id: string;
  multiple: number;
}

export interface ListDay {
  /** Logged today. */
  eaten_kcal: number;
  /** "Listene göre": the logged slots as eaten, the others as the picked option (the first when
   * none is picked) with the day's swaps. */
  list_kcal: number;
  left_kcal: number;
  /** The rules module's minimum intake for the user's sex. */
  minimum_kcal: number;
  /** D153 (2): the list's own day (the picked options with the day's swaps, not the meals
   * logged) is under the minimum, no line of it left unread (a line without a food, like a squeeze
   * of lemon, counts 0 as before): one quiet line, to mention it at the
   * next visit; the list is not contradicted (f111). */
  below_minimum: boolean;
}

/**
 * Today for a list user (D153, board 174). `logged` are today's meals by list slot (null: a meal
 * outside the list's slots); `picks` the option chosen per slot.
 */
export function listDay(
  slots: readonly ListSlot[],
  day: {
    picks: readonly { slot: number; option: number }[];
    swaps: readonly DaySwap[];
    logged: readonly { slot: number | null; kcal: number }[];
  },
  foods: ReadonlyMap<string, ListFood>,
  sex: Sex,
): ListDay {
  const eaten = day.logged.reduce((sum, m) => sum + m.kcal, 0);
  const outside = day.logged.filter((m) => m.slot === null || !slots[m.slot])
    .reduce((sum, m) => sum + m.kcal, 0);
  let unread = false;
  // The list's own kcal of each slot: the picked option (the first when none is) with its swaps.
  const own = slots.map((slot, s) => {
    const o = day.picks.find((p) => p.slot === s)?.option ?? 0;
    const option = slot.options[o] ?? slot.options[0];
    if (!option) return 0;
    return option.items.reduce((sum, item, i) => {
      const swap = day.swaps.find((w) => w.slot === s && w.option === o && w.item === i);
      const food = foods.get(swap?.food_id ?? item.food_id ?? "");
      const multiple = swap?.multiple ?? item.multiple;
      if (!swap && item.status === "unread") unread = true;
      if (!food || multiple === null || (!swap && item.status !== "ok")) return sum;
      return sum + food.kcal * multiple;
    }, 0);
  });
  const planned = own.reduce((total, kcal, s) => {
    const logged = day.logged.filter((m) => m.slot === s);
    return total + (logged.length > 0 ? logged.reduce((sum, m) => sum + m.kcal, 0) : kcal);
  }, 0);
  const list = Math.round(planned + outside);
  const minimum = PARAMS.minIntakeKcal[sex];
  const ownDay = Math.round(own.reduce((sum, kcal) => sum + kcal, 0));
  return {
    eaten_kcal: Math.round(eaten),
    list_kcal: list,
    left_kcal: list - Math.round(eaten),
    minimum_kcal: minimum,
    below_minimum: !unread && ownDay < minimum,
  };
}
