// The weekly menu's data (data-model.md, weekly_menus and menu_meals) and the pure steps around it:
// the week's days, the meals of a day in slot order, dish names in the user's language and the rows
// "Menüdeki gibi yedim" writes. No imports, so `deno test` runs it as it is; menu.ts does the I/O.
// Every calorie value is the menu's own (the server built it with rules.ts); nothing is computed here.

export type MenuSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'evening_snack' | 'iftar' | 'sahur';
export type Lang = 'tr' | 'en' | 'de';

/** FR-053; the database allows `weekly_menus.changes_used` 0 to 3. */
export const CHANGES_PER_WEEK = 3;

/** One entry of `menu_meals.items`. */
export type MenuItem = {
  food_id: string | null;
  name: string;
  portion_label: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

export type MenuMeal = {
  id: string;
  day: string;
  slot: MenuSlot;
  title: string;
  items: MenuItem[];
  kcal: number;
  note: string | null;
};

export type WeekMenu = {
  id: string;
  week_start: string;
  target_kcal: number;
  changes_used: number;
  status: 'preparing' | 'ready' | 'failed';
  /** Set by the menu function on every write of the row. */
  updated_at: string;
  meals: MenuMeal[];
};

/** The menu function's STALE_MINUTES (supabase/functions/menu/handler.ts): a menu preparing for
 * longer counts as failed, and the menu that is there is shown. */
export const PREPARING_STALE_MINUTES = 10;

/** The status to show: `preparing` past the function's limit is `failed`. `now` in milliseconds. */
export function shownStatus(menu: Pick<WeekMenu, 'status' | 'updated_at'>, now: number): WeekMenu['status'] {
  if (menu.status !== 'preparing') return menu.status;
  return now - Date.parse(menu.updated_at) > PREPARING_STALE_MINUTES * 60_000 ? 'failed' : 'preparing';
}

/** The columns of a food a menu item needs: its names, and what `menu_meals.items` leaves out. */
export type Food = {
  id: string;
  name_tr: string;
  name_en: string | null;
  name_de: string | null;
  category: string;
  portion_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
};

/** A calendar date "YYYY-MM-DD" moved by whole days; UTC, so no time zone shifts it. The week's
 * Monday comes from rules.ts's `mondayOf` (D51), which this file cannot import under `deno test`. */
export function addDays(iso: string, days: number): string {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export const weekDays = (weekStart: string) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

export const changesLeft = (changesUsed: number) => Math.max(0, CHANGES_PER_WEEK - changesUsed);

/** Unused changes are not carried over; the allowance renews on the next Monday (FR-054). */
export const renewsOn = (weekStart: string) => addDays(weekStart, 7);

/** The normal day and the fasting day (D78: sahur, iftar, the evening snack) in one order. */
const slotOrder: readonly MenuSlot[] = ['sahur', 'breakfast', 'lunch', 'snack', 'dinner', 'iftar', 'evening_snack'];

/** The day's meals in the order of the day. */
export const mealsOf = (meals: readonly MenuMeal[], day: string) =>
  meals.filter((m) => m.day === day).sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot));

/** The slots a plate photo may be asked for: the normal day's, and iftar and sahur, which
 * meal-advice takes for a user in Ramadan mode (story 10). */
const adviceSlots: readonly MenuSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'evening_snack', 'iftar', 'sahur'];

/**
 * The menu meal a plate photo is taken for, from the camera's route (`/scan?menuMealId=…&slot=…`,
 * "Yerken tabağı çek" on board 33); undefined for a photo from Today or the plus button. The slot
 * goes with the photo when meal-advice takes it; otherwise the server picks one by the clock.
 */
export function menuPhoto(params: { menuMealId?: string; slot?: string }): { id: string; slot: MenuSlot | null } | undefined {
  if (!params.menuMealId) return undefined;
  return { id: params.menuMealId, slot: adviceSlots.find((s) => s === params.slot) ?? null };
}

/** The dish name from the food list in the user's language, else the item's own name. */
export function itemName(item: MenuItem, foods: ReadonlyMap<string, Food>, lang: Lang): string {
  const food = item.food_id ? foods.get(item.food_id) : undefined;
  if (!food) return item.name;
  return (lang === 'en' ? food.name_en : lang === 'de' ? food.name_de : null) ?? food.name_tr;
}

const tenth = (x: number) => Math.round(x * 10) / 10;

/**
 * The meals and meal_items rows of a menu meal eaten as the menu has it, without user, date and
 * time. Calories and macros are the menu's; the category and the values `menu_meals.items` does not
 * carry (fibre, sugar, sodium) come from the food, for the item's grams, rounded as meal_items
 * stores them (as the server's `scaled` in _shared/foods.ts).
 */
export function eatenRows(meal: MenuMeal, foods: ReadonlyMap<string, Food>, lang: Lang) {
  const items = meal.items.map((item) => {
    const food = item.food_id ? foods.get(item.food_id) : undefined;
    const k = food ? item.grams / food.portion_g : 0;
    return {
      food_id: food ? item.food_id : null,
      name: itemName(item, foods, lang),
      portion_label: item.portion_label,
      grams: item.grams,
      category: food?.category ?? 'mixed',
      kcal: Math.round(item.kcal),
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      fiber_g: tenth((food?.fiber_g ?? 0) * k),
      sugar_g: tenth((food?.sugar_g ?? 0) * k),
      sodium_mg: Math.round((food?.sodium_mg ?? 0) * k),
      eaten_fraction: 1,
      estimated: !food,
    };
  });
  return {
    meal: {
      slot: meal.slot,
      source: 'menu' as const,
      // 0004_menu.sql: the menu meal's title becomes the meal's title (both 1 to 80 characters).
      title: meal.title,
      menu_meal_id: meal.id,
    },
    items,
  };
}
