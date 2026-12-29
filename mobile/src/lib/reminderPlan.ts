// Which local reminders are due (FR-040), as plain data on the phone's clock; notifications.ts
// hands them to the phone. In Ramadan mode (FR-110, D78) the meal reminders move to sahur, iftar and
// the evening snack and nothing reminds of a meal or water during the fast. No imports, so
// `deno test` runs it as it is.

export type ReminderKind = 'pre_meal' | 'missed_meal' | 'weigh_in' | 'evening' | 'water';
/** profiles.reminders (data-model.md): one switch per reminder; `move` (D146, movePlan.ts) is
 * absent on rows written before it and then reads as off. */
export type Reminders = Record<ReminderKind, boolean> & { move?: boolean };
export type TimedSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
/** The meals of the fasting day (ramadanView.ts). */
export type RamadanSlot = 'sahur' | 'iftar' | 'evening_snack';
/** profiles.meal_times: "HH:MM" per meal. */
export type MealTimes = Record<TimedSlot, string>;

/** `daily` repeats every day, `weekly` on `weekday` (1 is Sunday, as the phone counts), `once` on `date`. */
export type Trigger =
  | { repeat: 'daily'; time: string }
  | { repeat: 'weekly'; weekday: number; time: string }
  | { repeat: 'once'; date: string; time: string };

export type Reminder = { id: string; kind: ReminderKind; slot?: TimedSlot | RamadanSlot; trigger: Trigger };

// FR-040; board 58 states the same values through these constants.
export const PRE_MEAL_MINUTES = 15;
export const MISSED_MEAL_MINUTES = 30;
export const WEIGH_IN = { weekday: 2, time: '08:00' } as const; // Monday
export const EVENING_TIME = '21:30';
export const WATER_EVERY_HOURS = 2;
/** D78: in Ramadan mode water reminders fall between iftar and the end of the day.
 * ponytail: the end of the day is a fixed 23:00; make it the user's own when someone asks. */
export const RAMADAN_WATER_UNTIL = '23:00';
/** FR-161: the meal times until the user sets them (the column's default). */
export const DEFAULT_MEAL_TIMES: MealTimes = { breakfast: '08:00', lunch: '13:00', snack: '16:30', dinner: '19:30' };

/** Missed-meal questions are single notifications, one per meal and day, scheduled this many days
 * ahead; the app schedules again whenever it starts. With everything on that is about 40 pending
 * notifications (at most 45), under the 64 iOS keeps. */
export const DAYS_AHEAD = 7;
const SLOTS: readonly TimedSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const DAY = 24 * 60;

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** "19:30" moved by -15 minutes → "19:15"; `days` says whether it crossed midnight. */
export function shiftTime(time: string, minutes: number): { time: string; days: number } {
  const total = toMinutes(time) + minutes;
  const days = Math.floor(total / DAY);
  return { time: toTime(total - days * DAY), days };
}

/** "2026-12-28" plus 1 → "2026-12-29", on the calendar only (UTC, no time zone involved). */
function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}

type PlanInput = {
  reminders: Reminders;
  mealTimes: MealTimes;
  /** The phone's date and time now. */
  today: string;
  now: string;
  /** Slots with a meal logged today. */
  loggedToday: readonly string[];
  /** Ramadan mode: today and the next days in order, each with its meal times (rules.ts
   * `ramadanMealTimes` of the city's imsak and iftar), or null on a day without the city's times. */
  ramadan?: readonly { date: string; times: Record<RamadanSlot, string> | null }[];
};

const RAMADAN_SLOTS: readonly RamadanSlot[] = ['sahur', 'iftar', 'evening_snack'];

/** In Ramadan mode (D78) the meals are sahur, iftar and the evening snack at each day's own times,
 * so their reminders are single notifications too; water falls only between today's iftar and
 * RAMADAN_WATER_UNTIL. No breakfast, lunch, snack or dinner, nothing else in the fast but iftar's
 * own reminder, and no meal or water reminder on a day without the city's times. */
export function reminderPlan({ reminders, mealTimes, today, now, loggedToday, ramadan }: PlanInput): Reminder[] {
  const days: readonly { date: string; times: Partial<Record<TimedSlot | RamadanSlot, string>> | null }[] =
    ramadan ?? Array.from({ length: DAYS_AHEAD }, (_, day) => ({ date: addDays(today, day), times: mealTimes }));
  const slots = ramadan ? RAMADAN_SLOTS : SLOTS;
  /** One notification per meal and day at its time moved by `minutes`; none for a time already
   * past or for a meal logged today. */
  const single = (kind: 'pre_meal' | 'missed_meal', minutes: number): Reminder[] =>
    days.flatMap(({ date, times }, day) =>
      slots.flatMap((slot): Reminder[] => {
        const time = times?.[slot];
        if (time === undefined) return [];
        const at = shiftTime(time, minutes);
        const due = day * DAY + at.days * DAY + toMinutes(at.time) > toMinutes(now);
        if (!due || (day === 0 && loggedToday.includes(slot))) return [];
        return [{ id: `${kind}:${slot}:${date}`, kind, slot, trigger: { repeat: 'once', date: addDays(date, at.days), time: at.time } }];
      }),
    );

  const plan: Reminder[] = [];
  if (reminders.pre_meal) {
    if (ramadan) plan.push(...single('pre_meal', -PRE_MEAL_MINUTES));
    else for (const slot of SLOTS) {
      plan.push({ id: `pre_meal:${slot}`, kind: 'pre_meal', slot, trigger: { repeat: 'daily', time: shiftTime(mealTimes[slot], -PRE_MEAL_MINUTES).time } });
    }
  }
  if (reminders.missed_meal) plan.push(...single('missed_meal', MISSED_MEAL_MINUTES));
  if (reminders.weigh_in) plan.push({ id: 'weigh_in', kind: 'weigh_in', trigger: { repeat: 'weekly', ...WEIGH_IN } });
  if (reminders.evening) plan.push({ id: 'evening', kind: 'evening', trigger: { repeat: 'daily', time: EVENING_TIME } });
  if (reminders.water) {
    // ponytail: "during the day" read as from breakfast until dinner; in Ramadan mode from today's iftar.
    const [from, until] = ramadan ? [ramadan[0]?.times?.iftar, RAMADAN_WATER_UNTIL] : [mealTimes.breakfast, mealTimes.dinner];
    for (let at = from === undefined ? Infinity : toMinutes(from) + WATER_EVERY_HOURS * 60; at <= toMinutes(until); at += WATER_EVERY_HOURS * 60) {
      plan.push({ id: `water:${toTime(at)}`, kind: 'water', trigger: { repeat: 'daily', time: toTime(at) } });
    }
  }
  return plan;
}
