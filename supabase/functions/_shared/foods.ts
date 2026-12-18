// The shared food list (table foods, seeded from data/foods/foods_tr.csv: the shared rows with a
// slug; products stored by the barcode lookup have none and are not part of it) as the server
// uses it: prompt lines for the plate route (contracts/agent.md, Prompt layout and caching),
// lookup of the id the model names, nutrition scaled by grams and the range checks on the model's
// estimates (agent.md, PlateAnalysis, steps 2 and 3). The list is read once per function instance.

import { admin } from "./guard.ts";
import { type FoodCategory, roundTo } from "./rules.ts";

/** The columns of a shared food used here; values are per portion. */
export interface Food {
  id: string;
  slug: string;
  name_tr: string;
  name_en: string | null;
  name_de: string | null;
  category: FoodCategory;
  portion_label_tr: string;
  portion_g: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
}

export interface Nutrition {
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
}

/** Foods by id and by slug. */
export type FoodIndex = ReadonlyMap<string, Food>;

const COLUMNS = "id, slug, name_tr, name_en, name_de, category, portion_label_tr, portion_g, " +
  "kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg";

/** The range checks of agent.md: an estimate outside them is dropped. */
const GRAMS = { min: 1, max: 2000 };
const MAX_KCAL_PER_GRAM = 9.5; // a little above pure fat (9)

/**
 * One `slug|name|portion|kcal` line per food, sorted by slug, so the block is byte-identical
 * on every call and stays cached. The slug is the id the model answers with; a portion label
 * without its weight gets it appended.
 */
export function promptLines(foods: readonly Food[]): string {
  return [...foods].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0)).map((f) => {
    const portion = /\(\d/.test(f.portion_label_tr)
      ? f.portion_label_tr
      : `${f.portion_label_tr} (${f.portion_g} g)`;
    return `${f.slug}|${f.name_tr}|${portion}|${f.kcal}`;
  }).join("\n");
}

export function indexFoods(foods: readonly Food[]): FoodIndex {
  return new Map(foods.flatMap((f) => [[f.id, f], [f.slug, f]]));
}

/** The food the model or the app named, by slug or id; undefined when it is not in the list. */
export function findFood(index: FoodIndex, key: string | null): Food | undefined {
  return key === null ? undefined : index.get(key);
}

/** Rounded as meal_items stores it: kcal and sodium whole, grams of nutrients to 0.1. */
export function rounded(n: Nutrition): Nutrition {
  const g = (x: number) => roundTo(x, 0.1);
  return {
    kcal: Math.round(n.kcal),
    protein_g: g(n.protein_g),
    carbs_g: g(n.carbs_g),
    fat_g: g(n.fat_g),
    fiber_g: g(n.fiber_g),
    sugar_g: g(n.sugar_g),
    sodium_mg: Math.round(n.sodium_mg),
  };
}

/** The food's nutrition for `grams` (its values are for `portion_g`). */
export function scaled(food: Food, grams: number): Nutrition {
  const k = grams / food.portion_g;
  return rounded({
    kcal: food.kcal * k,
    protein_g: food.protein_g * k,
    carbs_g: food.carbs_g * k,
    fat_g: food.fat_g * k,
    fiber_g: food.fiber_g * k,
    sugar_g: food.sugar_g * k,
    sodium_mg: food.sodium_mg * k,
  });
}

/** Grams 1 to 2,000 and at most 9.5 kcal a gram. */
export function inRange(grams: number, kcal: number): boolean {
  return grams >= GRAMS.min && grams <= GRAMS.max && kcal <= MAX_KCAL_PER_GRAM * grams;
}

export function nameIn(food: Food, language: string): string {
  return (language === "en" ? food.name_en : language === "de" ? food.name_de : null) ??
    food.name_tr;
}

export interface FoodList {
  index: FoodIndex;
  /** promptLines of the whole list. */
  lines: string;
}

let list: Promise<FoodList> | undefined;

/** The shared list (owner_id null, with a slug), read once per function instance; a failed read
 * is retried by the next call. */
export function foodList(): Promise<FoodList> {
  return list ??= (async () => {
    const { data, error } = await admin().from("foods").select(COLUMNS).is("owner_id", null)
      .not("slug", "is", null).overrideTypes<Food[], { merge: false }>();
    if (error) throw error;
    return { index: indexFoods(data), lines: promptLines(data) };
  })().catch((err) => {
    list = undefined;
    throw err;
  });
}
