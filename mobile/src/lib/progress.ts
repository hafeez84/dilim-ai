// The data of the progress screens (boards 34 to 38, 93): weigh-ins, plans, streak, badges and the
// weekly review, read through row-level security. Every plan figure is rules.ts's (weighInOptions,
// planLine, aheadKg); weights, streak, badges and reviews are the database's. progressView.ts
// holds the pure, tested parts.
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { localToday } from './day';
import { formatLongDate, formatNumber, type Lang } from './format';
import { lastWeek, mondayOf, needsConfirmation, planSegments, shiftDate, type Point } from './progressView';
import { aheadKg, planLine, weighInOptions, type IsoDate, type Plan, type Profile } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';

type ProfileRow = {
  sex: Profile['sex'];
  birth_date: IsoDate;
  height_cm: number;
  workouts: Profile['workouts'];
  goal: Profile['goal'];
  health_conditions: Profile['healthConditions'][number][];
  target_weight_kg: number | null;
  timezone: string;
  rating_prompted_at: string | null;
};
type PlanRow = {
  start_date: IsoDate;
  start_weight_kg: number;
  target_weight_kg: number | null;
  deficit_kcal: number;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  target_date: IsoDate | null;
  active: boolean;
};

/** A plan as rules.ts takes it, with the stored targets. */
export type StoredPlan = Plan & { targetKcal: number; protein: number; carbs: number; fat: number; targetDate: IsoDate | null };

export type Journey = {
  /** The user's local date (with the development clock of day.ts when one was given). */
  today: IsoDate;
  profile: Profile;
  ratingPromptedAt: string | null;
  /** Every plan, oldest first; the last one is the plan in force. */
  plans: StoredPlan[];
  active: StoredPlan;
  /** Every weigh-in, oldest first; the first is the start (board 38). */
  weighIns: Point[];
};

const kg10 = (kg: number) => Math.round(kg * 10);

const storedPlan = (p: PlanRow): StoredPlan => ({
  startDate: p.start_date,
  startWeightKg10: kg10(p.start_weight_kg),
  targetWeightKg10: p.target_weight_kg === null ? null : kg10(p.target_weight_kg),
  deficitKcal: p.deficit_kcal,
  targetKcal: p.target_kcal,
  protein: p.protein_g,
  carbs: p.carbs_g,
  fat: p.fat_g,
  targetDate: p.target_date,
});

const PLAN_COLUMNS = 'start_date, start_weight_kg, target_weight_kg, deficit_kcal, target_kcal, protein_g, carbs_g, fat_g, target_date, active';

export async function loadJourney(userId: string): Promise<Journey> {
  const [profile, plans, weighIns] = await Promise.all([
    supabase
      .from('profiles')
      .select('sex, birth_date, height_cm, workouts, goal, health_conditions, target_weight_kg, timezone, rating_prompted_at')
      .eq('id', userId)
      .single()
      .overrideTypes<ProfileRow, { merge: false }>(),
    // In the order they were made: a second weigh-in on a day replaces that day's plan.
    supabase.from('plans').select(PLAN_COLUMNS).order('start_date').order('created_at').overrideTypes<PlanRow[], { merge: false }>(),
    supabase.from('weigh_ins').select('local_date, weight_kg').order('local_date').overrideTypes<{ local_date: IsoDate; weight_kg: number }[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (plans.error) throw plans.error;
  if (weighIns.error) throw weighIns.error;
  const p = profile.data;
  const active = plans.data.find((row) => row.active);
  if (!active) throw new Error('no active plan');
  return {
    today: localToday(p.timezone),
    profile: { sex: p.sex, birthDate: p.birth_date, heightCm: p.height_cm, workouts: p.workouts, goal: p.goal, healthConditions: p.health_conditions },
    ratingPromptedAt: p.rating_prompted_at,
    plans: plans.data.map(storedPlan),
    active: storedPlan(active),
    weighIns: weighIns.data.map((w) => ({ date: w.local_date, weightKg10: kg10(w.weight_kg) })),
  };
}

/** The plan in force on `date`: the last one made that had started by then. */
export const planOn = (plans: readonly StoredPlan[], date: IsoDate) => plans.filter((p) => p.startDate <= date).pop() ?? plans[0];

/** Board 35: the options for a weight, from rules.ts, and what the screen says around them. */
export function weighInChoices(j: Journey, weightKg10: number) {
  const history = j.weighIns.filter((w) => w.date < j.today); // today's weigh-in is the one replaced
  const options = weighInOptions(j.active, j.profile, weightKg10, j.today, history);
  const week = lastWeek(history, j.today);
  const ahead = (plan: StoredPlan | undefined, kg: number, date: IsoDate) => plan !== undefined && aheadKg(plan, kg, date) > 0;
  return {
    options,
    /** At or past the target of a plan that was losing or gaining: board 93 follows (FR-066). */
    targetReached: j.active.deficitKcal !== 0 && options.same.pace === 'keep',
    lastWeek: week,
    previous: history[history.length - 1],
    aheadTwoWeeks: week !== undefined && ahead(j.active, weightKg10, j.today) && ahead(planOn(j.plans, week.date), week.weightKg10, week.date),
    confirm: needsConfirmation(history, j.today, weightKg10),
  };
}

/** Board 34: the latest weight against the plan line, the start and the target. */
export function journeyFigures(j: Journey) {
  const start = j.weighIns[0];
  const latest = j.weighIns[j.weighIns.length - 1];
  const first = start?.date ?? j.active.startDate;
  const last = latest?.date ?? j.today;
  const plan = j.active; // "ahead" is measured against the active plan's line (D51)
  return {
    start,
    latest,
    ahead: latest ? aheadKg(plan, latest.weightKg10, latest.date) : 0,
    /** What the plan line shows on the latest weigh-in's day. */
    expectedKg10: Math.round(planLine(plan, last) * 10),
    /** The estimated arrival: the plan's pace from the latest weight (weighInOptions' `same`, as
     * board 35 shows it); null while keeping the weight. */
    arrival: latest ? weighInOptions(j.active, j.profile, latest.weightKg10, latest.date).same.targetDate : j.active.targetDate,
    segments: planSegments(j.plans, first, last, (p, date) => Math.round(planLine(p, date) * 10)),
  };
}

// ------------------------------------------------------------------------- other reads

/** The user's local date in their profile's time zone (with day.ts's development clock). */
export async function loadToday(userId: string): Promise<IsoDate> {
  const { data, error } = await supabase.from('profiles').select('timezone').eq('id', userId).single().overrideTypes<{ timezone: string }, { merge: false }>();
  if (error) throw error;
  return localToday(data.timezone);
}

/** data-model.md: `streak()`, the rules contract's streak over the logged days, ending on `today`
 * (the development clock's day, when one was given). */
export async function loadStreak(today: IsoDate): Promise<number> {
  const { data, error } = await supabase.rpc('streak', { p_today: today });
  if (error) throw error;
  return Number(data); // a scalar function: PostgREST answers with the bare integer
}

/** The six badges of FR-065, in the order of board 37. */
export const BADGES = ['first_plate', 'streak_7', 'first_kg', 'streak_30', 'lost_5kg', 'portion_master'] as const;
export type Badge = (typeof BADGES)[number];

/** data-model.md: the view `badges`, one boolean per badge. */
export async function loadBadges(): Promise<Record<Badge, boolean>> {
  const { data, error } = await supabase.from('badges').select(BADGES.join(', ')).maybeSingle().overrideTypes<Record<Badge, boolean> | null, { merge: false }>();
  if (error) throw error;
  return data ?? { first_plate: false, streak_7: false, first_kg: false, streak_30: false, lost_5kg: false, portion_master: false };
}

/** The days between `from` and `to` with at least one logged meal (day_totals). */
export async function loadLoggedDays(from: IsoDate, to: IsoDate): Promise<IsoDate[]> {
  const { data, error } = await supabase
    .from('day_totals')
    .select('local_date')
    .gte('local_date', from)
    .lte('local_date', to)
    .overrideTypes<{ local_date: IsoDate }[], { merge: false }>();
  if (error) throw error;
  return data.map((d) => d.local_date);
}

export type WeeklyReview = {
  week_start: IsoDate;
  weight_change_kg: number | null;
  /** Null when no day of the week has a logged meal (D50). */
  avg_kcal: number | null;
  meals_on_plan: number;
  meals_planned: number;
  went_well: string[];
  struggled: string[];
  goal: string;
};

/** The Monday of last week: the week a review covers (Monday to Sunday). */
export const lastWeekStart = (today: IsoDate) => shiftDate(mondayOf(today), -7);

/** The stored review of the week starting `weekStart` (written by the `review` function), or null. */
export async function loadReview(weekStart: IsoDate): Promise<WeeklyReview | null> {
  const { data, error } = await supabase
    .from('weekly_reviews')
    .select('week_start, weight_change_kg, avg_kcal, meals_on_plan, meals_planned, went_well, struggled, goal')
    .eq('week_start', weekStart)
    .maybeSingle()
    .overrideTypes<WeeklyReview | null, { merge: false }>();
  if (error) throw error;
  return data;
}

/** FR-177: the moment the store's rating request was asked for (a settings column, D17). */
export async function markRatingPrompted(userId: string): Promise<void> {
  await supabase.from('profiles').update({ rating_prompted_at: new Date().toISOString() }).eq('id', userId);
}

/** `load` again on every focus of the screen (a weigh-in saved elsewhere shows at once); null
 * until it answers. Without a connection the screen keeps what it had. `load` must be a
 * module-level function, so that it does not change between renders. */
export function useFocusLoad<T>(load: (userId: string) => Promise<T>): T | null {
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  const focused = useIsFocused();
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    if (!userId || !focused) return;
    let current = true;
    load(userId)
      .then((fresh) => current && setValue(fresh))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [userId, focused, timeZone, load]); // a new zone (session.tsx) can move the day
  return value;
}

// ------------------------------------------------------------------------------ formats

/** 909 → "90,9" (weights keep their decimal: "80,0 kg"). */
export const kgText = (tenths: number, lang: Lang) => formatNumber(tenths / 10, lang, 1);
/** 120 → "12", 115 → "11,5": a whole change without its decimal (board 93). */
export const kgTrimmed = (tenths: number, lang: Lang) => formatNumber(tenths / 10, lang, tenths % 10 === 0 ? 0 : 1);
/** "30 Mayıs", "30 May", "30. Mai": the long date without its year (boards 34, 38). */
export const dayMonth = (iso: IsoDate, lang: Lang) => formatLongDate(iso, lang).replace(/ \d{4}$/, '');
/** "21 - 27 Aralık", "28 Aralık - 3 Ocak" (board 36). */
export function weekRange(start: IsoDate, end: IsoDate, lang: Lang): string {
  const from = dayMonth(start, lang);
  return `${start.slice(5, 7) === end.slice(5, 7) ? from.split(' ')[0] : from} - ${dayMonth(end, lang)}`;
}
/** "17 Aralık'ta": Turkish puts the locative ending on the month (board 93); en and de put a
 * preposition in the sentence. */
export function onDay(iso: IsoDate, lang: Lang): string {
  const text = dayMonth(iso, lang);
  if (lang !== 'tr') return text;
  const back = /[aıou][^aıoueiöü]*$/.test(text);
  return `${text}'${/[çfhkpsşt]$/.test(text) ? 't' : 'd'}${back ? 'a' : 'e'}`;
}
