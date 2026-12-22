// The checks of a weekly menu (contracts/agent.md, WeekMenu; FR-051, FR-053, FR-178, FR-179): the
// model chooses the dishes, and this file decides whether its menu may be stored. Every item that
// names a food of the list takes the list's nutrition for its grams (foods.ts `scaled`); then the
// menu is checked against the day's target from rules.ts, the user's exclusions and avoid list, the
// no-pork rule, the repetition limit and, for a change, how much of it is new. A day that misses
// its calories by a little is scaled within fixed limits, portions only. Pure: the menu function
// reads the rows and the reply and writes what passes.

import { type Food, inRange, nameIn, scaled } from "./foods.ts";
import { type MealSlot, PARAMS, roundTo, servedIn } from "./rules.ts";
import type { Exclusion as ExclusionSchema, WeekMenu } from "./schemas.ts";
import { type Language, usableExplanation } from "./templates.ts";

export type Exclusion = (typeof ExclusionSchema.options)[number];

/** The limits of agent.md, in one place for the checks and the prompt. */
export const MENU_RULES = {
  /** A day's total within this many percent of the target (FR-051). */
  dayTolerancePercent: 5,
  /** A day's protein at least this share of the target (FR-051). */
  minProteinPercent: 90,
  /** For a user with heart_kidney, a day's protein at most this share of the (lowered, D54)
   * target (D62); other users have no upper limit. */
  maxProteinPercentHeartKidney: 130,
  /** No main dish more often than this in a week (FR-051); breakfasts are not counted (D138). */
  maxMainRepeats: 2,
  /** After a change, at least this share of the new main dishes is not in the replaced menu. */
  minChangedPercent: 70,
  /** The factor portions of an offending day may be scaled by. */
  scale: { min: 0.8, max: 1.2 },
} as const;

/**
 * The foods that count as a source of calcium for a user who excludes lactose (D138). The food list
 * has no calcium column; these are the lactose-free dishes whose recipes (data/foods/dishes/) give
 * roughly 100 mg or more a portion by USDA values for their ingredients: small fish eaten whole,
 * white beans, spinach, okra and leek (a plant source is absorbed less well than milk's). The
 * prompt names them and evals/menus.ts counts the days that have one; the registered dietitian is
 * to confirm the set.
 */
export const CALCIUM_SLUGS: readonly string[] = [
  "etli_bamya",
  "hamsi_tava",
  "kiymali_ispanak",
  "kuru_fasulye",
  "kuru_fasulye_etsiz",
  "yumurtali_ispanak",
  "zeytinyagli_pirasa",
];

/** A food of the shared list with what the menu needs besides its nutrition. */
export interface MenuFood extends Food {
  portion_label_en: string | null;
  portion_label_de: string | null;
  contains: Exclusion[];
  in_season: number[] | null;
  menu_slots: MealSlot[];
}

/** The list by id and by slug. */
export type MenuFoods = ReadonlyMap<string, MenuFood>;

export function menuFoods(foods: readonly MenuFood[]): MenuFoods {
  return new Map(foods.flatMap((f) => [[f.id, f], [f.slug, f]]));
}

/** An item as menu_meals.items stores it; food_id is the food's uuid, or null outside the list. */
export type MenuItem = WeekMenu["days"][number]["meals"][number]["items"][number];

/** A menu meal: one the model wrote, or one already stored. `kcal` is the sum of its items. */
export interface MenuMeal {
  date: string;
  slot: MealSlot;
  title: string;
  note: string;
  items: MenuItem[];
  kcal: number;
}

/** A meal to write, with the calories it is aimed at. */
export interface MealTarget {
  date: string;
  slot: MealSlot;
  kcal: number;
}

/** What one request asks for and what its menu is checked against. */
export interface MenuRequest {
  kind: "week" | "change" | "rebuild" | "dislike";
  targetKcal: number;
  proteinG: number;
  /** The meals to write. */
  fill: MealTarget[];
  /** The meals of the week that stay: they count for day totals and repetition. */
  kept: MenuMeal[];
  /** Main dishes (mainDish keys) of the menu being replaced; a change must mostly differ. */
  previousMains: string[];
  exclusions: Exclusion[];
  /** Slugs or names the user does not want (preference notes with effect.menu_avoid). */
  avoid: string[];
  /** Days on which the user has already logged meals that are not menu meals (today): the menu
   * answers only for the rest of such a day, so it is held to its kept meals plus the targets of
   * the meals to fill (rules.ts mealBudget gives those), with the protein of that share. */
  eatenDays?: readonly string[];
  /** The user has the health condition heart_kidney: a day's protein also has an upper limit
   * (D62). */
  heartKidney?: boolean;
  /** Ramadan mode (D78): the days are sahur, iftar and the evening snack, and a food is served at
   * them by rules.ts servedIn. */
  ramadan?: boolean;
}

/** What a day of the menu must reach: the plan's target, or on a day partly eaten outside the
 * menu, the kept meals plus the targets of its meals to fill. Protein follows the same share:
 * at least `protein` grams, and for heart_kidney at most `maxProtein` (D62; null otherwise). */
export function dayGoal(
  date: string,
  req: MenuRequest,
): { kcal: number; protein: number; maxProtein: number | null } {
  const eaten = req.eatenDays?.includes(date) ?? false;
  const kcal = eaten
    ? kcalOf(req.kept.filter((m) => m.date === date).flatMap((m) => m.items)) +
      req.fill.filter((t) => t.date === date).reduce((s, t) => s + t.kcal, 0)
    : req.targetKcal;
  const share = (percent: number) =>
    roundTo(req.proteinG * percent / 100 * (eaten ? kcal / req.targetKcal : 1), 0.1);
  return {
    kcal,
    protein: share(MENU_RULES.minProteinPercent),
    maxProtein: req.heartKidney ? share(MENU_RULES.maxProteinPercentHeartKidney) : null,
  };
}

// Words ----------------------------------------------------------------------------------------

/** Lower case without accents, Turkish dotless i as i: "Izgara Köfte" and "ızgara kofte" agree. */
function fold(text: string): string {
  return text.toLocaleLowerCase("tr").replaceAll("ı", "i").replaceAll("ß", "ss").normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** The words of a name, without the Turkish "without" words ("etsiz", "sütsüz"), which say the
 * dish has none of it. */
function wordsOf(name: string): string[] {
  return fold(name).split(/[^a-z0-9]+/).filter((w) => w && !/(siz|suz)$/.test(w));
}

/**
 * For items outside the food list, which carry no `contains`: a word that starts with one of these
 * stems (or equals one marked with `$`) breaks the exclusion. Turkish, English and German, folded.
 * Deliberately broad: a false alarm only makes the model choose again.
 */
const WORDS: Record<Exclusion | "pork", RegExp> = {
  meat_poultry:
    /^(et$|etli|eti$|kiyma|kofte|kebap|kebab|doner|sucuk|salam|sosis|pastirma|kavurma|tavuk|pilic|hindi|kuzu|dana|sigir|ciger|biftek|bonfile|antrikot|pirzola|kusbasi|ordek|meat|chicken|beef|lamb|turkey|veal|sausage|steak|duck|fleisch|hahn|huhn|rind|lamm|pute|wurst|ente)/,
  seafood:
    /^(balik|balig|alabalik|hamsi|levrek|cipura|palamut|istavrit|sardalya|uskumru|lufer|somon|ton$|karides|midye|kalamar|ahtapot|yengec|istakoz|mezgit|kefal|fish|salmon|tuna|shrimp|prawn|mussel|squid|octopus|crab|lobster|anchov|sardine|seafood|fisch|lachs|thunfisch|garnele|muschel|tintenfisch|krabbe|hummer|sardelle|meeresfr)/,
  gluten:
    /^(ekmek|ekmeg|bulgur|makarna|eriste|sehriye|un$|unlu$|simit|pogaca|borek|boreg|pide|lavas|yufka|gozleme|lahmacun|manti|kadayif|baklava|kek$|kurabiye|biskuvi|galeta|kraker|tost|sandvic|durum|bazlama|acma|pisi|irmik|kuskus|firik|arpa|cavdar|yulaf|bread|pasta|noodle|flour|wheat|barley|rye|oat|couscous|cracker|cake|cookie|pastry|pizza|brot|nudel|mehl|weizen|gerste|roggen|hafer|kuchen|keks|geback|semmel)/,
  lactose:
    /^(sut|yogurt|yoghurt|peynir|ayran|kefir|kaymak|krema|lor$|cokelek|kasar|labne|tulum|dondurma|muhallebi|milk|cheese|cream|milch|kase$|quark|sahne|joghurt|rahm)/,
  nuts:
    /^(ceviz|findik|fistik|fistig|badem|kaju|antep|nut|walnut|almond|hazelnut|pistachio|cashew|peanut|pecan|nuss|nusse|mandel|hasel|walnuss|pistazie|erdnuss)/,
  pork:
    /^(domuz|jambon|bacon|pork|ham$|lard$|prosciutto|pancetta|chorizo|salami$|schwein|schinken|speck)/,
};

function named(name: string, what: Exclusion | "pork"): boolean {
  return wordsOf(name).some((w) => WORDS[what].test(w));
}

// Reading the reply ----------------------------------------------------------------------------

/** The food's household portion when the grams are one portion, otherwise the grams. */
function portionLabel(food: MenuFood, grams: number, lang: Language): string {
  if (grams !== Number(food.portion_g)) return `${grams} g`;
  const label =
    (lang === "en" ? food.portion_label_en : lang === "de" ? food.portion_label_de : null) ??
      food.portion_label_tr;
  return /\(\d/.test(label) || /\bg$/.test(label) ? label : `${label} (${grams} g)`;
}

/** A listed food at `grams`, every number from the list. */
function listedItem(food: MenuFood, grams: number, lang: Language): MenuItem {
  const n = scaled(food, grams);
  return {
    food_id: food.id,
    name: nameIn(food, lang),
    portion_label: portionLabel(food, grams, lang),
    grams,
    kcal: n.kcal,
    protein_g: n.protein_g,
    carbs_g: n.carbs_g,
    fat_g: n.fat_g,
  };
}

const kcalOf = (items: readonly MenuItem[]) => items.reduce((sum, i) => sum + i.kcal, 0);

/** A calorie number in a text: notes hold none (agent.md, Hard limits). */
const KCAL = /\d\s*(kcal|kalori|calorie|cal\b|kilokalori)/i;

/**
 * The reply as menu meals: only the meals the request asked for (the first of each), items of the
 * list with the list's name, portion and nutrition, other items with the model's estimate rounded
 * as meal_items stores it, and a note that states calories or grades a meal emptied.
 */
export function normalize(
  menu: WeekMenu,
  req: MenuRequest,
  foods: MenuFoods,
  lang: Language,
): MenuMeal[] {
  const wanted = new Set(req.fill.map((t) => `${t.date}/${t.slot}`));
  const meals: MenuMeal[] = [];
  for (const day of menu.days) {
    for (const meal of day.meals) {
      const key = `${day.date}/${meal.slot}`;
      if (!wanted.delete(key)) continue;
      const items = meal.items.map((item): MenuItem => {
        const food = item.food_id === null ? undefined : foods.get(item.food_id);
        if (food) return listedItem(food, roundTo(item.grams, 1), lang);
        return {
          food_id: null,
          name: item.name.trim(),
          portion_label: item.portion_label.trim(),
          grams: roundTo(item.grams, 0.1),
          kcal: Math.round(item.kcal),
          protein_g: roundTo(item.protein_g, 0.1),
          carbs_g: roundTo(item.carbs_g, 0.1),
          fat_g: roundTo(item.fat_g, 0.1),
        };
      });
      const note = meal.note.trim();
      meals.push({
        date: day.date,
        slot: meal.slot,
        // menu_meals.title is 1 to 80 characters; an empty one becomes the dishes.
        title: meal.title.trim() || items.map((i) => i.name).join(", ").slice(0, 80),
        note: !KCAL.test(note) && usableExplanation(note.replace(/\d/g, ""), []) ? note : "",
        items,
        kcal: kcalOf(items),
      });
    }
  }
  return meals;
}

/** The main dish of a meal: its item with the most protein (the first on a tie). The key is the
 * food's slug, or the folded name of an item outside the list. */
export function mainDish(
  meal: Pick<MenuMeal, "items">,
  foods: MenuFoods,
): { key: string; name: string } {
  const main = meal.items.reduce((best, i) => (i.protein_g > best.protein_g ? i : best));
  const food = main.food_id === null ? undefined : foods.get(main.food_id);
  return food ? { key: food.slug, name: food.name_tr } : { key: fold(main.name), name: main.name };
}

const isMain = (slot: MealSlot) => PARAMS.mainMeals.includes(slot);
/** The meals whose main dish counts toward the repetition limit: a person may eat the same
 * breakfast every day (D138). */
export const countsAsRepeat = (slot: MealSlot) => isMain(slot) && slot !== "breakfast";

// The checks -----------------------------------------------------------------------------------

/** What is wrong with one item of a meal, in English for the model's second try. */
function itemProblems(
  meal: MenuMeal,
  item: MenuItem,
  req: MenuRequest,
  foods: MenuFoods,
): string[] {
  const where = `${meal.date} ${meal.slot}: ${item.name}`;
  const food = item.food_id === null ? undefined : foods.get(item.food_id);
  const problems: string[] = [];
  if (!inRange(item.grams, item.kcal)) problems.push(`${where} has an impossible amount`);
  // The list names only the normal day's slots; on a fasting day servedIn maps them (D78).
  if (food && !servedIn(food, meal.slot, req.ramadan ?? false)) {
    problems.push(`${where} is not served at ${meal.slot} (food list, slots)`);
  }
  for (const exclusion of req.exclusions) {
    if (food ? food.contains.includes(exclusion) : named(item.name, exclusion)) {
      problems.push(`${where} contains ${exclusion}, which the user excludes`);
    }
  }
  // The list has no pork (data/foods/README.md); its names are checked too, so a later entry
  // cannot slip in. An item outside the list is judged by its name.
  const names = food ? [food.name_tr, food.name_en ?? "", food.name_de ?? ""] : [item.name];
  if (names.some((n) => named(n, "pork"))) problems.push(`${where} contains pork`);
  const avoided = req.avoid.some((entry) =>
    entry === food?.slug || fold(entry) === fold(item.name) ||
    (food && fold(entry) === fold(food.name_tr))
  );
  if (avoided) problems.push(`${where} is on the user's avoid list`);
  return problems;
}

/**
 * Everything that keeps the meals of a reply (after normalize) from being stored; empty when the
 * menu is valid. Day totals and protein are those of whole days: the kept meals of a day plus its
 * new ones, against the plan's target (dayGoal), within a tolerance of 5% of the target.
 */
export function violations(
  meals: readonly MenuMeal[],
  req: MenuRequest,
  foods: MenuFoods,
): string[] {
  const problems: string[] = [];
  const have = new Set(meals.map((m) => `${m.date}/${m.slot}`));
  for (const t of req.fill) {
    if (!have.has(`${t.date}/${t.slot}`)) problems.push(`the ${t.slot} of ${t.date} is missing`);
  }
  for (const meal of meals) {
    for (const item of meal.items) problems.push(...itemProblems(meal, item, req, foods));
  }

  const tolerance = req.targetKcal * MENU_RULES.dayTolerancePercent / 100;
  for (const date of new Set(req.fill.map((t) => t.date))) {
    const goal = dayGoal(date, req);
    const day = [...req.kept, ...meals].filter((m) => m.date === date);
    const kcal = kcalOf(day.flatMap((m) => m.items));
    if (Math.abs(kcal - goal.kcal) > tolerance) {
      problems.push(
        `${date}: ${kcal > goal.kcal ? "too many" : "too few"} kcal: the menu's meals of the ` +
          `day total ${kcal} kcal; they must be between ${Math.ceil(goal.kcal - tolerance)} and ` +
          `${Math.floor(goal.kcal + tolerance)} kcal`,
      );
    }
    const protein = roundTo(day.flatMap((m) => m.items).reduce((s, i) => s + i.protein_g, 0), 0.1);
    if (protein < goal.protein) {
      problems.push(
        `${date}: too little protein: the day has ${protein} g; it needs at least ${goal.protein} g`,
      );
    } else if (goal.maxProtein !== null && protein > goal.maxProtein) {
      problems.push(
        `${date}: too much protein: the day has ${protein} g; at most ${goal.maxProtein} g for ` +
          `this user's plan (heart or kidney condition)`,
      );
    }
  }

  const counts = new Map<string, { name: string; n: number }>();
  for (const meal of [...req.kept, ...meals]) {
    if (!countsAsRepeat(meal.slot)) continue;
    const { key, name } = mainDish(meal, foods);
    counts.set(key, { name, n: (counts.get(key)?.n ?? 0) + 1 });
  }
  for (const { name, n } of counts.values()) {
    if (n > MENU_RULES.maxMainRepeats) {
      problems.push(
        `${name} is the main dish of ${n} meals; at most ${MENU_RULES.maxMainRepeats} a week`,
      );
    }
  }

  if (req.kind === "change") {
    const mains = meals.filter((m) => isMain(m.slot)).map((m) => mainDish(m, foods).key);
    const fresh = mains.filter((key) => !req.previousMains.includes(key)).length;
    if (mains.length > 0 && fresh * 100 < MENU_RULES.minChangedPercent * mains.length) {
      problems.push(
        `only ${fresh} of ${mains.length} main dishes differ from the replaced menu; at least ` +
          `${MENU_RULES.minChangedPercent}% must`,
      );
    }
  }
  return problems;
}

// Scaling --------------------------------------------------------------------------------------

/** An item with its grams times `factor`: a listed food recomputed from the list, an item outside
 * it with the model's numbers in proportion. */
function scaleItem(item: MenuItem, factor: number, foods: MenuFoods, lang: Language): MenuItem {
  const grams = Math.max(1, Math.round(item.grams * factor));
  const food = item.food_id === null ? undefined : foods.get(item.food_id);
  if (food) return listedItem(food, grams, lang);
  const k = grams / item.grams;
  return {
    ...item,
    portion_label: `${grams} g`,
    grams,
    kcal: Math.round(item.kcal * k),
    protein_g: roundTo(item.protein_g * k, 0.1),
    carbs_g: roundTo(item.carbs_g * k, 0.1),
    fat_g: roundTo(item.fat_g * k, 0.1),
  };
}

/**
 * The last repair of agent.md: on each day whose total misses its goal by more than the
 * tolerance, the portions of its new meals are scaled by one factor that brings the day to the
 * goal, when that factor is between 0.8 and 1.2. Other days, and days too far off, are returned
 * as they are; the caller checks the result again.
 */
export function scaleDays(
  meals: readonly MenuMeal[],
  req: MenuRequest,
  foods: MenuFoods,
  lang: Language = "tr",
): MenuMeal[] {
  const tolerance = req.targetKcal * MENU_RULES.dayTolerancePercent / 100;
  const factors = new Map<string, number>();
  for (const date of new Set(meals.map((m) => m.date))) {
    const goal = dayGoal(date, req).kcal;
    const kept = kcalOf(req.kept.filter((m) => m.date === date).flatMap((m) => m.items));
    const fresh = kcalOf(meals.filter((m) => m.date === date).flatMap((m) => m.items));
    if (fresh === 0 || Math.abs(kept + fresh - goal) <= tolerance) continue;
    const factor = (goal - kept) / fresh;
    if (factor >= MENU_RULES.scale.min && factor <= MENU_RULES.scale.max) factors.set(date, factor);
  }
  if (factors.size === 0) return [...meals];
  return meals.map((meal) => {
    const factor = factors.get(meal.date);
    if (factor === undefined) return meal;
    const items = meal.items.map((i) => scaleItem(i, factor, foods, lang));
    return { ...meal, items, kcal: kcalOf(items) };
  });
}
