// Story 6's own logging (boards 50 to 54): a food typed in by hand, a spoken sentence, exercise,
// water, and the day in detail. Straight to the tables through row-level security (api.md),
// except the sentence, which meal-advice (kind `text`) turns into items. Every number written or
// shown comes from the database, the meal-advice answer or rules.ts.
import { mealAdvice, type ApiErrorCode } from './api';
import { wallClock } from './day';
import type { Lang } from './format';
import { glasses, minutesByKind, type Checks, type ExerciseKind, type ManualItem } from './logView';
import { mealLogged } from './notifications';
import {
  chooseSlot,
  exerciseKcal,
  healthChecks,
  healthScore,
  minutesOf,
  openSlots,
  waterGoal,
  type Intensity,
  type IsoDate,
  type MealSlot,
  type MealTimes,
} from './rules';
import { isAdvice, itemRecords, localTime, mealRecord, ownFoodRecord } from './scan';
import { devNow } from './scanFlow';
import { supabase } from './supabase';

type Profile = { timezone: string; meal_times: MealTimes };

async function context(): Promise<{ user: string; profile: Profile }> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('no session');
  const user = data.session.user.id;
  const profile = await supabase.from('profiles').select('timezone, meal_times').eq('id', user).single().overrideTypes<Profile, { merge: false }>();
  if (profile.error) throw profile.error;
  return { user, profile: profile.data };
}

/** Now on the user's clock: the development clock of the camera flow when one was given (the
 * boards' story day, Istanbul), as the plate flow does. */
function now(timeZone: string) {
  const at = devNow();
  if (at) return { date: at.slice(0, 10), time: at.slice(11, 16), instant: `${at}:00+03:00` };
  const d = new Date();
  return { ...wallClock(d, timeZone), instant: localTime(d) };
}

/** The user's date now (the day water and exercise are added to when no date is given). */
export async function today(): Promise<IsoDate> {
  return now((await context()).profile.timezone).date;
}

async function loggedSlots(date: IsoDate): Promise<Set<MealSlot>> {
  const meals = await supabase.from('meals').select('slot').eq('local_date', date).overrideTypes<{ slot: MealSlot }[], { merge: false }>();
  if (meals.error) throw meals.error;
  return new Set(meals.data.map((m) => m.slot));
}

/** Board 50: logs the food in the meal the clock gives (FR-030) and, with "Yemeklerime kaydet",
 * keeps it as the user's own food (FR-072), which the item then refers to. */
export async function logManual(item: ManualItem, keep: boolean, lang: Lang): Promise<void> {
  const { user, profile } = await context();
  const { date, time, instant } = now(profile.timezone);
  const slot = chooseSlot(minutesOf(time), profile.meal_times, await loggedSlots(date));
  const meal = await supabase
    .from('meals')
    .insert({ user_id: user, local_date: date, eaten_at: instant, slot, source: 'manual', title: item.name })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (meal.error) throw meal.error;

  let foodId: string | null = null;
  if (keep) {
    const food = await supabase
      .from('foods')
      .insert({ ...ownFoodRecord({ ...item, advised_fraction: 1, food_id: null }, '', lang), recognised_as: null, owner_id: user })
      .select('id')
      .single()
      .overrideTypes<{ id: string }, { merge: false }>();
    // The meal is logged either way; a food that could not be kept is not worth failing it.
    if (food.error) console.warn('own food not saved', food.error.message);
    else foodId = food.data.id;
  }

  const row = await supabase.from('meal_items').insert({ ...item, food_id: foodId, user_id: user, meal_id: meal.data.id });
  if (row.error) {
    await supabase.from('meals').delete().eq('id', meal.data.id);
    throw row.error;
  }
  mealLogged(slot, date);
}

/** spec.md, edge cases: a slow or unavailable analysis is told to the user within 30 seconds. */
const ANSWER_WITHIN_MS = 30_000;

/** Board 51 (D60): the sentence goes to meal-advice (kind `text`); the items of the answer are
 * logged at once as eaten in full, in the slot the answer carries. Only the transcript leaves the
 * phone (D58). Nothing is logged when the answer is an error; offline is not queued. */
export async function logVoice(text: string, stubCase?: string): Promise<{ ok: true } | { ok: false; code: ApiErrorCode }> {
  const { user, profile } = await context();
  const { date, instant } = now(profile.timezone);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ANSWER_WITHIN_MS);
  });
  const result = await Promise.race([mealAdvice({ kind: 'text', text, slot: null, local_time: instant }, stubCase), late]).finally(() =>
    clearTimeout(timer),
  );
  if (!result) return { ok: false, code: 'ai_unavailable' };
  if (!result.ok) return { ok: false, code: result.error.code };
  const advice = result.data;
  if (!isAdvice(advice) || advice.items.length === 0) return { ok: false, code: 'unknown' };

  // What the user already ate: no advice was given, so the advice columns stay empty
  // (data-model.md: null when there was no advice).
  const meal = await supabase
    .from('meals')
    .insert({
      ...mealRecord(advice, 'all', 'voice'),
      budget_kcal: null,
      advised_kcal: null,
      verdict: null,
      advice_text: null,
      ate_as_advised: null,
      photo_path: null,
      user_id: user,
      local_date: date,
      eaten_at: instant,
    })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (meal.error) throw meal.error;
  const items = await supabase
    .from('meal_items')
    .insert(itemRecords(advice, 'all').map((row) => ({ ...row, advised_fraction: null, user_id: user, meal_id: meal.data.id })));
  if (items.error) {
    await supabase.from('meals').delete().eq('id', meal.data.id);
    throw items.error;
  }
  mealLogged(advice.slot, date);
  return { ok: true };
}

/** The latest weight on or before the date, in tenths of a kilogram (for exerciseKcal). */
export async function weightOn(date: IsoDate): Promise<number> {
  const weighIn = await supabase
    .from('weigh_ins')
    .select('weight_kg')
    .lte('local_date', date)
    .order('local_date', { ascending: false })
    .limit(1)
    .single()
    .overrideTypes<{ weight_kg: number }, { merge: false }>();
  if (weighIn.error) throw weighIn.error;
  return Math.round(weighIn.data.weight_kg * 10);
}

/** Board 52: the exercise with what rules.ts says it burned (not added to the target, FR-075). */
export async function addExercise(date: IsoDate, kind: ExerciseKind, intensity: Intensity, minutes: number, weightKg10: number): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('no session');
  const { error } = await supabase
    .from('exercise_logs')
    .insert({ user_id: data.session.user.id, local_date: date, kind, intensity, minutes, kcal: exerciseKcal(kind, intensity, minutes, weightKg10) });
  if (error) throw error;
}

/** The day's water (the sum of its rows) and its goal. */
export async function waterOn(date: IsoDate): Promise<{ ml: number; goal: number }> {
  const rows = await supabase.from('water_logs').select('ml').eq('local_date', date).overrideTypes<{ ml: number }[], { merge: false }>();
  if (rows.error) throw rows.error;
  // The day's high temperature (the hot-day extra) arrives with the weather of story 9.
  return { ml: rows.data.reduce((sum, r) => sum + r.ml, 0), goal: waterGoal(null) };
}

/** Board 53: one glass or bottle. */
export async function addWater(date: IsoDate, ml: number): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('no session');
  const { error } = await supabase.from('water_logs').insert({ user_id: data.session.user.id, local_date: date, ml });
  if (error) throw error;
}

export type DayDetail = {
  /** Null when hidden (FR-182: eating-disorder history, or the user turned the score off) or when
   * no meal is logged. */
  health: { score: number; checks: Checks } | null;
  /** No meal logged that day: no score and no tip (with nothing eaten the rule gives 8). */
  empty: boolean;
  /** The database's sums of the day. */
  nutrients: { fibre: number; sugar: number; sodium: number };
  water: { ml: number; goal: number; glasses: number; goalGlasses: number };
  steps: number | null;
  exercise: { kind: ExerciseKind; minutes: number }[];
  /** The day is today and dinner is still open: the tip suggests "akşam", otherwise tomorrow. */
  eveningLeft: boolean;
};

type DayRow = { kcal: number; protein_g: number; fiber_g: number; sugar_g: number; sodium_mg: number; veg_fruit_items: number };

/** Board 54: the day's totals, score, water and movement. */
export async function loadDay(date: IsoDate): Promise<DayDetail> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('no session');
  const userId = data.session.user.id;
  const [profile, totals, target, water, exercise, activity] = await Promise.all([
    supabase
      .from('profiles')
      .select('timezone, meal_times, health_conditions, show_health_score')
      .eq('id', userId)
      .single()
      .overrideTypes<Profile & { health_conditions: string[]; show_health_score: boolean }, { merge: false }>(),
    supabase
      .from('day_totals')
      .select('kcal, protein_g, fiber_g, sugar_g, sodium_mg, veg_fruit_items')
      .eq('local_date', date)
      .maybeSingle()
      .overrideTypes<DayRow | null, { merge: false }>(),
    supabase.rpc('day_target', { p_date: date }).single().overrideTypes<{ target_kcal: number; protein_g: number }, { merge: false }>(),
    waterOn(date),
    supabase.from('exercise_logs').select('kind, minutes').eq('local_date', date).order('created_at').overrideTypes<{ kind: ExerciseKind; minutes: number }[], { merge: false }>(),
    supabase.from('activity_days').select('steps').eq('local_date', date).maybeSingle().overrideTypes<{ steps: number } | null, { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (totals.error) throw totals.error;
  if (target.error || !target.data) throw target.error ?? new Error('no plan for this day');
  if (exercise.error) throw exercise.error;
  if (activity.error) throw activity.error;

  const day = totals.data;
  const hidden = profile.data.health_conditions.includes('eating_disorder_history') || !profile.data.show_health_score;
  const nutrients = { fibre: day?.fiber_g ?? 0, sugar: day?.sugar_g ?? 0, sodium: day?.sodium_mg ?? 0 };
  const sums = day && {
    kcal: day.kcal,
    proteinG: day.protein_g,
    fiberG: day.fiber_g,
    sugarG: day.sugar_g,
    sodiumMg: day.sodium_mg,
    vegFruitItems: day.veg_fruit_items,
  };
  const plan = { targetKcal: target.data.target_kcal, proteinG: target.data.protein_g };

  const clock = now(profile.data.timezone);
  const isToday = date === clock.date;
  const logged = isToday ? await loggedSlots(date) : new Set<MealSlot>();
  const checks = sums && healthChecks(sums, plan);
  const { drunk, goal } = glasses(water.ml, water.goal);
  return {
    health: sums && checks && !hidden ? { score: healthScore(sums, plan), checks } : null,
    empty: !sums,
    nutrients,
    water: { ...water, glasses: drunk, goalGlasses: goal },
    steps: activity.data?.steps ?? null,
    exercise: minutesByKind(exercise.data),
    eveningLeft: isToday && openSlots(minutesOf(clock.time), profile.data.meal_times, logged).includes('dinner'),
  };
}
