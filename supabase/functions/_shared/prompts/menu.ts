// System block 2 of the menu route (contracts/agent.md, Prompt layout and caching; WeekMenu): the
// task and the food list. Cached like block 1, so it holds nothing that changes per user or per
// week: the meals to fill with their calories, the kept meals, the dishes to move away from, the
// exclusions, the avoid list, the notes that bear on menus, the month and, on the second try, the
// violations go in the user message (`menuMessage`). The limits are read from menuCheck.ts, where
// the same limits are enforced on the reply, so the prompt and the check cannot drift apart.
//
// The food list lines carry more than the plate route's `id|name|portion|kcal`: protein (the day
// must reach 90% of its target), the slots a food may be served in, the exclusions it breaks and
// its months, because the menu is checked against all of them; and its sodium (D138), which the
// checks do not hold a menu to but the prompt asks to keep low for some users.

import type Anthropic from "@anthropic-ai/sdk";
import type { UserContext } from "../context.ts";
import { CALCIUM_SLUGS, MENU_RULES, type MenuFood } from "../menuCheck.ts";
import { type MealSlot, PARAMS } from "../rules.ts";

/** What the user message tells the model about this request (`<menu_request>`). */
export interface MenuPrompt {
  kind: "week" | "change" | "rebuild" | "dislike";
  /** The month of the first day to fill, 1 to 12: foods in season are preferred. */
  month: number;
  /** The day's protein target in grams. */
  protein_g: number;
  /** Only for a user with heart_kidney (D62): the most protein a day may give, in grams. */
  protein_max_g?: number;
  /** Only in Ramadan mode (D78): the days are sahur, iftar and the evening snack. */
  ramadan?: true;
  meals_to_fill: { date: string; slot: MealSlot; kcal: number }[];
  kept: { date: string; slot: MealSlot; title: string; kcal: number; main_dish: string }[];
  previous_main_dishes: string[];
  exclusions: string[];
  avoid: string[];
  notes: { text: string; effect: unknown }[];
}

const SLOT_LETTERS: Partial<Record<MealSlot, string>> = {
  breakfast: "B",
  lunch: "L",
  snack: "S",
  dinner: "D",
  evening_snack: "E",
};

/** One `id|name|portion|kcal|protein_g|slots|contains|months|sodium_mg` line per food the menu may use,
 * sorted by id, so the block is byte-identical on every call and stays cached. */
export function menuLines(foods: readonly MenuFood[]): string {
  return foods.filter((f) => f.menu_slots.length > 0)
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((f) => {
      const portion = /\(\d/.test(f.portion_label_tr)
        ? f.portion_label_tr
        : `${f.portion_label_tr} (${Number(f.portion_g)} g)`;
      const slots = f.menu_slots.map((s) => SLOT_LETTERS[s] ?? "").join("");
      return [
        f.slug,
        f.name_tr,
        portion,
        f.kcal,
        Number(f.protein_g),
        slots,
        f.contains.join(" ") || "-",
        f.in_season?.join(" ") ?? "-",
        f.sodium_mg,
      ].join("|");
    }).join("\n");
}

const TASK = `# Task: the weekly menu
You plan the user's meals from Turkish dishes. The user message holds <user_context>, then <menu_request>, and on a second try <violations>. Answer with one WeekMenu that holds exactly the meals of meals_to_fill: every one of them, each once, grouped by date, and nothing else.

## menu_request
- kind: "week" is a new week; "change" means the user asked for a new menu for the rest of the week; "rebuild" means the plan changed (calories, meal times or exclusions), so the same kind of dishes is fine with new portions; "dislike" replaces one meal whose main dish the user does not like.
- meals_to_fill: the date, slot and kcal of each meal to write. Aim every meal at its kcal.
- kept: meals of the same week that stay as they are (already eaten, already past, or not part of this request), with their main dish. They count for the day totals and for the repetition rule.
- protein_g: the day's protein target.
- protein_max_g: present only when the user's plan limits protein (a heart or kidney condition): a day must stay between ${MENU_RULES.minProteinPercent}% of protein_g and protein_max_g. Then choose moderate portions of meat, chicken, eggs and cheese, and fill the day with grains, vegetables, legumes and fruit.
- previous_main_dishes: main dishes of the menu being replaced. For a change, at least ${MENU_RULES.minChangedPercent}% of your main dishes must not be in this list. For a new week, prefer other dishes. For a dislike, never use them.
- exclusions: what the user does not eat (meat_poultry, seafood, gluten, lactose, nuts).
- avoid: dishes the user said they do not want. Never use them.
- notes: what you know about the user's tastes, with what the menu should do about them (menu_prefer, menu_avoid). Follow them where the rules allow.
- month: prefer foods in season (the months column of the food list).
- ramadan: present (true) only when the user fasts in Ramadan. Then every day is sahur (before dawn), iftar (at sunset) and the evening snack (after iftar), in that order, and meals_to_fill names only these. Iftar: open with a soup, then a main dish with a salad or yoghurt, as Turkish iftar tables do. Sahur: filling and protein-rich (eggs, cheese, yoghurt, legumes, a home dish), not salty, so the fast is easier. The evening snack: light, fruit or a dairy food.

## The rules the app checks; a menu that breaks one is refused
- Each day: the kept meals of that day plus your meals total user_context.plan.target_kcal within ${MENU_RULES.dayTolerancePercent}%, and give at least ${MENU_RULES.minProteinPercent}% of protein_g (and no more than protein_max_g when it is given). Unless protein_max_g is given, choose lean protein (grilled chicken, turkey, beef, eggs, yoghurt, cheese, legumes) so that the protein is reached at these calories.
- The main dish of a breakfast, lunch or dinner is its item with the most protein. No main dish of a lunch or dinner more than ${MENU_RULES.maxMainRepeats} times in the week, kept meals included; breakfasts may repeat.
- No item whose food breaks an exclusion (the contains column), and nothing outside the list that is an excluded group by name. Nothing from avoid.
- No pork and no pork product (domuz, jambon, bacon, ham, lard, salami), in any item.
- A food of the list only in the slots its slots column allows. With ramadan: at sahur a food marked B or L, at iftar one marked L or D, as the evening snack one marked S or E; at iftar also ${
  PARAMS.ramadanIftarExtras.join(", ")
}, the dates many people open the fast with (a small portion, before the soup).
- Use the foods of the list: food_id is the id of the line, and the app replaces your numbers with the list's values for your grams. Only when no line fits, an ordinary ingredient sold in every Turkish supermarket may stand with food_id null and your own estimate.

## Asked for, not checked
- A vegetable dish (a vegetable stew, roasted or boiled vegetables; a salad alone does not count) at lunch or dinner every day.
- For a user whose profile.conditions has hypertension or heart_kidney: the dishes with the lower sodium_mg.
- For a user who excludes lactose: a source of calcium every day, one of ${
  CALCIUM_SLUGS.join(", ")
}.

## A meal
- slot and the dishes:
- title: the dishes, as a person would say them, at most 80 characters: "Menemen, beyaz peynir, ekmek".
- note: one or two short sentences, at most 200 characters, on cooking it lighter or what goes with it: "Köfteyi yağsız tavada ya da ızgarada pişir." No calories and no grading words.
- items: food_id, name in the user's language, portion_label (the household unit and the weight), grams, and kcal, protein_g, carbs_g, fat_g for those grams. Grams may differ from the list's portion: half a portion, two slices.
- Write in the user's language (user_context.now.language), in the tone of the context.

## food_list
One line per food: id|name|portion|kcal|protein_g|slots|contains|months|sodium_mg. kcal, protein_g and sodium_mg are for the portion. slots: B breakfast, L lunch, S afternoon snack, D dinner, E evening snack. contains: the exclusions the food breaks, "-" for none. months: when it is in season, "-" all year.`;

/** System block 2 for the menu route, with the menu's food list lines. */
export function menuSystem(foods: readonly MenuFood[]): string {
  return `${TASK}\n<food_list>\n${menuLines(foods)}\n</food_list>`;
}

/** The user message of the menu route: the context, the request and, on the second try, what was
 * wrong with the first answer. */
export function menuMessage(
  context: UserContext,
  request: MenuPrompt,
  violations: readonly string[] = [],
): Anthropic.Beta.BetaMessageParam {
  const again = violations.length > 0
    ? `\n<violations>\nYour last answer was refused. Fix every one of these:\n- ${
      violations.join("\n- ")
    }\n</violations>`
    : "";
  return {
    role: "user",
    content: `<user_context>\n${JSON.stringify(context)}\n</user_context>\n` +
      `<menu_request>\n${JSON.stringify(request)}\n</menu_request>${again}`,
  };
}

/** The request back from a user message (the stub reads it). */
export function promptOf(message: Anthropic.Beta.BetaMessageParam): MenuPrompt | null {
  const text = typeof message.content === "string" ? message.content : "";
  const json = text.split("<menu_request>\n")[1]?.split("\n</menu_request>")[0];
  return json ? JSON.parse(json) as MenuPrompt : null;
}
