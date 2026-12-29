// The weekly menu (user story 4) as the app reads and changes it: this week's weekly_menus row with
// its menu_meals (read-only for users), the `menu` function for generate, change and dislike
// (contracts/api.md), and a menu meal logged as the menu has it. The pure steps are in menuWeek.ts.
import { router } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { callFunction, type ApiError, type Exclusion } from './api';
import { menuErrorKey } from './menuErrorKey';
import { localToday } from './day';
import { eatenRows, shownStatus, type Food, type Lang, type MenuMeal, type WeekMenu } from './menuWeek';
import { mealLogged } from './notifications';
import { showOffline } from './offlineQueue';
import { localTime } from './scan';
import { devNow } from './scanFlow';
import { supabase } from './supabase';

/** data-model.md, profiles.timezone: the default while the profile's zone is not known yet. */
const DEFAULT_ZONE = 'Europe/Istanbul';
/** How often the menu's status is read while it is being prepared ("yarım dakika kadar sürer"). */
const POLL_MS = 3000;

const MEAL_COLUMNS = 'id, day, slot, title, items, kcal, note';
const FOOD_COLUMNS = 'id, name_tr, name_en, name_de, category, portion_g, fiber_g, sugar_g, sodium_mg';

/** The user's date: the development clock when a route was opened with `?now=` (app/_layout.tsx),
 * else the day in the profile's time zone. */
export const menuToday = (timeZone: string | null) => devNow()?.slice(0, 10) ?? localToday(timeZone ?? DEFAULT_ZONE);

/** A menu with the foods of its items and which of its meals are logged (menu meal id → meal id). */
export type Week = { menu: WeekMenu; foods: Map<string, Food>; logged: Map<string, string> };

async function foodsOf(meals: readonly MenuMeal[]): Promise<Map<string, Food>> {
  const ids = [...new Set(meals.flatMap((m) => m.items.flatMap((i) => (i.food_id ? [i.food_id] : []))))];
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.from('foods').select(FOOD_COLUMNS).in('id', ids).overrideTypes<Food[], { merge: false }>();
  if (error) throw error;
  return new Map(data.map((f) => [f.id, f]));
}

async function loggedOf(mealIds: readonly string[]): Promise<Map<string, string>> {
  if (mealIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from('meals')
    .select('id, menu_meal_id')
    .in('menu_meal_id', mealIds)
    .overrideTypes<{ id: string; menu_meal_id: string }[], { merge: false }>();
  if (error) throw error;
  return new Map(data.map((m) => [m.menu_meal_id, m.id]));
}

type MenuRow = Omit<WeekMenu, 'meals'> & { menu_meals: MenuMeal[] };

/**
 * The menu of the week starting `weekStart`, or null. `asked` is false while the user never had a
 * menu: the first one is asked for after the exclusions question (FR-161, D46), so a user with any
 * menu has been asked, and so has one who went through the onboarding.
 */
export async function loadWeek(weekStart: string): Promise<{ week: Week | null; asked: boolean }> {
  const { data, error } = await supabase
    .from('weekly_menus')
    .select(`id, week_start, target_kcal, changes_used, status, updated_at, menu_meals(${MEAL_COLUMNS})`)
    .eq('week_start', weekStart)
    .maybeSingle()
    .overrideTypes<MenuRow | null, { merge: false }>();
  if (error) throw error;
  if (!data) {
    const any = await supabase.from('weekly_menus').select('id').limit(1);
    if (any.error) throw any.error;
    if (any.data.length > 0) return { week: null, asked: true };
    // The onboarding asks the exclusions (board 12) and stores the answers of boards 141 to 147
    // with the profile: a user with those answers has been asked (D141). Older profiles have none.
    const profile = await supabase.from('profiles').select('onboarding_answers').maybeSingle();
    if (profile.error) throw profile.error;
    return { week: null, asked: Object.keys(profile.data?.onboarding_answers ?? {}).length > 0 };
  }
  const { menu_meals: meals, ...menu } = data;
  const [foods, logged] = await Promise.all([foodsOf(meals), loggedOf(meals.map((m) => m.id))]);
  return { week: { menu: { ...menu, status: shownStatus(menu, Date.now()), meals }, foods, logged }, asked: true };
}

/** Whether the user has a menu for the week starting `weekStart`. */
export async function hasMenu(weekStart: string): Promise<boolean> {
  const { data, error } = await supabase.from('weekly_menus').select('id').eq('week_start', weekStart).limit(1);
  if (error) throw error;
  return data.length > 0;
}

/** The menu meal with its week's id and what it needs to be shown and logged; null when it is not
 * there (replaced by a change). By day and slot instead of id: a dislike may replace the meal by a
 * new row. */
export async function loadMenuMeal(where: { id: string } | { menuId: string; day: string; slot: string }) {
  let query = supabase.from('menu_meals').select(`${MEAL_COLUMNS}, menu_id`);
  query = 'id' in where ? query.eq('id', where.id) : query.eq('menu_id', where.menuId).eq('day', where.day).eq('slot', where.slot);
  const { data, error } = await query.maybeSingle().overrideTypes<(MenuMeal & { menu_id: string }) | null, { merge: false }>();
  if (error) throw error;
  if (!data) return null;
  const { menu_id: menuId, ...meal } = data;
  const [foods, logged] = await Promise.all([foodsOf([meal]), loggedOf([meal.id])]);
  return { meal, menuId, foods, loggedMealId: logged.get(meal.id) ?? null };
}

export type MenuRequest =
  | { action: 'generate'; exclusions?: Exclusion[] }
  | { action: 'change' }
  | { action: 'dislike'; menu_meal_id: string };

/** contracts/api.md, `POST menu`: 202 while the work goes on; `no_changes_left` carries `renews_on`. */
export const askMenu = (request: MenuRequest) => callFunction<{ status: 'preparing'; changes_left: number }>('menu', request);

/** Opens the screen of an error that has one (contracts/api.md) and says so; false for the others,
 * which leave the menu as it is. */
export function errorShown(error: ApiError): boolean {
  switch (error.code) {
    case 'offline':
      showOffline(true); // board 83
      return true;
    // To Today, which opens the trial screen (board 20) or the privacy screen (board 64) over
    // itself (refusal.ts).
    case 'subscription_required':
    case 'consent_required':
      router.navigate('/');
      return true;
    case 'unauthorized': // the session guard takes the user to sign-in
      return true;
    default:
      return false;
  }
}

export { menuErrorKey };

/** Reads the menu's status every few seconds while `waiting`, and calls `onDone` with it once it is
 * no longer being prepared (ready, or failed or past the function's limit: then the menu that is
 * there is shown). */
export function useMenuDone(menuId: string | undefined, waiting: boolean, onDone: (status: WeekMenu['status']) => void) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (!menuId || !waiting) return;
    let current = true;
    const timer = setInterval(() => {
      void supabase
        .from('weekly_menus')
        .select('status, updated_at')
        .eq('id', menuId)
        .single()
        .overrideTypes<Pick<WeekMenu, 'status' | 'updated_at'>, { merge: false }>()
        .then(({ data }) => {
          const status = data && shownStatus(data, Date.now());
          if (current && status && status !== 'preparing') done(status);
        });
    }, POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [menuId, waiting]);
}

/**
 * "Menüdeki gibi yedim": the meal and its items as the menu has them, eaten now, linked to the menu
 * meal; the same tables and rules as a photo meal (scanFlow.ts), and the reminders are told.
 */
export async function eatAsMenu(meal: MenuMeal, foods: ReadonlyMap<string, Food>, lang: Lang): Promise<void> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new Error('no session');
  // As scanFlow.ts: the development clock is on the boards' user's clock, Istanbul (+03:00).
  const dev = devNow();
  const at = dev ? `${dev}:00+03:00` : localTime(new Date());
  const date = at.slice(0, 10);
  const rows = eatenRows(meal, foods, lang);
  const inserted = await supabase
    .from('meals')
    .insert({ ...rows.meal, user_id: userId, local_date: date, eaten_at: at })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (inserted.error) throw inserted.error;
  const items = await supabase.from('meal_items').insert(rows.items.map((row) => ({ ...row, user_id: userId, meal_id: inserted.data.id })));
  if (items.error) {
    await supabase.from('meals').delete().eq('id', inserted.data.id);
    throw items.error;
  }
  mealLogged(meal.slot, date);
}
