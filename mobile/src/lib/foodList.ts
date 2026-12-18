// The food list as the food screens use it (data-model.md, foods and saved_meals): a food in the
// user's language, its household portion split for the screens, and the meal_items row of an
// amount of it. No imports, so `deno test` runs it as it is; foods.ts does the I/O. Every value is
// the food list's (per portion), the label's or the model's estimate, times the amount the user
// chose; nothing is typed in.

export type Lang = 'tr' | 'en' | 'de';

/** A row of `foods`; nutrition per portion. */
export type Food = {
  id: string;
  owner_id: string | null;
  barcode: string | null;
  /** A barcode product's brand (board 46); null for the food list. */
  brand: string | null;
  name_tr: string;
  name_en: string | null;
  name_de: string | null;
  category: string;
  portion_label_tr: string;
  portion_label_en: string | null;
  portion_label_de: string | null;
  portion_g: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
};

/** One portion of what is shown and logged: a food, or an item the model estimated or read from a
 * label (then without a food id). */
export type Portion = {
  food_id: string | null;
  name: string;
  /** "1 kase", "4 adet (120 g)", "1 şiş, yaklaşık 150 g" */
  label: string;
  grams: number;
  category: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  /** Nutrition from the model, not from the food list or a label (FR-172). */
  estimated: boolean;
};

const inLang = (lang: Lang, tr: string, en: string | null, de: string | null) => (lang === 'en' ? en : lang === 'de' ? de : null) ?? tr;

export const nameOf = (food: Food, lang: Lang) => inLang(lang, food.name_tr, food.name_en, food.name_de);

export function portionOf(food: Food, lang: Lang): Portion {
  return {
    food_id: food.id,
    name: nameOf(food, lang),
    label: inLang(lang, food.portion_label_tr, food.portion_label_en, food.portion_label_de),
    grams: food.portion_g,
    category: food.category,
    kcal: food.kcal,
    protein_g: food.protein_g,
    carbs_g: food.carbs_g,
    fat_g: food.fat_g,
    fiber_g: food.fiber_g,
    sugar_g: food.sugar_g,
    sodium_mg: food.sodium_mg,
    estimated: false,
  };
}

/** "4 adet (120 g)" → 4, "adet", "120 g"; "1 şiş, yaklaşık 150 g" → 1, "şiş", "150 g"; "1 kase" →
 * 1, "kase", null; a product's "300 ml şişe" → 1, "şişe", "300 ml". `count` is null when the label
 * does not start with a number. */
export function splitLabel(label: string): { count: number | null; word: string; amount: string | null } {
  let rest = label.trim();
  let amount: string | null = null;
  const paren = /\(([^)]*)\)\s*$/.exec(rest);
  if (paren) {
    amount = paren[1]!.trim() || null;
    rest = rest.slice(0, paren.index).trim();
  }
  const comma = rest.search(/,\s/); // not the decimal comma of "1,5 adet"
  if (comma >= 0) {
    amount ??= rest.slice(comma + 1).replace(/^\s*(yaklaşık|about|etwa|ca\.)\s*/i, '').trim() || null;
    rest = rest.slice(0, comma).trim();
  }
  const pack = /^(\d+(?:[.,]\d+)?\s*(?:ml|cl|l|g|kg))\s+(\S.*)$/i.exec(rest);
  if (pack && !amount) return { count: 1, word: pack[2]!, amount: pack[1]! };
  const number = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(rest);
  return number ? { count: Number(number[1]!.replace(',', '.')), word: number[2]!, amount } : { count: null, word: rest, amount };
}

/** Steps of the amount control (boards 46, 48): half portions from a half to ten. */
export const AMOUNT_STEP = 0.5;
export const MIN_AMOUNT = 0.5;
export const MAX_AMOUNT = 10;

/** The number and word the amount control shows ("1,5 kase" is 1.5 and "kase"); grams when the
 * label starts without a number. */
export function amountOf(portion: Portion, amount: number): { value: number; word: string } {
  const { count, word } = splitLabel(portion.label);
  return count === null ? { value: portion.grams * amount, word: 'g' } : { value: count * amount, word };
}

const tenth = (x: number) => Math.round(x * 10) / 10;

/** What `amount` portions weigh, as the label says it ("(300 ml)" → 600 ml at two), else in grams. */
export function weightOf(portion: Portion, amount: number): { value: number; unit: string } {
  const said = /^(\d+(?:[.,]\d+)?)\s*(\S+)$/.exec(splitLabel(portion.label).amount ?? '');
  return said ? { value: tenth(Number(said[1]!.replace(',', '.')) * amount), unit: said[2]! } : { value: tenth(portion.grams * amount), unit: 'g' };
}

/** The meal_items row of `amount` portions, without user and meal: the values scaled and rounded as
 * meal_items stores them; `label` is what the amount control showed ("2 kase"). No advice. */
export function itemRow(portion: Portion, amount: number, label: string) {
  return {
    food_id: portion.food_id,
    name: portion.name,
    portion_label: label,
    grams: tenth(portion.grams * amount),
    category: portion.category,
    kcal: Math.round(portion.kcal * amount),
    protein_g: tenth(portion.protein_g * amount),
    carbs_g: tenth(portion.carbs_g * amount),
    fat_g: tenth(portion.fat_g * amount),
    fiber_g: tenth(portion.fiber_g * amount),
    sugar_g: tenth(portion.sugar_g * amount),
    sodium_mg: Math.round(portion.sodium_mg * amount),
    eaten_fraction: 1,
    estimated: portion.estimated,
  };
}

/** A food picked in the search for the scan in progress (board 42's "Eksik bir şey ekle"): one
 * portion shaped like an item of the advice, advised whole; the fix screen sets its amount. */
export function adviceItemOf({ label, ...portion }: Portion) {
  return { ...portion, portion_label: label, advised_fraction: 1 };
}

/** The meal_items row of a food picked for a logged meal (board 116): the item at its portion, the
 * amount as what was eaten of it, as that screen counts every item. */
export const addedRow = (portion: Portion, amount: number, label: string) => ({ ...itemRow(portion, 1, label), eaten_fraction: amount });

/** An item of a saved meal as a portion and the share of it that was eaten (`eaten_fraction`). */
export function storedPortion({ portion_label, eaten_fraction, ...item }: Omit<Portion, 'label'> & { portion_label: string | null; eaten_fraction: number }) {
  return { portion: { ...item, label: portion_label ?? '' }, amount: eaten_fraction };
}

/** Several estimated items of one name (the estimate of board 101) as one portion of that name:
 * the values summed. ponytail: one dish per search; a sentence of several dishes is voice's job. */
export function joined(name: string, label: string, items: readonly Omit<Portion, 'name' | 'label'>[]): Portion {
  const sum = (key: 'grams' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g' | 'sugar_g' | 'sodium_mg') =>
    items.reduce((total, item) => total + item[key], 0);
  const [first] = items;
  return {
    food_id: items.length === 1 ? (first?.food_id ?? null) : null,
    name,
    label,
    grams: tenth(sum('grams')),
    category: items.length === 1 ? (first?.category ?? 'mixed') : 'mixed',
    kcal: Math.round(sum('kcal')),
    protein_g: tenth(sum('protein_g')),
    carbs_g: tenth(sum('carbs_g')),
    fat_g: tenth(sum('fat_g')),
    fiber_g: tenth(sum('fiber_g')),
    sugar_g: tenth(sum('sugar_g')),
    sodium_mg: Math.round(sum('sodium_mg')),
    estimated: items.some((item) => item.estimated),
  };
}

/** A user's own food from a logged estimate at the amount the user corrected it to, so the next
 * search finds it (board 101: "bir dahaki sefere hatırlarım"); without owner. The name is in the
 * language the user wrote it in. */
export function ownFoodRow(item: ReturnType<typeof itemRow>, lang: Lang) {
  const only = (l: Lang, text: string) => (lang === l ? text : null);
  return {
    name_tr: item.name,
    name_en: only('en', item.name),
    name_de: only('de', item.name),
    category: item.category,
    portion_label_tr: item.portion_label,
    portion_label_en: only('en', item.portion_label),
    portion_label_de: only('de', item.portion_label),
    portion_g: item.grams,
    kcal: item.kcal,
    protein_g: item.protein_g,
    carbs_g: item.carbs_g,
    fat_g: item.fat_g,
    fiber_g: item.fiber_g,
    sugar_g: item.sugar_g,
    sodium_mg: item.sodium_mg,
  };
}

/** The line under a food on board 48: well inside the slot's budget, inside it, or over it. */
export type SlotNote = 'start' | 'fits' | 'over';
export const slotNote = (kcal: number, budget: number): SlotNote => (kcal > budget ? 'over' : kcal * 2 <= budget ? 'start' : 'fits');

/** A drink by its category or by a portion in millilitres ("1 şişe (300 ml)"): board 46 says
 * "içebilirsin" for it. */
export const isDrink = (portion: Portion) =>
  portion.category === 'drink' || portion.category === 'sugary_drink' || /\d\s*(ml|l|cl)\b/i.test(portion.label);

/** The search term without the characters PostgREST filters give a meaning (`or=(…)`, `ilike`). */
export const searchTerm = (query: string) => query.replace(/[%_*,()\\"'.:]/g, ' ').replace(/\s+/g, ' ').trim();

/** "kumru" → "Kumru", "ıspanak" → "Ispanak", "içli köfte" → "İçli köfte": a typed name as a title. */
export function capitalized(text: string): string {
  const first = text.charAt(0);
  const upper = first === 'i' ? 'İ' : first === 'ı' ? 'I' : first.toUpperCase();
  return upper + text.slice(1);
}

/** Lower case with the Turkish dotted and dotless I, for both sides of a comparison. */
const fold = (text: string) => text.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();

/** Names that start with the term first, then the others; each group keeps its order. */
export function ranked<T>(rows: readonly T[], term: string, name: (row: T) => string): T[] {
  const t = fold(term);
  const starts = (row: T) => fold(name(row)).startsWith(t);
  return [...rows.filter(starts), ...rows.filter((row) => !starts(row))];
}
