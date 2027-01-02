// The statistics sheet of the weekly review (contracts/agent.md, WeekReview): for each pattern key
// how often it happened (`count`) over how many days (`period_days`), computed in code from the
// user's rows so that the model never counts. A line is the evidence a note stores
// (dietitian_notes.evidence). The period is the last 28 days up to `to`, from the first plan's
// start at the earliest. A pattern that did not happen has no line. A day with a sahur or an iftar
// is a fasting day (Ramadan mode, D80, as rules.ts dayLogs): never a skipped breakfast and never a
// late-evening snack (its evening snack after iftar is the plan), but it can skip sahur or eat
// over the iftar budget. `statsSheet` is pure; `loadStats` reads one user's rows and calls it.

import { admin } from "./guard.ts";
import {
  addDays,
  dayPlan,
  daysBetween,
  type FoodCategory,
  healthChecks,
  type MealSlot,
  PARAMS,
} from "./rules.ts";

/** How often a pattern happened over how many days: `{"count":4,"period_days":12}`. */
export interface Evidence {
  count: number;
  period_days: number;
}

/** The statistics sheet: one line per pattern key that happened at least once. */
export type StatsSheet = Record<string, Evidence>;

/** A meal_items row; `kcal` and `protein_g` are the full portion. */
export interface StatsItem {
  name: string;
  category: FoodCategory;
  kcal: number;
  protein_g: number;
  eaten_fraction: number;
}

/** A meals row with its items. */
export interface StatsMeal {
  local_date: string;
  eaten_at: string;
  slot: MealSlot;
  budget_kcal: number | null;
  meal_items: StatsItem[];
}

/** A plans row, active or not. */
export interface StatsPlan {
  start_date: string;
  target_kcal: number;
  protein_g: number;
}

/** A water_logs row (story 6). */
export interface WaterLog {
  local_date: string;
  ml: number;
}

/** The days the sheet looks back over, `to` included (agent.md: the last 28 days). */
export const PERIOD_DAYS = 28;
/** A snack eaten from this hour of the evening until LATE_UNTIL_HOUR is a late-evening snack. */
export const LATE_FROM_HOUR = 22;
export const LATE_UNTIL_HOUR = 4;
/** A food group is preferred when it is eaten on at least this share of the logged days, and
 * avoided when it is not eaten on at least this share. */
export const PREFERS_SHARE = 0.75;
/** The food groups of prefers_ and avoids_: the food categories but mixed dishes and drinks. */
export const FOOD_GROUPS: readonly FoodCategory[] = [
  "protein",
  "vegetable",
  "fruit",
  "bread",
  "grain",
  "dairy",
  "fat",
  "sweet",
  "sugary_drink",
];
/** Words in an item's name that mark a dish usually bought out (Turkish, English, German).
 * ponytail: names only; a meal-level "eaten out" answer if the review needs better. */
export const EATING_OUT_WORDS: readonly string[] = [
  "kebap",
  "kebab",
  "döner",
  "doner",
  "dürüm",
  "lahmacun",
  "pide",
  "burger",
  "pizza",
];

const SNACKS: readonly MealSlot[] = ["snack", "evening_snack"];
const SWEETS: readonly FoodCategory[] = ["sweet", "sugary_drink"];

const eatenKcal = (m: StatsMeal) =>
  Math.round(m.meal_items.reduce((sum, i) => sum + i.kcal * i.eaten_fraction, 0));
const eats = (m: StatsMeal, test: (i: StatsItem) => boolean) =>
  m.meal_items.some((i) => i.eaten_fraction > 0 && test(i));

/**
 * The sheet for the period ending on `to`. `plans` are the user's plans in order of start (the
 * plan in force on a day is the last one started by then); `timezone` is profiles.timezone, for
 * the hour a meal was eaten.
 */
export function statsSheet(
  { to, timezone, plans, meals, water = [] }: {
    to: string;
    timezone: string;
    plans: readonly StatsPlan[];
    meals: readonly StatsMeal[];
    water?: readonly WaterLog[];
  },
): StatsSheet {
  const first = plans[0];
  if (!first) return {};
  const earliest = addDays(to, -(PERIOD_DAYS - 1));
  const from = first.start_date > earliest ? first.start_date : earliest;
  const period_days = daysBetween(from, to) + 1;
  const planOn = (date: string) => plans.findLast((p) => p.start_date <= date) ?? first;
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "numeric",
    hourCycle: "h23",
  });

  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const mealsOn = new Map(days.map((d) => [d, meals.filter((m) => m.local_date === d)]));
  const ofDay = (d: string) => mealsOn.get(d) ?? [];
  const logged = days.filter((d) => ofDay(d).length > 0);
  const fasting = (d: string) => ofDay(d).some((m) => m.slot === "sahur" || m.slot === "iftar");
  const has = (d: string, slot: MealSlot) => ofDay(d).some((m) => m.slot === slot);
  const inPeriod = meals.filter((m) => mealsOn.has(m.local_date));

  const overBudget = (slot: MealSlot) =>
    inPeriod.filter((m) =>
      m.slot === slot &&
      eatenKcal(m) > (m.budget_kcal ??
          dayPlan(planOn(m.local_date).target_kcal, slot === "iftar" || slot === "sahur")[slot] ??
          0)
    ).length;

  const weekday = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay(); // 0 Sunday, 6 Saturday
  const weekdays = days.filter((d) => weekday(d) % 6 !== 0);
  const weekdayMeals = weekdays.reduce((sum, d) => sum + ofDay(d).length, 0) / weekdays.length;

  const late = (m: StatsMeal) => {
    const h = Number(hour.format(new Date(m.eaten_at)));
    return SNACKS.includes(m.slot) && (h >= LATE_FROM_HOUR || h < LATE_UNTIL_HOUR);
  };

  // healthScore's protein check: no point under 60% of the target scaled by the share of the
  // day's planned meals logged (f111, D163).
  const lowProtein = (d: string) => {
    const plan = planOn(d);
    const protein = ofDay(d).flatMap((m) => m.meal_items)
      .reduce((sum, i) => sum + i.protein_g * i.eaten_fraction, 0);
    const day = { kcal: 0, proteinG: protein, fiberG: 0, sugarG: 0, sodiumMg: 0, vegFruitItems: 0 };
    const slots = ofDay(d).map((m) => m.slot);
    return healthChecks(day, { targetKcal: plan.target_kcal, proteinG: plan.protein_g }, slots)
      .protein === 0;
  };

  const waterOn = new Map<string, number>();
  for (const w of water) waterOn.set(w.local_date, (waterOn.get(w.local_date) ?? 0) + w.ml);

  const eatenOut = (i: StatsItem) => {
    const name = i.name.toLowerCase();
    return EATING_OUT_WORDS.some((word) => name.includes(word));
  };

  const counts: Record<string, number> = {
    dinner_over_budget: overBudget("dinner"),
    lunch_over_budget: overBudget("lunch"),
    breakfast_skipped: logged.filter((d) => !fasting(d) && !has(d, "breakfast")).length,
    sahur_skipped: logged.filter((d) => fasting(d) && !has(d, "sahur")).length,
    iftar_over_budget: overBudget("iftar"),
    weekend_logging_drop: days.filter((d) => weekday(d) % 6 === 0 && ofDay(d).length < weekdayMeals)
      .length,
    late_evening_snacks: logged.filter((d) => !fasting(d) && ofDay(d).some(late)).length,
    low_protein_days: logged.filter(lowProtein).length,
    low_water_days: days.filter((d) => (waterOn.get(d) ?? PARAMS.waterGoalMl) < PARAMS.waterGoalMl)
      .length,
    eats_out_often: inPeriod.filter((m) => eats(m, eatenOut)).length,
    sweets_frequent:
      logged.filter((d) => ofDay(d).some((m) => eats(m, (i) => SWEETS.includes(i.category))))
        .length,
  };
  for (const group of FOOD_GROUPS) {
    const withGroup = logged.filter((d) =>
      ofDay(d).some((m) => eats(m, (i) => i.category === group))
    )
      .length;
    const without = logged.length - withGroup;
    if (withGroup >= PREFERS_SHARE * logged.length) counts[`prefers_${group}`] = withGroup;
    if (without >= PREFERS_SHARE * logged.length) counts[`avoids_${group}`] = without;
  }

  return Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count > 0)
      .map(([key, count]) => [key, { count, period_days }]),
  );
}

/** The sheet of `userId` for the period ending on `to` (the user's local date), read with the
 * service role. */
export async function loadStats(userId: string, to: string): Promise<StatsSheet> {
  const db = admin();
  const [profile, plans, meals] = await Promise.all([
    db.from("profiles").select("timezone").eq("id", userId).single<{ timezone: string }>(),
    db.from("plans").select("start_date, target_kcal, protein_g").eq("user_id", userId)
      .lte("start_date", to).order("start_date").order("created_at")
      .overrideTypes<StatsPlan[], { merge: false }>(),
    db.from("meals").select(
      "local_date, eaten_at, slot, budget_kcal, " +
        "meal_items(name, category, kcal, protein_g, eaten_fraction)",
    ).eq("user_id", userId).gte("local_date", addDays(to, -(PERIOD_DAYS - 1)))
      .lte("local_date", to).overrideTypes<StatsMeal[], { merge: false }>(),
  ]);
  for (const q of [profile, plans, meals]) if (q.error) throw q.error;
  // water_logs arrive with story 6; their rows of the period go into `water` then.
  return statsSheet({
    to,
    timezone: profile.data!.timezone,
    plans: plans.data!,
    meals: meals.data!,
  });
}
