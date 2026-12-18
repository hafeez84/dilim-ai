// The user context every model route receives (contracts/agent.md, The user context): what the
// dietitian knows about the user at one moment, in one compact JSON block for the user message.
// It holds no name, e-mail address, user id or device identifier (Constitution III). Every number
// in it comes from the rules module or from stored rows. Fields whose data arrives with a later
// story are added by that story: water_ml (story 6), weather (story 9); Ramadan slots arrive with
// story 10, so the day here is the normal four-meal day.

import { admin } from "./guard.ts";
import {
  addDays,
  adherence,
  aheadKg,
  type DayLog,
  dayPlan,
  daysBetween,
  mealBudget,
  type MealSlot,
  type Pace,
  paceForDeficit,
  PARAMS,
  type PlannedMeal,
  roundTo,
  season,
  underEating,
} from "./rules.ts";
import type { DaySlot } from "./schemas.ts";
import type { Language } from "./templates.ts";

/** profiles.meal_times. */
export interface MealTimes {
  breakfast: string;
  lunch: string;
  snack: string;
  dinner: string;
}

/** The slots of the day in their order; the evening snack has no time of its own. */
const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
const WINDOW = PARAMS.slotOpenMinutes;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Minutes after midnight of "HH:MM". */
export const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function timeOf(slot: DaySlot, times: MealTimes): number | null {
  return slot === "evening_snack" ? null : minutesOf(times[slot]);
}

/** The slots that share what is left of the day (rules.md, mealBudget): no meal logged and not
 * more than 120 minutes past their time. The evening snack stays open until it is logged. */
export function openSlots(
  now: number,
  times: MealTimes,
  logged: ReadonlySet<MealSlot>,
): DaySlot[] {
  return DAY.filter((slot) => {
    const time = timeOf(slot, times);
    return !logged.has(slot) && (time === null || now <= time + WINDOW);
  });
}

/** FR-030: the open planned meal nearest in time when one is within 120 minutes of now;
 * otherwise a snack: the afternoon snack before dinner time while it has no meal, else the
 * evening snack. `now` is minutes after midnight. */
export function chooseSlot(now: number, times: MealTimes, logged: ReadonlySet<MealSlot>): DaySlot {
  let nearest: { slot: DaySlot; distance: number } | null = null;
  for (const slot of openSlots(now, times, logged)) {
    const time = timeOf(slot, times);
    if (time === null) continue;
    const distance = Math.abs(now - time);
    if (distance <= WINDOW && (nearest === null || distance < nearest.distance)) {
      nearest = { slot, distance };
    }
  }
  if (nearest) return nearest.slot;
  return !logged.has("snack") && now < minutesOf(times.dinner) ? "snack" : "evening_snack";
}

export interface UserContext {
  now: { local_time: string; weekday: string; language: Language; season: string };
  profile: {
    sex: string;
    age: number;
    height_cm: number;
    weight_kg: number;
    goal: string;
    target_weight_kg: number | null;
    workouts: string;
    obstacles: string[];
    exclusions: string[];
    conditions: string[];
    restricted: boolean;
    ramadan: boolean;
    tone: string;
  };
  plan: {
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    pace: Pace;
    target_date: string | null;
    day: number;
    ahead_kg: number;
  };
  today: {
    eaten_kcal: number;
    left_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    meals: { slot: MealSlot; title: string; kcal: number; as_advised: boolean | null }[];
    next_meal: { slot: DaySlot; time: string | null; budget_kcal: number };
  };
  last_7_days: {
    avg_kcal: number | null;
    logged_days: number;
    on_plan: number;
    planned: number;
    over_budget_by_slot: Partial<Record<MealSlot, number>>;
    /** FR-175: two fully logged days before today under 70% of the target (rules.ts). */
    under_eating: boolean;
  };
  weigh_ins: { date: string; kg: number }[];
  /** The active dietitian_notes (FR-046): patterns and actions with the key they are about, and
   * the user's preferences (their key may be null). */
  notes: { kind: "pattern" | "preference" | "action"; key: string | null; text: string }[];
  my_foods: { name: string; portion: string; kcal: number; recognised_as: string | null }[];
  recent_explanations: Partial<Record<MealSlot, string[]>>;
}

/** The profile columns the context reads. */
export interface ProfileRow {
  sex: string;
  birth_date: string;
  height_cm: number;
  workouts: string;
  goal: string;
  target_weight_kg: number | null;
  health_conditions: string[];
  obstacles: string[];
  exclusions: string[];
  meal_times: MealTimes;
  language: Language;
  ramadan_mode: boolean;
  tone: string;
}

/** The plan columns the context reads. */
export interface PlanRow {
  active: boolean;
  start_date: string;
  start_weight_kg: number;
  deficit_kcal: number;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  target_date: string | null;
}

/** A meal as the context and the chat tools read it (MEAL_COLUMNS). */
export interface MealRow {
  local_date: string;
  slot: MealSlot;
  title: string;
  budget_kcal: number | null;
  advised_kcal: number | null;
  ate_as_advised: boolean | null;
  meal_items: { kcal: number; eaten_fraction: number }[];
}

export const MEAL_COLUMNS = "local_date, slot, title, budget_kcal, advised_kcal, " +
  "ate_as_advised, meal_items(kcal, eaten_fraction)";

/** What was eaten of a meal: each item's kcal × eaten_fraction. */
export function mealKcal(m: Pick<MealRow, "meal_items">): number {
  return Math.round(m.meal_items.reduce((sum, i) => sum + i.kcal * i.eaten_fraction, 0));
}

/**
 * The days from `from` to `to` (inclusive), counted from the plan's start: the average of the
 * logged days (day_totals kcal by date), adherence of the planned meals (rules.ts adherence; a
 * meal without advice is held against its stored budget or the plan's share) and the meals over
 * their budget by slot. `open` names the slots of one date (today) that are still to come (not
 * logged and inside their window, openSlots): they are not planned meals yet, so not missed.
 */
export function summarize(
  meals: readonly MealRow[],
  kcalByDate: ReadonlyMap<string, number>,
  from: string,
  to: string,
  plan: { start_date: string; target_kcal: number },
  open: { date: string; slots: readonly MealSlot[] } | null = null,
) {
  const planned: PlannedMeal[] = [];
  const overBySlot: Partial<Record<MealSlot, number>> = {};
  const shares = dayPlan(plan.target_kcal, false);
  let loggedDays = 0;
  let kcalOfLoggedDays = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < plan.start_date) continue;
    const ofDay = meals.filter((m) => m.local_date === d);
    if (ofDay.length > 0) {
      loggedDays += 1;
      kcalOfLoggedDays += kcalByDate.get(d) ?? 0;
    }
    for (const s of PARAMS.plannedMeals.normal) {
      const ofSlot = ofDay.filter((m) => m.slot === s);
      if (d === open?.date && open.slots.includes(s) && ofSlot.length === 0) continue;
      const budget = (m: MealRow) => m.budget_kcal ?? shares[s] ?? 0;
      planned.push({
        eatenKcal: ofSlot.length ? ofSlot.reduce((sum, m) => sum + mealKcal(m), 0) : null,
        advisedKcal: ofSlot.length && ofSlot.every((m) => m.advised_kcal !== null)
          ? ofSlot.reduce((sum, m) => sum + m.advised_kcal!, 0)
          : null,
        budgetKcal: ofSlot.length ? ofSlot.reduce((sum, m) => sum + budget(m), 0) : shares[s]!,
      });
    }
    for (const m of ofDay) {
      if (mealKcal(m) > (m.budget_kcal ?? shares[m.slot] ?? Infinity)) {
        overBySlot[m.slot] = (overBySlot[m.slot] ?? 0) + 1;
      }
    }
  }
  const week = adherence(planned);
  return {
    avg_kcal: loggedDays ? roundTo(kcalOfLoggedDays / loggedDays, 10) : null,
    logged_days: loggedDays,
    on_plan: week.onPlan,
    planned: week.planned,
    over_budget_by_slot: overBySlot,
  };
}

/** One DayLog per date with a meal: its kcal and how many planned meals it has (rules.ts
 * underEating). */
export function dayLogs(
  meals: readonly { local_date: string; slot: MealSlot }[],
  kcalByDate: ReadonlyMap<string, number>,
): DayLog[] {
  const slots = new Map<string, Set<MealSlot>>();
  for (const m of meals) {
    if (!PARAMS.plannedMeals.normal.includes(m.slot)) continue;
    slots.set(m.local_date, (slots.get(m.local_date) ?? new Set()).add(m.slot));
  }
  return [...new Set(meals.map((m) => m.local_date))].map((date) => ({
    date,
    plannedMeals: slots.get(date)?.size ?? 0,
    kcal: kcalByDate.get(date) ?? 0,
  }));
}

/** day_totals as the context reads it. */
export interface TotalsRow {
  local_date: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

/** A user's own food with the number of meal items that use it. */
export interface OwnFoodRow {
  name_tr: string;
  portion_label_tr: string;
  kcal: number;
  recognised_as: string | null;
  meal_items: { count: number }[];
}

/** Age in whole years on `date`. */
export function ageOn(birthDate: string, date: string): number {
  const years = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return date.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

function throwIf(error: unknown) {
  if (error) throw error;
}

/** The rows buildUserContext reads for a moment; contextFrom makes the context of them. */
export interface ContextRows {
  profile: ProfileRow;
  /** Every plan of the user, by start date (D51). */
  plans: PlanRow[];
  /** The latest weigh-ins up to the date (at most four), newest first. */
  weighIns: { local_date: string; weight_kg: number }[];
  /** The meals from a week before the date to the date, in the order they were eaten. */
  meals: MealRow[];
  /** day_totals of the same days. */
  totals: TotalsRow[];
  /** day_target of the date: the plan's target with the day's adjustment. */
  dayTarget: number;
  ownFoods: OwnFoodRow[];
  /** The advice texts of earlier meals, newest first. */
  explained: { slot: MealSlot; advice_text: string }[];
  notes: UserContext["notes"];
}

/**
 * The context of agent.md for `userId` at `localTime` (the phone's ISO time with offset, read as
 * the wall-clock time it shows). `slot` is the meal the request names; null lets FR-030 choose.
 * `today.next_meal` carries that slot and its budget from mealBudget.
 */
export async function buildUserContext(
  userId: string,
  localTime: string,
  slot: DaySlot | null = null,
): Promise<UserContext> {
  const date = localTime.slice(0, 10);
  const weekAgo = addDays(date, -7);
  const db = admin();

  const [profileQ, plansQ, weighInsQ, mealsQ, totalsQ, targetQ, foodsQ, explainedQ, notesQ] =
    await Promise.all([
      db.from("profiles").select(
        "sex, birth_date, height_cm, workouts, goal, target_weight_kg, health_conditions, " +
          "obstacles, exclusions, meal_times, language, ramadan_mode, tone",
      ).eq("id", userId).single<ProfileRow>(),
      // Every plan of the user: the active one, and the first one's start (D51).
      db.from("plans").select(
        "active, start_date, start_weight_kg, deficit_kcal, target_kcal, protein_g, carbs_g, " +
          "fat_g, target_date",
      ).eq("user_id", userId).order("start_date").overrideTypes<PlanRow[], { merge: false }>(),
      db.from("weigh_ins").select("local_date, weight_kg").eq("user_id", userId)
        .lte("local_date", date).order("local_date", { ascending: false }).limit(4)
        .overrideTypes<{ local_date: string; weight_kg: number }[], { merge: false }>(),
      db.from("meals").select(MEAL_COLUMNS).eq("user_id", userId).gte("local_date", weekAgo)
        .lte("local_date", date).order("eaten_at").overrideTypes<MealRow[], { merge: false }>(),
      db.from("day_totals").select("local_date, kcal, protein_g, carbs_g, fat_g")
        .eq("user_id", userId).gte("local_date", weekAgo).lte("local_date", date)
        .overrideTypes<TotalsRow[], { merge: false }>(),
      db.rpc("day_target", { p_date: date, p_user_id: userId }).single<{ target_kcal: number }>(),
      db.from("foods").select("name_tr, portion_label_tr, kcal, recognised_as, meal_items(count)")
        .eq("owner_id", userId).overrideTypes<OwnFoodRow[], { merge: false }>(),
      db.from("meals").select("slot, advice_text").eq("user_id", userId)
        .not("advice_text", "is", null).order("eaten_at", { ascending: false }).limit(60)
        .overrideTypes<{ slot: MealSlot; advice_text: string }[], { merge: false }>(),
      db.from("dietitian_notes").select("kind, key, text").eq("user_id", userId)
        .is("deleted_at", null).order("created_at")
        .overrideTypes<UserContext["notes"], { merge: false }>(),
    ]);
  for (
    const q of [profileQ, plansQ, weighInsQ, mealsQ, totalsQ, targetQ, foodsQ, explainedQ, notesQ]
  ) {
    throwIf(q.error);
  }
  return contextFrom(
    {
      profile: profileQ.data!,
      plans: plansQ.data!,
      weighIns: weighInsQ.data!,
      meals: mealsQ.data!,
      totals: totalsQ.data!,
      dayTarget: targetQ.data!.target_kcal,
      ownFoods: foodsQ.data!,
      explained: explainedQ.data!,
      notes: notesQ.data!,
    },
    localTime,
    slot,
  );
}

/** The context of buildUserContext, made of its rows; pure, so it can be built without the
 * database (the evaluation sets do). */
export function contextFrom(
  rows: ContextRows,
  localTime: string,
  slot: DaySlot | null = null,
): UserContext {
  const date = localTime.slice(0, 10);
  const now = minutesOf(localTime.slice(11, 16));
  const weekAgo = addDays(date, -7);
  const profile = rows.profile;
  const plan = rows.plans.find((p) => p.active);
  if (!plan) throw new Error("no active plan");
  // A plan changed at a weigh-in starts that day; the day number and the last seven days count
  // from the user's first plan (D51), the plan line from the active one.
  const firstStart = rows.plans[0]!.start_date;
  const meals = rows.meals;
  const totals = new Map(rows.totals.map((t) => [t.local_date, t]));
  const dayTarget = rows.dayTarget;

  // Today
  const todays = meals.filter((m) => m.local_date === date);
  const logged = new Set(todays.map((m) => m.slot));
  const times = profile.meal_times;
  const chosen = slot ?? chooseSlot(now, times, logged);
  const today = totals.get(date);
  const eaten = today?.kcal ?? 0;

  // The last seven days before today, from the first plan's start
  const kcalByDate = new Map([...totals].map(([d, t]) => [d, t.kcal]));
  const before = meals.filter((m) => m.local_date < date);
  const week = summarize(before, kcalByDate, weekAgo, addDays(date, -1), {
    start_date: firstStart,
    target_kcal: plan.target_kcal,
  });

  // Weight and progress
  const latest = rows.weighIns[0];
  const weightKg = latest ? Number(latest.weight_kg) : Number(plan.start_weight_kg);
  const line = {
    startDate: plan.start_date,
    startWeightKg10: Math.round(Number(plan.start_weight_kg) * 10),
    deficitKcal: plan.deficit_kcal,
  };

  // The user's own foods, most used first (story 2, T056)
  const myFoods = rows.ownFoods
    .map((food) => ({ food, uses: food.meal_items[0]?.count ?? 0 }))
    .sort((a, b) => b.uses - a.uses).slice(0, 30)
    .map(({ food }) => ({
      name: food.name_tr,
      portion: food.portion_label_tr,
      kcal: food.kcal,
      recognised_as: food.recognised_as,
    }));

  // The last three advice texts of each meal, so that none is repeated
  const explanations: Partial<Record<MealSlot, string[]>> = {};
  for (const m of rows.explained) {
    const list = explanations[m.slot] ??= [];
    if (list.length < 3) list.push(m.advice_text);
  }

  return {
    now: {
      local_time: localTime.slice(0, 16),
      weekday: WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!,
      language: profile.language,
      season: season(date),
    },
    profile: {
      sex: profile.sex,
      age: ageOn(profile.birth_date, date),
      height_cm: profile.height_cm,
      weight_kg: weightKg,
      goal: profile.goal,
      target_weight_kg: profile.target_weight_kg === null ? null : Number(profile.target_weight_kg),
      workouts: profile.workouts,
      obstacles: profile.obstacles,
      exclusions: profile.exclusions,
      conditions: profile.health_conditions,
      restricted: profile.health_conditions.length > 0,
      ramadan: profile.ramadan_mode,
      tone: profile.tone,
    },
    plan: {
      target_kcal: plan.target_kcal,
      protein_g: plan.protein_g,
      carbs_g: plan.carbs_g,
      fat_g: plan.fat_g,
      pace: paceForDeficit(plan.deficit_kcal),
      target_date: plan.target_date,
      day: daysBetween(firstStart, date) + 1,
      ahead_kg: aheadKg(line, Math.round(weightKg * 10), date),
    },
    today: {
      eaten_kcal: eaten,
      left_kcal: dayTarget - eaten,
      protein_g: Math.round(today?.protein_g ?? 0),
      carbs_g: Math.round(today?.carbs_g ?? 0),
      fat_g: Math.round(today?.fat_g ?? 0),
      meals: todays.map((m) => ({
        slot: m.slot,
        title: m.title,
        kcal: mealKcal(m),
        as_advised: m.ate_as_advised,
      })),
      next_meal: {
        slot: chosen,
        time: chosen === "evening_snack" ? null : times[chosen],
        budget_kcal: mealBudget(dayTarget, eaten, openSlots(now, times, logged), chosen),
      },
    },
    last_7_days: {
      ...week,
      under_eating: underEating(dayLogs(before, kcalByDate), plan.target_kcal),
    },
    weigh_ins: rows.weighIns.map((w) => ({ date: w.local_date, kg: Number(w.weight_kg) }))
      .reverse(),
    notes: rows.notes,
    my_foods: myFoods,
    recent_explanations: explanations,
  };
}
