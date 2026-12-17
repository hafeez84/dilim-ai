// Which local reminders are due (FR-040), as plain data on the phone's clock; notifications.ts
// hands them to the phone. No imports, so `deno test` runs it as it is.

export type ReminderKind = 'pre_meal' | 'missed_meal' | 'weigh_in' | 'evening' | 'water';
/** profiles.reminders (data-model.md): one switch per reminder. */
export type Reminders = Record<ReminderKind, boolean>;
export type TimedSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
/** profiles.meal_times: "HH:MM" per meal. */
export type MealTimes = Record<TimedSlot, string>;

/** `daily` repeats every day, `weekly` on `weekday` (1 is Sunday, as the phone counts), `once` on `date`. */
export type Trigger =
  | { repeat: 'daily'; time: string }
  | { repeat: 'weekly'; weekday: number; time: string }
  | { repeat: 'once'; date: string; time: string };

export type Reminder = { id: string; kind: ReminderKind; slot?: TimedSlot; trigger: Trigger };

// FR-040; board 58 states the same values through these constants.
export const PRE_MEAL_MINUTES = 15;
export const MISSED_MEAL_MINUTES = 30;
export const WEIGH_IN = { weekday: 2, time: '08:00' } as const; // Monday
export const EVENING_TIME = '21:30';
export const WATER_EVERY_HOURS = 2;
/** FR-161: the meal times until the user sets them (the column's default). */
export const DEFAULT_MEAL_TIMES: MealTimes = { breakfast: '08:00', lunch: '13:00', snack: '16:30', dinner: '19:30' };

/** Missed-meal questions are single notifications, one per meal and day, scheduled this many days
 * ahead; the app schedules again whenever it starts. With everything on that is about 40 pending
 * notifications (at most 45), under the 64 iOS keeps. */
const DAYS_AHEAD = 7;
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
};

export function reminderPlan({ reminders, mealTimes, today, now, loggedToday }: PlanInput): Reminder[] {
  const plan: Reminder[] = [];
  if (reminders.pre_meal) {
    for (const slot of SLOTS) {
      plan.push({ id: `pre_meal:${slot}`, kind: 'pre_meal', slot, trigger: { repeat: 'daily', time: shiftTime(mealTimes[slot], -PRE_MEAL_MINUTES).time } });
    }
  }
  if (reminders.missed_meal) {
    for (let day = 0; day < DAYS_AHEAD; day++) {
      const date = addDays(today, day);
      for (const slot of SLOTS) {
        const at = shiftTime(mealTimes[slot], MISSED_MEAL_MINUTES);
        const due = day * DAY + at.days * DAY + toMinutes(at.time) > toMinutes(now);
        if (!due || (day === 0 && loggedToday.includes(slot))) continue;
        plan.push({ id: `missed_meal:${slot}:${date}`, kind: 'missed_meal', slot, trigger: { repeat: 'once', date: addDays(date, at.days), time: at.time } });
      }
    }
  }
  if (reminders.weigh_in) plan.push({ id: 'weigh_in', kind: 'weigh_in', trigger: { repeat: 'weekly', ...WEIGH_IN } });
  if (reminders.evening) plan.push({ id: 'evening', kind: 'evening', trigger: { repeat: 'daily', time: EVENING_TIME } });
  if (reminders.water) {
    // ponytail: "during the day" read as from breakfast until dinner; Ramadan mode silences it (T146).
    const dinner = toMinutes(mealTimes.dinner);
    for (let at = toMinutes(mealTimes.breakfast) + WATER_EVERY_HOURS * 60; at <= dinner; at += WATER_EVERY_HOURS * 60) {
      plan.push({ id: `water:${toTime(at)}`, kind: 'water', trigger: { repeat: 'daily', time: toTime(at) } });
    }
  }
  return plan;
}
