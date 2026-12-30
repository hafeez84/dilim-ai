// The user context every model route receives (contracts/agent.md, The user context): what the
// dietitian knows about the user at one moment, in one compact JSON block for the user message.
// It holds no name, e-mail address, user id or device identifier (Constitution III). Every number
// in it comes from the rules module or from stored rows. Fields whose data arrives with a later
// story are added by that story: the weather of the user's city came with story 9; Ramadan mode
// with story 10 (D78): a fasting day is sahur, iftar and the evening snack, chosen and timed by
// the city's imsak and iftar of the day (ramadan_times). agent.md lists no imsak or iftar field,
// so the times reach the model only as next_meal.time, and never the stand-ins.

import { listDay, type ListFood, type ListSlot } from "./dietitianList.ts";
import { admin, HttpError } from "./guard.ts";
import {
  addDays,
  adherence,
  aheadKg,
  chooseRamadanSlot,
  chooseSlot,
  dayLogs,
  dayPlan,
  daysBetween,
  mealBudget,
  type MealSlot,
  type MealTimes,
  minutesOf,
  openRamadanSlots,
  openSlots,
  type Pace,
  paceForDeficit,
  PARAMS,
  type PlannedMeal,
  RAMADAN_DAY,
  ramadanMealTimes,
  type RamadanSlot,
  type RamadanTimes,
  roundTo,
  season,
  type Sex,
  underEating,
  type WeatherCondition,
} from "./rules.ts";
import { DaySlot } from "./schemas.ts";
import type { Language } from "./templates.ts";

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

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
    next_meal: { slot: MealSlot; time: string | null; budget_kcal: number };
    /** The day's water_logs, summed. */
    water_ml: number;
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
  /** The weather now in the user's city (weather_cache, whole °C); null without a city, without a
   * row, or with a row older than PARAMS.weatherMaxAgeHours (D74). contextFrom always sets it;
   * optional only for contexts written by hand (evals/run.ts). */
  weather?: { temp_c: number; condition: WeatherCondition } | null;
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
 * A day is a fasting day (three planned meals, rules.md adherence) when it has an iftar or a sahur,
 * or when it has none of the normal day's planned meals and `plan.ramadan` (the mode now) is on.
 */
export function summarize(
  meals: readonly MealRow[],
  kcalByDate: ReadonlyMap<string, number>,
  from: string,
  to: string,
  plan: { start_date: string; target_kcal: number; ramadan?: boolean },
  open: { date: string; slots: readonly MealSlot[] } | null = null,
) {
  const planned: PlannedMeal[] = [];
  const overBySlot: Partial<Record<MealSlot, number>> = {};
  let loggedDays = 0;
  let kcalOfLoggedDays = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < plan.start_date) continue;
    const ofDay = meals.filter((m) => m.local_date === d);
    if (ofDay.length > 0) {
      loggedDays += 1;
      kcalOfLoggedDays += kcalByDate.get(d) ?? 0;
    }
    const fasting = ofDay.some((m) => m.slot === "iftar" || m.slot === "sahur") ||
      (plan.ramadan === true && !ofDay.some((m) => PARAMS.plannedMeals.normal.includes(m.slot)));
    const shares = dayPlan(plan.target_kcal, fasting);
    for (const s of PARAMS.plannedMeals[fasting ? "ramadan" : "normal"]) {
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
  /** The water_logs of the date, summed (0 when the rows carry none). */
  waterMl?: number;
  /** The city's weather_cache row (null when the rows carry none). */
  weather?: WeatherRow | null;
  /** A list user's day (listKcalOf): the target under-eating is read against instead of the
   * plan's maintenance (f111); null (or absent) without a confirmed list. */
  listKcal?: number | null;
  /** The city's ramadan_times row of the date in Ramadan mode; null (or absent) without a city or
   * outside the table, when the stand-ins choose the slot and nothing tells a time (D78). */
  ramadanTimes?: RamadanTimes | null;
}

/** weather_cache as the context reads it. */
export interface WeatherRow {
  temp_c: number;
  condition: WeatherCondition;
  fetched_at: string;
}

/**
 * The context of agent.md for `userId` at `localTime` (the phone's ISO time with offset, read as
 * the wall-clock time it shows). `slot` is the meal the request names; null lets FR-030 choose.
 * `today.next_meal` carries that slot and its budget from mealBudget.
 */
export async function buildUserContext(
  userId: string,
  localTime: string,
  slot: MealSlot | null = null,
): Promise<UserContext> {
  const date = localTime.slice(0, 10);
  const weekAgo = addDays(date, -7);
  const db = admin();

  const [profileQ, plansQ, weighInsQ, mealsQ, totalsQ, targetQ, foodsQ, explainedQ, notesQ, water] =
    await Promise.all([
      db.from("profiles").select(
        "sex, birth_date, height_cm, workouts, goal, target_weight_kg, health_conditions, " +
          "obstacles, exclusions, meal_times, language, ramadan_mode, tone, city",
      ).eq("id", userId).single<ProfileRow & { city: string | null }>(),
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
      waterOf(userId, date),
    ]);
  const listKcal = await listKcalOf(userId);
  for (
    const q of [profileQ, plansQ, weighInsQ, mealsQ, totalsQ, targetQ, foodsQ, explainedQ, notesQ]
  ) {
    throwIf(q.error);
  }
  const { city, ...profile } = profileQ.data!;
  return contextFrom(
    {
      profile,
      plans: plansQ.data!,
      weighIns: weighInsQ.data!,
      meals: mealsQ.data!,
      totals: totalsQ.data!,
      dayTarget: targetQ.data!.target_kcal,
      ownFoods: foodsQ.data!,
      explained: explainedQ.data!,
      notes: notesQ.data!,
      waterMl: water,
      listKcal,
      weather: city ? await weatherOf(city) : null,
      ramadanTimes: profile.ramadan_mode && city ? await ramadanTimesOf(city, date) : null,
    },
    localTime,
    slot,
  );
}

/** A list user's day (D153, D155): the confirmed dietitian's list's own calories with the first
 * option of each slot (dietitianList.ts listDay with no picks, swaps or meals); null without a
 * confirmed list. */
export async function listKcalOf(userId: string): Promise<number | null> {
  const { data, error } = await admin().from("dietitian_lists").select("slots")
    .eq("user_id", userId).eq("status", "confirmed").maybeSingle<{ slots: ListSlot[] }>();
  throwIf(error);
  if (!data) return null;
  const ids = data.slots.flatMap((s) =>
    s.options.flatMap((o) => o.items.flatMap((i) => i.food_id ?? []))
  );
  const foods = await admin().from("foods")
    .select(
      "id, slug, name_tr, category, exchange_group, menu_slots, contains, " +
        "portion_label_tr, portion_g, kcal, sodium_mg",
    )
    .in("id", [...new Set(ids)]).overrideTypes<ListFood[], { merge: false }>();
  throwIf(foods.error);
  const byId = new Map(foods.data!.map((f) => [f.id, { ...f, portion_g: Number(f.portion_g) }]));
  // the sex sets only minimum_kcal, not read here
  return listDay(data.slots, { picks: [], swaps: [], logged: [] }, byId, "unspecified").list_kcal;
}

/** FR-175, D156, f111: two fully logged days under the line of rules.ts underEating, read against
 * a list user's own day (not the maintenance plan) and the user's own minimum intake. */
export function underEatingOf(
  days: Parameters<typeof underEating>[0],
  plan: { target_kcal: number },
  listKcal: number | null | undefined,
  sex: string,
): boolean {
  return underEating(days, listKcal ?? plan.target_kcal, PARAMS.minIntakeKcal[sex as Sex]);
}

/** The city's weather_cache row (written by weather-refresh), or null without a row. */
async function weatherOf(city: string): Promise<WeatherRow | null> {
  const { data, error } = await admin().from("weather_cache")
    .select("temp_c, condition, fetched_at").eq("city", city).maybeSingle<WeatherRow>();
  throwIf(error);
  return data;
}

/** The city's imsak and iftar of `date` (ramadan_times), or null outside the table. */
export async function ramadanTimesOf(city: string, date: string): Promise<RamadanTimes | null> {
  const { data, error } = await admin().from("ramadan_times").select("imsak, iftar")
    .eq("city", city).eq("day", date).maybeSingle<RamadanTimes>();
  throwIf(error);
  return data;
}

/** The ml of water the user logged on `date` (water_logs, summed). */
export async function waterOf(userId: string, date: string): Promise<number> {
  const { data, error } = await admin().from("water_logs").select("ml").eq("user_id", userId)
    .eq("local_date", date).overrideTypes<{ ml: number }[], { merge: false }>();
  throwIf(error);
  return data!.reduce((sum, w) => sum + w.ml, 0);
}

/** The context of buildUserContext, made of its rows; pure, so it can be built without the
 * database (the evaluation sets do). */
export function contextFrom(
  rows: ContextRows,
  localTime: string,
  slot: MealSlot | null = null,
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
  const ramadan = profile.ramadan_mode;
  const fast = rows.ramadanTimes ?? null;
  const slots: readonly MealSlot[] = ramadan ? RAMADAN_DAY : DaySlot.options;
  if (slot !== null && !slots.includes(slot)) {
    throw new HttpError(
      "invalid",
      `${slot} is not a meal of the ${ramadan ? "Ramadan" : "normal"} day`,
    );
  }
  const chosen = slot ??
    (ramadan ? chooseRamadanSlot(now, fast, logged) : chooseSlot(now, times, logged));
  const next = ramadan
    ? {
      // never the stand-ins as the city's times (D78)
      time: fast ? ramadanMealTimes(fast)[chosen as RamadanSlot] : null,
      open: openRamadanSlots(now, fast, logged),
    }
    : {
      time: chosen === "evening_snack" ? null : times[chosen as Exclude<DaySlot, "evening_snack">],
      open: openSlots(now, times, logged),
    };
  const today = totals.get(date);
  const eaten = today?.kcal ?? 0;

  // The last seven days before today, from the first plan's start
  const kcalByDate = new Map([...totals].map(([d, t]) => [d, t.kcal]));
  const before = meals.filter((m) => m.local_date < date);
  const week = summarize(before, kcalByDate, weekAgo, addDays(date, -1), {
    start_date: firstStart,
    target_kcal: plan.target_kcal,
    ramadan,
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

  // The city's weather unless it is older than the limit (D74); a row fetched after the phone's
  // clock (a phone a little behind) is fresh.
  const w = rows.weather;
  const fresh = w &&
    Date.parse(localTime) - Date.parse(w.fetched_at) <= PARAMS.weatherMaxAgeHours * 3_600_000;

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
      pace: paceForDeficit(plan.deficit_kcal, profile.health_conditions.length > 0),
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
        time: next.time,
        budget_kcal: mealBudget(dayTarget, eaten, next.open, chosen, ramadan),
      },
      water_ml: rows.waterMl ?? 0,
    },
    last_7_days: {
      ...week,
      under_eating: underEatingOf(
        dayLogs(before, kcalByDate),
        plan,
        rows.listKcal,
        profile.sex,
      ),
    },
    weigh_ins: rows.weighIns.map((w) => ({ date: w.local_date, kg: Number(w.weight_kg) }))
      .reverse(),
    notes: rows.notes,
    my_foods: myFoods,
    recent_explanations: explanations,
    weather: fresh ? { temp_c: w.temp_c, condition: w.condition } : null,
  };
}
