// The plate flow's data (contracts/api.md, `POST meal-advice`; the types mirror
// supabase/functions/meal-advice/handler.ts, which the app cannot import) and the pure steps
// around it: what a corrected item becomes and the rows a confirmed meal writes (data-model.md,
// meals and meal_items). No imports, so `deno test` runs it as it is; scanFlow.ts does the I/O.
// Every calorie total comes from the response, which the server computed with rules.ts.

const foodCategories = ['protein', 'vegetable', 'fruit', 'bread', 'grain', 'dairy', 'fat', 'sweet', 'sugary_drink', 'drink', 'mixed'] as const;
export type FoodCategory = (typeof foodCategories)[number];

/** A category read from a row as the type says it; one the app does not know counts as `mixed`. */
export const asCategory = (x: string): FoodCategory => foodCategories.find((c) => c === x) ?? 'mixed';

/** One item of the response; `kcal` and the nutrients are the full portion. */
export interface AdviceItem {
  name: string;
  portion_label: string;
  grams: number;
  category: FoodCategory;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  /** 1, 0.5 or 0. */
  advised_fraction: number;
  food_id: string | null;
  estimated: boolean;
}

export interface Advice {
  slot: string;
  title: string;
  budget_kcal: number;
  plate_kcal: number;
  advised_kcal: number;
  left_after_kcal: number;
  verdict: 'eat_all' | 'eat_part';
  headline: string;
  explanation: string;
  over_budget_minimum: boolean;
  macros_advised: { protein_g: number; carbs_g: number; fat_g: number };
  items: AdviceItem[];
  photo_path: string | null;
  /** Items that failed the server's range checks: the fix screen opens (board 42). */
  dropped_items?: string[];
}

export interface Question {
  key: string;
  text: string;
  options: string[];
}

/** Advice, or one question and no advice (FR-169, D138: the schema allows at most one). */
export type MealAdviceResponse = Advice | { questions: Question[] };

/** The item as it goes back with kind `items`: the response item without the advice. */
export type SentItem = Omit<AdviceItem, 'advised_fraction'>;

type Photo = { media_type: 'image/jpeg'; data: string };

/** contracts/api.md: exactly one of `image`, `text`, `items`. `text` is a typed or spoken sentence
 * (never answered with questions); `label` a photo of a nutrition label (one item, no advice). */
export type MealAdviceRequest = { slot: string | null; local_time: string } & (
  | { kind: 'plate'; image: Photo; answers?: Record<string, string> }
  | { kind: 'label'; image: Photo }
  | { kind: 'text'; text: string }
  | { kind: 'items'; items: SentItem[]; note?: string }
);

/** data-model.md, `meal_source`. */
export type MealSource = 'photo' | 'menu' | 'barcode' | 'label' | 'search' | 'manual' | 'voice';

export const isAdvice = (r: MealAdviceResponse): r is Advice => !('questions' in r);

/** The calories of the advised share of an item, as the advice screen lists it (190 × 0.5 = 95). */
export const advisedItemKcal = (item: AdviceItem) => item.kcal * item.advised_fraction;

/** The amount steps of the fix screen: a share of the recognised portion, 0 removes the item. */
export const AMOUNT_STEP = 0.5;
export const MAX_AMOUNT = 3; // meal_items.eaten_fraction allows up to 3 portions

/** "1 şiş, yaklaşık 150 g" → { count: 1, unit: "şiş" }; null when the label starts without a number. */
export function splitPortion(label: string): { count: number; unit: string } | null {
  const match = /^(\d+(?:[.,]\d+)?)\s*([^,]*)/.exec(label.trim());
  return match ? { count: Number(match[1]!.replace(',', '.')), unit: match[2]!.trim() } : null;
}

/**
 * An item after the user changed its name or amount on the fix screen. The model's estimate is
 * scaled with the amount; the server takes a matched food's values from the food list itself.
 * A renamed item no longer is the food it was matched to.
 */
export function correctedItem(item: AdviceItem, name: string, amount: number, amountLabel: string): SentItem {
  const scale = (n: number) => Math.round(n * amount * 10) / 10;
  const renamed = name !== item.name;
  return {
    name,
    portion_label: amount === 1 ? item.portion_label : amountLabel,
    grams: scale(item.grams),
    category: item.category,
    kcal: Math.round(item.kcal * amount),
    protein_g: scale(item.protein_g),
    carbs_g: scale(item.carbs_g),
    fat_g: scale(item.fat_g),
    fiber_g: scale(item.fiber_g),
    sugar_g: scale(item.sugar_g),
    sodium_mg: Math.round(item.sodium_mg * amount),
    food_id: renamed ? null : item.food_id,
    estimated: renamed || item.estimated,
  };
}

export type EatenAs = 'advised' | 'all';

/** The meals row of a confirmed advice, without user, date and time. Only a plate photo is advice:
 * from any other source (the `text` kind's verdict and fractions only keep one response shape) the
 * advice columns are null (data-model.md, meals). */
export function mealRecord(advice: Advice, eaten: EatenAs, source: MealSource = 'photo') {
  const fractions = eatenFractions(advice, eaten);
  const names = advice.items.filter((_, i) => fractions[i]! > 0).map((item) => item.name);
  const advised = source === 'photo';
  return {
    slot: advice.slot,
    source,
    // Today lists a meal by what was eaten ("Menemen, peynir, ekmek", board 21).
    title: (names.length > 0 ? names : advice.items.map((item) => item.name)).join(', ').slice(0, 80) || advice.title,
    budget_kcal: advised ? advice.budget_kcal : null,
    advised_kcal: advised ? advice.advised_kcal : null,
    verdict: advised ? advice.verdict : null,
    advice_text: advised ? advice.explanation.slice(0, 300) : null,
    ate_as_advised: advised ? advice.items.every((item, i) => fractions[i] === item.advised_fraction) : null,
    photo_path: advice.photo_path,
  };
}

/** The meal_items rows of a confirmed advice, without user and meal. Integer columns are rounded. */
export function itemRecords(advice: Advice, eaten: EatenAs) {
  const fractions = eatenFractions(advice, eaten);
  return advice.items.map((item, i) => ({
    food_id: item.food_id,
    name: item.name,
    portion_label: item.portion_label,
    grams: item.grams,
    category: item.category,
    kcal: Math.round(item.kcal),
    protein_g: item.protein_g,
    carbs_g: item.carbs_g,
    fat_g: item.fat_g,
    fiber_g: item.fiber_g,
    sugar_g: item.sugar_g,
    sodium_mg: Math.round(item.sodium_mg),
    advised_fraction: item.advised_fraction,
    eaten_fraction: fractions[i]!,
    estimated: item.estimated,
  }));
}

const eatenFractions = (advice: Advice, eaten: EatenAs) =>
  advice.items.map((item) => (eaten === 'all' ? 1 : item.advised_fraction));

/** A user's own food from a corrected item (FR-170): `recognisedAs` is the name the analysis gave. */
export function ownFoodRecord(item: AdviceItem, recognisedAs: string, lang: 'tr' | 'en' | 'de') {
  // name_tr is required; the name is in the language the user wrote it in.
  const inLang = (l: 'en' | 'de', text: string) => (lang === l ? text : null);
  return {
    name_tr: item.name,
    name_en: inLang('en', item.name),
    name_de: inLang('de', item.name),
    category: item.category,
    portion_label_tr: item.portion_label,
    portion_label_en: inLang('en', item.portion_label),
    portion_label_de: inLang('de', item.portion_label),
    portion_g: item.grams,
    kcal: Math.round(item.kcal),
    protein_g: item.protein_g,
    carbs_g: item.carbs_g,
    fat_g: item.fat_g,
    fiber_g: item.fiber_g,
    sugar_g: item.sugar_g,
    sodium_mg: Math.round(item.sodium_mg),
    recognised_as: recognisedAs,
  };
}

/** "2026-12-28T19:34:00+03:00" for a date in the phone's time zone, as `local_time` wants it. */
export function localTime(at: Date): string {
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const offset = -at.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  return (
    `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}` +
    `T${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}` +
    `${sign}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`
  );
}
