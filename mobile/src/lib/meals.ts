// A logged meal (board 44): read it with its items, change what was eaten of each item, delete it,
// save it to the user's meals. Straight to the tables through row-level security (api.md).
import { localToday, wallClock } from './day';
import { mealDeleted } from './notifications';
import type { FoodCategory, MealSlot } from './rules';
import { supabase } from './supabase';

export type MealItem = {
  id: string;
  food_id: string | null;
  name: string;
  portion_label: string | null;
  grams: number;
  category: FoodCategory;
  /** This and the nutrients: the full portion; `eaten_fraction` says how much of it was eaten. */
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  advised_fraction: number | null;
  eaten_fraction: number;
  estimated: boolean;
};

export type Meal = {
  id: string;
  title: string;
  slot: MealSlot;
  /** "08:20" on the user's clock. */
  time: string;
  /** Null when the meal had no advice. */
  ate_as_advised: boolean | null;
  /** Logged on the user's today (board 117 says "bugünkü" then). */
  today: boolean;
  photo_path: string | null;
  items: MealItem[];
};

const ITEM_COLUMNS =
  'id, food_id, name, portion_label, grams, category, kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, advised_fraction, eaten_fraction, estimated';

type MealRow = Omit<Meal, 'time' | 'today' | 'items'> & { local_date: string; eaten_at: string; meal_items: MealItem[] };

/** The meal, or null when it is not there (deleted, or another user's). */
export async function loadMeal(id: string, userId: string): Promise<Meal | null> {
  const [meal, profile] = await Promise.all([
    supabase
      .from('meals')
      .select(`id, title, slot, local_date, eaten_at, ate_as_advised, photo_path, meal_items(${ITEM_COLUMNS})`)
      .eq('id', id)
      .order('created_at', { referencedTable: 'meal_items' })
      .maybeSingle()
      .overrideTypes<MealRow | null, { merge: false }>(),
    supabase.from('profiles').select('timezone').eq('id', userId).single().overrideTypes<{ timezone: string }, { merge: false }>(),
  ]);
  if (meal.error) throw meal.error;
  if (profile.error) throw profile.error;
  if (!meal.data) return null;
  const { local_date, eaten_at, meal_items, ...rest } = meal.data;
  const { timezone } = profile.data;
  return { ...rest, time: wallClock(new Date(eaten_at), timezone).time, today: local_date === localToday(timezone), items: meal_items };
}

/** What was eaten of an item's value ("kcal", "protein_g", …), summed like the view day_totals. */
export const eaten = (items: readonly MealItem[], key: 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g') =>
  items.reduce((sum, item) => sum + item[key] * item.eaten_fraction, 0);

/** Stores the new eaten fractions (same order as `meal.items`); a meal that had advice is again
 * "as advised" exactly when every item is eaten as advised. */
export async function saveFractions(meal: Meal, fractions: readonly number[]): Promise<void> {
  const results = await Promise.all(
    meal.items.flatMap((item, i) =>
      fractions[i] === item.eaten_fraction ? [] : [supabase.from('meal_items').update({ eaten_fraction: fractions[i] }).eq('id', item.id)],
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
  if (meal.ate_as_advised === null) return;
  const asAdvised = meal.items.every((item, i) => fractions[i] === (item.advised_fraction ?? 1));
  if (asAdvised === meal.ate_as_advised) return;
  const { error } = await supabase.from('meals').update({ ate_as_advised: asAdvised }).eq('id', meal.id);
  if (error) throw error;
}

/** Deletes the meal; its items and any day adjustment it caused go with it (on delete cascade). */
export async function deleteMeal(meal: Meal): Promise<void> {
  const { error } = await supabase.from('meals').delete().eq('id', meal.id);
  if (error) throw error;
  mealDeleted();
  // A kept plate photo goes too; if that fails the meal is gone already and the photo is removed
  // with the account (Constitution III).
  if (meal.photo_path) await supabase.storage.from('plates').remove([meal.photo_path]);
}

/** Saves the meal as eaten to the user's meals (saved_meals), once per name. */
export async function saveFavourite(meal: Meal, userId: string): Promise<void> {
  const name = meal.title.slice(0, 60);
  const existing = await supabase.from('saved_meals').select('id').eq('name', name).limit(1);
  if (existing.error) throw existing.error;
  if (existing.data.length > 0) return;
  const items = meal.items.filter((item) => item.eaten_fraction > 0).map(({ id: _id, advised_fraction: _advised, ...item }) => item);
  const { error } = await supabase
    .from('saved_meals')
    .insert({ user_id: userId, name, items, kcal: Math.round(eaten(meal.items, 'kcal')) });
  if (error) throw error;
}

/** Board 116's "Eksik bir şey ekle": rows for foods picked in the search (foodList.ts `addedRow`)
 * join the meal. Eating something the advice did not plan is not eating as advised. */
export async function addItems(meal: Meal, userId: string, rows: readonly object[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await supabase.from('meal_items').insert(rows.map((row) => ({ ...row, user_id: userId, meal_id: meal.id })));
  if (error) throw error;
  if (meal.ate_as_advised === null) return;
  const updated = await supabase.from('meals').update({ ate_as_advised: false }).eq('id', meal.id);
  if (updated.error) throw updated.error;
}
