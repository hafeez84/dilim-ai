// When the move reminder of D146 goes off, as plain data on the phone's clock: during waking hours
// (the first to the last meal time of the user's plan), never within 30 minutes of a meal, once the
// last two hours had almost no steps; at most two a day, at least two hours apart. notifications.ts
// schedules the times as local notifications and plans again whenever the app runs. No imports,
// so `deno test` runs it as it is.

/** Fewer steps than this in the last two hours count as sitting still. About two and a half
 * minutes of walking: steps around the kitchen or to the door stay under it, a short walk does not.
 * ponytail: one fixed number; make it per person if users with a watch report false alarms. */
export const MOVE_STEP_THRESHOLD = 250;
/** "After about two hours with almost no steps" (D146); also the least gap between two reminders. */
export const MOVE_WINDOW_MINUTES = 120;
/** No reminder this close to a meal time, before or after. */
export const MOVE_MEAL_MARGIN_MINUTES = 30;
export const MOVE_MAX_PER_DAY = 2;

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

type MoveInput = {
  /** Today's meal times, "HH:MM", in any order. */
  mealTimes: readonly string[];
  /** The phone's time now, "HH:MM". */
  now: string;
  /** Steps in the last MOVE_WINDOW_MINUTES; null when they could not be read. */
  steps: number | null;
  /** Today's move reminders that have already gone off, "HH:MM". */
  sentToday: readonly string[];
};

/**
 * The times of today's remaining move reminders. After movement (or when steps cannot be read) the
 * first is two hours from now: if the user sits from now on, that is when two still hours are
 * over. Without movement the two hours are already over, so the first is the next allowed minute.
 * Each next one is two hours after the one before, which the app moves again if it runs in between.
 */
export function moveReminderTimes({ mealTimes, now, steps, sentToday }: MoveInput): string[] {
  const meals = mealTimes.map(toMinutes);
  if (meals.length === 0) return [];
  const first = Math.min(...meals) + MOVE_WINDOW_MINUTES; // two waking hours must lie behind it
  const last = Math.max(...meals);
  const allowed = (t: number) => t >= first && t <= last && meals.every((m) => Math.abs(t - m) >= MOVE_MEAL_MARGIN_MINUTES);

  const moved = steps === null || steps >= MOVE_STEP_THRESHOLD;
  const sent = sentToday.map(toMinutes);
  let from = Math.max(toMinutes(now) + (moved ? MOVE_WINDOW_MINUTES : 1), ...sent.map((s) => s + MOVE_WINDOW_MINUTES));
  const times: string[] = [];
  for (let t = from; t <= last && sent.length + times.length < MOVE_MAX_PER_DAY; t++) {
    if (t < from || !allowed(t)) continue;
    times.push(toTime(t));
    from = t + MOVE_WINDOW_MINUTES;
  }
  return times;
}
