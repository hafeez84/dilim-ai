// Today (board 21): the day's totals, targets and meals, the next meal and its budget, the streak.
// Every calorie number is the database's (day_totals, day_target) or rules.ts's (mealBudget,
// streak). The last result is kept on the phone, so Today opens from it at once (plan.md: within
// 1 second) and is refreshed after, also without a connection (spec.md, edge cases).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { fastTimes, rememberRamadan } from './ramadan';
import { chooseRamadanSlot, chooseSlot, mealBudget, minutesOf, openRamadanSlots, PARAMS, ramadanMealTimes, streak, type IsoDate, type MealSlot, type MealTimes, type RamadanTimes } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';
import { pushWidget } from './widget';

type Grams = { protein: number; carbs: number; fat: number };

export type TodayMeal = { id: string; title: string; slot: MealSlot; time: string; kcal: number };

export type Today = {
  /** The user's local date ("2026-12-28"). */
  date: IsoDate;
  name: string | null;
  eaten: number;
  target: number;
  /** What is left of the target; 0 once the target is passed (board 43 tells the user then). */
  left: number;
  macros: { eaten: Grams; target: Grams };
  meals: TodayMeal[];
  /** Null when every planned meal of the day is logged or past (rules.md: open for 120 minutes).
   * No time in Ramadan mode without the city's times. */
  next: { slot: MealSlot; time?: string; budget: number } | null;
  /** The meal a new entry belongs to (FR-030; in Ramadan mode D78 and D79), by the rule the server
   * uses. Absent in a copy stored before this field existed. */
  entrySlot?: MealSlot;
  /** Ramadan mode (story 10, D78): the day is sahur, iftar and the evening snack. Absent in a copy
   * stored before story 10. */
  ramadan?: boolean;
  streak: number;
  /** No meal logged yet and the free first advice unused: board 27. */
  firstDay: boolean;
};

/** The date and time on the user's clock in their time zone (profiles.timezone, as the server
 * counts days). Intl only splits the instant into numbers here; it formats nothing shown (D15). */
export function wallClock(at: Date, timeZone: string): { date: IsoDate; time: string } {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  for (const part of format.formatToParts(at)) parts[part.type] = part.value;
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Development only: "2026-12-28T19:34" as the time on the user's clock, to compare Today with the
 * boards (`/?now=2026-12-28T19:34`). Undefined in a production build, whatever is passed. */
function devNow(value: string | undefined): { date: IsoDate; time: string } | undefined {
  const match = __DEV__ && value ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value) : null;
  return match?.[1] && match[2] ? { date: match[1], time: match[2] } : undefined;
}

/** The first planned meal that is not logged and at most 120 minutes past its time, and its budget
 * over itself and the later slots still open (rules.md, `mealBudget`). The evening snack has no
 * time of its own and stays open until a meal is logged in it. */
function nextMeal(time: string, mealTimes: Partial<Record<MealSlot, string>>, logged: ReadonlySet<MealSlot>, target: number, eaten: number) {
  const open = (slot: MealSlot) => {
    const at = mealTimes[slot];
    return !logged.has(slot) && (at === undefined || minutesOf(time) <= minutesOf(at) + PARAMS.slotOpenMinutes);
  };
  const slot = PARAMS.plannedMeals.normal.find(open);
  if (!slot) return null;
  const slots = Object.keys(PARAMS.mealShares) as MealSlot[];
  const later = slots.slice(slots.indexOf(slot)).filter(open);
  return { slot, time: mealTimes[slot] ?? '', budget: mealBudget(target, eaten, later, slot) };
}

/** Ramadan mode (D78): the first meal still open and its budget over the open ones. Without the
 * city's times the rules' stand-ins choose the meal, and no time is shown. */
function nextFast(time: string, fast: RamadanTimes | null, logged: ReadonlySet<MealSlot>, target: number, eaten: number) {
  const open = openRamadanSlots(minutesOf(time), fast, logged);
  const slot = open[0];
  if (!slot) return null;
  return { slot, ...(fast ? { time: ramadanMealTimes(fast)[slot] } : {}), budget: mealBudget(target, eaten, open, slot, true) };
}

/** ponytail: the streak looks back this many logged days; a longer streak shows as this number.
 * Use the database's `streak()` (data-model.md) when someone gets there. */
const STREAK_DAYS = 400;

type ProfileRow = {
  display_name: string | null;
  meal_times: MealTimes;
  timezone: string;
  free_advice_used: boolean;
  ramadan_mode: boolean;
  city: string | null;
};
type TargetRow = { target_kcal: number; protein_g: number; carbs_g: number; fat_g: number };
type DayRow = { local_date: IsoDate; kcal: number; protein_g: number; carbs_g: number; fat_g: number };
type MealRow = { id: string; title: string; slot: MealSlot; eaten_at: string; meal_items: { kcal: number; eaten_fraction: number }[] };

async function load(userId: string, now: string | undefined): Promise<Today> {
  const profile = await supabase
    .from('profiles')
    .select('display_name, meal_times, timezone, free_advice_used, ramadan_mode, city')
    .eq('id', userId)
    .single()
    .overrideTypes<ProfileRow, { merge: false }>();
  if (profile.error) throw profile.error;
  const { timezone, ramadan_mode: ramadan } = profile.data;
  const { date, time } = devNow(now) ?? wallClock(new Date(), timezone);

  // Row-level security limits every read to the user's own rows.
  const [target, days, meals, fast] = await Promise.all([
    supabase.rpc('day_target', { p_date: date }).single().overrideTypes<TargetRow, { merge: false }>(),
    supabase
      .from('day_totals')
      .select('local_date, kcal, protein_g, carbs_g, fat_g')
      .lte('local_date', date)
      .order('local_date', { ascending: false })
      .limit(STREAK_DAYS)
      .overrideTypes<DayRow[], { merge: false }>(),
    supabase
      .from('meals')
      .select('id, title, slot, eaten_at, meal_items(kcal, eaten_fraction)')
      .eq('local_date', date)
      .order('eaten_at')
      .overrideTypes<MealRow[], { merge: false }>(),
    ramadan ? fastTimes(profile.data.city, date) : new Map<IsoDate, RamadanTimes>(),
  ]);
  if (target.error) throw target.error; // also when there is no plan for the date yet
  if (!target.data) throw new Error('day_target returned nothing');
  if (days.error) throw days.error;
  if (meals.error) throw meals.error;

  rememberRamadan(ramadan);
  const day = days.data[0]?.local_date === date ? days.data[0] : undefined;
  const logged = new Set(meals.data.map((m) => m.slot));
  const eaten = day?.kcal ?? 0;
  const goal = target.data.target_kcal;
  return {
    date,
    name: profile.data.display_name,
    eaten,
    target: goal,
    left: Math.max(0, goal - eaten),
    macros: {
      eaten: { protein: day?.protein_g ?? 0, carbs: day?.carbs_g ?? 0, fat: day?.fat_g ?? 0 },
      target: { protein: target.data.protein_g, carbs: target.data.carbs_g, fat: target.data.fat_g },
    },
    meals: meals.data.map((m) => ({
      id: m.id,
      title: m.title,
      slot: m.slot,
      time: wallClock(new Date(m.eaten_at), timezone).time,
      // Summed like day_totals: each item's calories times what was eaten of it.
      kcal: Math.round(m.meal_items.reduce((sum, item) => sum + item.kcal * item.eaten_fraction, 0)),
    })),
    next: ramadan ? nextFast(time, fast.get(date) ?? null, logged, goal, eaten) : nextMeal(time, profile.data.meal_times, logged, goal, eaten),
    entrySlot: ramadan
      ? chooseRamadanSlot(minutesOf(time), fast.get(date) ?? null, logged)
      : chooseSlot(minutesOf(time), profile.data.meal_times, logged),
    ramadan,
    streak: streak(
      days.data.map((d) => d.local_date),
      date,
    ),
    firstDay: days.data.length === 0 && !profile.data.free_advice_used,
  };
}

const storageKey = (userId: string) => `today:${userId}`;

/** The development clock, kept for the session once given: Today loses its `?now=` when the
 * user comes back to it from another screen. */
let devClock: string | undefined;

/** The user's date now, by the development clock when one was given. */
export const localToday = (timeZone: string): IsoDate => (devNow(devClock) ?? wallClock(new Date(), timeZone)).date;

/** Today for a screen that only reads it: null until the stored copy or the database answers. */
export function useToday(now?: string): Today | null {
  return useTodayState(now).today;
}

export type TodayState = {
  today: Today | null;
  /** The last load failed and nothing is on screen to keep (no stored copy, no earlier answer). */
  failed: boolean;
  /** Loads again, as a focus would; the failure notice goes while it runs. */
  retry: () => void;
};

/** Today's numbers with the state of the load: the stored copy first, then the database, again
 * each time the screen is focused (a meal logged in the camera flow shows at once).
 * `now` is the development-only clock of `devNow`. */
export function useTodayState(now?: string): TodayState {
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  const [today, setToday] = useState<Today | null>(null);
  const [failedLoad, setFailedLoad] = useState(false);
  // A retry changes nothing else, so it counts the runs.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    AsyncStorage.getItem(storageKey(userId))
      .then((stored) => {
        // A fresh answer that came first wins.
        if (current && stored) setToday((shown) => shown ?? (JSON.parse(stored) as Today));
      })
      .catch(() => undefined); // nothing stored to show: wait for the database
    return () => {
      current = false;
    };
  }, [userId]);

  // On every focus, and on the first one after a cold start, where useFocusEffect misses it.
  const focused = useIsFocused();
  useEffect(() => {
    if (!userId || !focused) return;
    if (now) devClock = now;
    let current = true;
    load(userId, devClock)
      .then((fresh) => {
        if (!current) return;
        setToday(fresh);
        setFailedLoad(false);
        // The home-screen widget follows every fresh day (story 13, board 66).
        pushWidget(fresh, devNow(devClock) ?? wallClock(new Date(), timeZone ?? 'Europe/Istanbul'));
        void AsyncStorage.setItem(storageKey(userId), JSON.stringify(fresh)).catch(() => undefined);
      })
      .catch(() => {
        // No connection or the server refused it: the stored copy or the earlier answer stays.
        if (current) setFailedLoad(true);
      });
    return () => {
      current = false;
    };
  }, [userId, now, focused, timeZone, attempt]); // a new zone (the phone's, session.tsx) can move the day

  const retry = useCallback(() => {
    setFailedLoad(false);
    setAttempt((n) => n + 1);
  }, []);

  // Something on screen is still the day: only a failed first load is a failure (board 128).
  return { today, failed: failedLoad && today === null, retry };
}
