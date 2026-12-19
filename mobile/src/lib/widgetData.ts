// Story 13, FR-140, board 66: what the home-screen widget shows, from Today's summary and the
// clock. Pure and with no imports, so `deno test` runs it as it is; every number is Today's
// (day.ts), which is the database's or rules.ts's, and none is computed here.

/** rules.ts's PARAMS.slotOpenMinutes, repeated because this file imports nothing (as
 * progressView.ts repeats rules.ts's date helpers). Pinned by the test against the shared rules. */
const SLOT_OPEN_MINUTES = 120;

/** Minutes after midnight of "HH:MM" (rules.ts's `minutesOf`). */
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** One meal of the widget: the next meal of the day (day.ts `next`). */
export type WidgetNextMeal = { slot: string; time?: string; budget: number };

/** The part of Today's summary (day.ts `Today`) the widget reads. */
export type DaySummary = {
  /** The user's local date ("2026-12-28"). */
  date: string;
  /** What is left of the target (Today.left). */
  left: number;
  /** Null when every planned meal of the day is logged or past (Today.next). */
  next: WidgetNextMeal | null;
};

/** What the widget draws: the calories left and the next meal, or none. */
export type WidgetData = { left: number; next: WidgetNextMeal | null };

/** The widget's content at `clock` ("HH:MM" on `date`): the calories left, and the next meal
 * while it is still open - rules.md keeps a meal open 120 minutes past its time, and the evening
 * snack (no time of its own) until it is logged. A summary of another day has no next meal. */
export function widgetData(today: DaySummary, clock: { date: string; time: string }): WidgetData {
  const next = today.next;
  if (next === null || clock.date !== today.date) return { left: today.left, next: null };
  // day.ts gives the evening snack an empty time: it has none of its own.
  const time = next.time === '' ? undefined : next.time;
  if (time !== undefined && minutesOf(clock.time) > minutesOf(time) + SLOT_OPEN_MINUTES) {
    return { left: today.left, next: null };
  }
  return { left: today.left, next: time === undefined ? { slot: next.slot, budget: next.budget } : { slot: next.slot, time, budget: next.budget } };
}
