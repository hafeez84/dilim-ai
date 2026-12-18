// The food screens' I/O (user story 6): search in the food list, the user's frequent foods, own
// foods, saved meals and products, a barcode, a nutrition label, an estimate from a name, the
// frequent meals of the add sheet, and logging any of them as a meal. Straight to the tables
// through row-level security, except the functions of contracts/api.md. Pure steps: foodList.ts.
import { router } from 'expo-router';

import { lookupBarcode, mealAdvice, type ApiError, type ApiResult } from './api';
import { amountOf, capitalized, itemRow, joined, nameOf, ownFoodRow, portionOf, ranked, searchTerm, type Food, type Lang, type Portion } from './foodList';
import { formatNumber } from './format';
import { mealLogged } from './notifications';
import { showOffline } from './offlineQueue';
import type { MealSlot } from './rules';
import { isAdvice, type AdviceItem, type MealSource } from './scan';
import { backToToday, devNow, localNow } from './scanFlow';
import { supabase } from './supabase';

const FOOD_COLUMNS =
  'id, owner_id, barcode, brand, name_tr, name_en, name_de, category, portion_label_tr, portion_label_en, portion_label_de, ' +
  'portion_g, kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg';

/** ponytail: the first 30 matches are ranked in code; order by similarity in SQL when the list of
 * products grows large. */
const SEARCH_LIMIT = 30;

/** Foods whose name in the user's language (or in Turkish, the list's own) contains the query. */
export async function searchFoods(query: string, lang: Lang): Promise<Food[]> {
  const term = searchTerm(query);
  if (!term) return [];
  const columns = lang === 'tr' ? ['name_tr'] : [`name_${lang}`, 'name_tr'];
  const { data, error } = await supabase
    .from('foods')
    .select(FOOD_COLUMNS)
    .or(columns.map((column) => `${column}.ilike.*${term}*`).join(','))
    .limit(SEARCH_LIMIT)
    .overrideTypes<Food[], { merge: false }>();
  if (error) throw error;
  return ranked(data, term, (food) => nameOf(food, lang));
}

export async function loadFood(id: string): Promise<Food | null> {
  const { data, error } = await supabase.from('foods').select(FOOD_COLUMNS).eq('id', id).maybeSingle().overrideTypes<Food | null, { merge: false }>();
  if (error) throw error;
  return data;
}

/** "1 kase", "1,5 şişe", "4 adet": `amount` portions as the amount controls show it and as the
 * item's portion label is stored. */
export function amountText(portion: Portion, amount: number, lang: Lang): string {
  const { value, word } = amountOf(portion, amount);
  return `${formatNumber(value, lang, Number.isInteger(value) ? 0 : 1)} ${word}`.trim();
}

/** The development clock's date (`?now=`), so the fixtures' days count as the last 30. */
const today = () => devNow()?.slice(0, 10);

type FrequentRow = Omit<Portion, 'label'> & { portion_label: string | null; times: number };

/**
 * Board 47's "Sık yenenler": the user's ten most eaten foods of the last 30 days (`frequent_foods`).
 * A food of the list comes as its row, so it is named in the user's language with its household
 * portion; an item without one (an estimate, a food typed by hand) at the portion last eaten.
 */
export async function frequentFoods(): Promise<(Food | Portion)[]> {
  const { data, error } = await supabase.rpc('frequent_foods', today() ? { p_today: today() } : {});
  if (error) throw error;
  const rows: FrequentRow[] = data;
  const ids = rows.flatMap((row) => (row.food_id ? [row.food_id] : []));
  const foods = new Map((ids.length > 0 ? await foodsWhere('id', ids) : []).map((food) => [food.id, food]));
  return rows.map(({ portion_label, times: _times, ...rest }) => (rest.food_id && foods.get(rest.food_id)) || { ...rest, label: portion_label ?? '' });
}

/** Foods by ids, or by the food list's slugs (development presets name the boards' foods so). */
export async function foodsWhere(by: 'id' | 'slug', keys: readonly string[]): Promise<Food[]> {
  const { data, error } = await supabase.from('foods').select(FOOD_COLUMNS).in(by, keys).overrideTypes<Food[], { merge: false }>();
  if (error) throw error;
  return data;
}

export const isFood = (x: Food | Portion): x is Food => 'name_tr' in x;

/** An item of a saved or frequent meal, shaped like a `meal_items` row. */
export type StoredItem = Omit<Portion, 'label'> & { portion_label: string | null; eaten_fraction: number };

export type SavedMeal = { id: string; name: string; items: StoredItem[]; kcal: number };

export async function savedMeals(): Promise<SavedMeal[]> {
  const { data, error } = await supabase
    .from('saved_meals')
    .select('id, name, items, kcal')
    .order('created_at', { ascending: false })
    .overrideTypes<SavedMeal[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** The user's own foods (row-level security shows only theirs among foods with an owner). */
export async function ownFoods(): Promise<Food[]> {
  const { data, error } = await supabase
    .from('foods')
    .select(FOOD_COLUMNS)
    .not('owner_id', 'is', null)
    .order('created_at', { ascending: false })
    .overrideTypes<Food[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** ponytail: products are found among the last 100 items logged; a saved-products table when
 * someone logs more between two products. */
const PRODUCT_LOOKBACK = 100;

/** The barcode products the user has logged, latest first (FR-071 "saved products"). */
export async function loggedProducts(): Promise<Food[]> {
  const { data, error } = await supabase
    .from('meal_items')
    .select(`food_id, foods!inner(${FOOD_COLUMNS})`)
    .not('foods.barcode', 'is', null)
    .order('created_at', { ascending: false })
    .limit(PRODUCT_LOOKBACK)
    .overrideTypes<{ food_id: string; foods: Food }[], { merge: false }>();
  if (error) throw error;
  const seen = new Set<string>();
  return data.flatMap(({ foods }) => (seen.has(foods.id) ? [] : (seen.add(foods.id), [foods])));
}

/** Board 39 (FR-173): meals of `slot` eaten twice or more in 30 days, at most three. */
export type FrequentMeal = { title: string; slot: MealSlot; kcal: number; items: StoredItem[] };

export async function frequentMeals(slot: MealSlot): Promise<FrequentMeal[]> {
  const { data, error } = await supabase.rpc('frequent_meals', { p_slot: slot, ...(today() ? { p_today: today() } : {}) });
  if (error) throw error;
  const rows: FrequentMeal[] = data;
  return rows;
}

// ------------------------------------------------------------------------------------ logging

/** Writes a meal with its items now (the development clock when one is set) and tells the
 * reminders, as a photo meal does (scanFlow.ts). No advice: those columns stay null. */
async function insertMeal(meal: { slot: MealSlot; source: MealSource; title: string }, items: readonly object[]): Promise<void> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new Error('no session');
  const at = localNow();
  const date = at.slice(0, 10);
  const inserted = await supabase
    .from('meals')
    .insert({ ...meal, title: meal.title.slice(0, 80), user_id: userId, local_date: date, eaten_at: at })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (inserted.error) throw inserted.error;
  const rows = await supabase.from('meal_items').insert(items.map((item) => ({ ...item, user_id: userId, meal_id: inserted.data.id })));
  if (rows.error) {
    await supabase.from('meals').delete().eq('id', inserted.data.id);
    throw rows.error;
  }
  mealLogged(meal.slot, date);
}

/** "Öğüne ekle" (boards 46, 48) and the plus of a search row: `amount` portions as one item. */
export const logPortion = (portion: Portion, amount: number, label: string, slot: MealSlot, source: MealSource) =>
  insertMeal({ slot, source, title: portion.name }, [itemRow(portion, amount, label)]);

/** A saved or frequent meal again, with its items as they were eaten. */
export const logStored = (title: string, items: readonly StoredItem[], slot: MealSlot) =>
  insertMeal({ slot, source: 'search', title }, items);

/** Board 101's promise ("bir dahaki sefere hatırlarım"): an estimate becomes the user's own food at
 * the amount the user set, found by the next search; the logged item then points to it. Null when
 * it could not be stored: not worth failing the meal for. */
export async function rememberEstimate(portion: Portion, amount: number, label: string, lang: Lang): Promise<string | null> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return null;
  const { data, error } = await supabase
    .from('foods')
    .insert({ ...ownFoodRow(itemRow(portion, amount, label), lang), owner_id: userId })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (error) console.warn('estimate not remembered', error.message);
  return data?.id ?? null;
}

// ------------------------------------------------------------------ barcode, label, estimate

/** What the product screen (board 46) shows: a barcode product or a label just read. */
export type Product = { portion: Portion; brand: string | null; source: 'barcode' | 'label' };

let product: Product | null = null;
export const shownProduct = () => product;

export function showProduct(next: Product) {
  product = next;
}

export const productOf = (food: Food, lang: Lang): Product => ({ portion: portionOf(food, lang), brand: food.brand, source: 'barcode' });

const itemPortion = ({ advised_fraction: _advised, portion_label, ...item }: AdviceItem): Portion => ({ ...item, label: portion_label });

/** The product of a code; `not_found` when nobody knows it (contracts/api.md). */
export async function scanBarcode(code: string, lang: Lang, stubCase?: string): Promise<ApiResult<Product>> {
  const result = await lookupBarcode(code, stubCase);
  return result.ok ? { ok: true, data: productOf(result.data.food, lang) } : result;
}

const noItem = { ok: false, error: { code: 'unknown', message: 'the answer carries no item', status: null, data: {} } } as const;

/** A photo of a nutrition label (kind `label`): one item with the label's values, no advice. */
export async function readLabel(image: string, stubCase?: string): Promise<ApiResult<Product>> {
  const result = await mealAdvice({ kind: 'label', image: { media_type: 'image/jpeg', data: image }, slot: null, local_time: localNow() }, stubCase);
  if (!result.ok) return result;
  const item = 'items' in result.data ? result.data.items[0] : undefined;
  return item ? { ok: true, data: { portion: itemPortion(item), brand: null, source: 'label' } } : noItem;
}

/** What the search hands back in pick mode (`/food/search?pick=1`, from boards 42 and 116): foods
 * with the amount eaten, taken once by the screen that asked, when it is focused again. */
export type Picked = { portion: Portion; amount: number };
let picks: Picked[] = [];

export function pickFoods(next: Picked[]) {
  picks = next;
}

export function takePicks(): Picked[] {
  const taken = picks;
  picks = [];
  return taken;
}

/** What `/food/picked` shows: an estimate, or a frequent item that is not in the food list, with
 * the slot the server chose for an estimate. */
let picked: { portion: Portion; slot: MealSlot | null } | null = null;
export const pickedPortion = () => picked;

export function pickPortion(portion: Portion, slot: MealSlot | null = null) {
  picked = { portion, slot };
}

/** Board 101 (FR-172): the calories of `name` estimated by meal-advice (kind `text`), marked as an
 * estimate, picked for the detail with the slot the server chose. Several items become one portion
 * named `severalLabel`. */
export async function estimateFood(name: string, severalLabel: string, stubCase?: string): Promise<ApiResult<Portion>> {
  const result = await mealAdvice({ kind: 'text', text: name, slot: null, local_time: localNow() }, stubCase);
  if (!result.ok) return result;
  if (!isAdvice(result.data) || result.data.items.length === 0) return noItem;
  const parts = result.data.items.map(itemPortion);
  const label = parts.length === 1 ? parts[0]!.label : severalLabel;
  const portion = { ...joined(capitalized(name.trim()), label, parts), estimated: true };
  pickPortion(portion, result.data.slot as MealSlot);
  return { ok: true, data: portion };
}

/**
 * Opens the screen of an error that has one (contracts/api.md) and says so; false for those the
 * screen shows itself. `photo`: the plate camera's failure screen (board 41) fits a label photo.
 */
export function errorShown(error: ApiError, photo: boolean): boolean {
  switch (error.code) {
    case 'offline':
      showOffline(true); // board 83
      return true;
    case 'daily_limit':
      router.push({ pathname: '/scan/limit', params: typeof error.data.limit === 'number' ? { limit: String(error.data.limit) } : {} });
      return true;
    // D31: the trial screen comes with story 7 and board 64 with story 8; until then Today. A lost
    // session is taken to sign-in by the session guard.
    case 'subscription_required':
    case 'consent_required':
      backToToday();
      return true;
    case 'unauthorized':
      return true;
    case 'not_food':
    case 'unreadable':
    case 'ai_unavailable':
      if (!photo) return false;
      router.push({ pathname: '/scan/failed', params: { code: error.code } });
      return true;
    default:
      return false;
  }
}
