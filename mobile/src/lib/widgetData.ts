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
  /** What was eaten today and the day's target (Today.eaten, Today.target). */
  eaten: number;
  target: number;
  /** What is left of the target (Today.left). */
  left: number;
  /** Null when every planned meal of the day is logged or past (Today.next). */
  next: WidgetNextMeal | null;
};

/** What the widget draws: the calories left and eaten, the eaten share of the target (0 to 1, for
 * the lock screen's bar) and the next meal, or none. */
export type WidgetData = { left: number; eaten: number; share: number; next: WidgetNextMeal | null };

/** The widget's content at `clock` ("HH:MM" on `date`): the calories left, and the next meal
 * while it is still open - rules.md keeps a meal open 120 minutes past its time, and the evening
 * snack (no time of its own) until it is logged. A summary of another day has no next meal. */
export function widgetData(today: DaySummary, clock: { date: string; time: string }): WidgetData {
  const next = today.next;
  const base = { left: today.left, eaten: today.eaten, share: Math.min(1, today.eaten / today.target) };
  if (next === null || clock.date !== today.date) return { ...base, next: null };
  // day.ts gives the evening snack an empty time: it has none of its own.
  const time = next.time === '' ? undefined : next.time;
  if (time !== undefined && minutesOf(clock.time) > minutesOf(time) + SLOT_OPEN_MINUTES) {
    return { ...base, next: null };
  }
  return { ...base, next: time === undefined ? { slot: next.slot, budget: next.budget } : { slot: next.slot, time, budget: next.budget } };
}

/** What the app writes for the native widget (targets/widget/): its texts translated and its
 * numbers formatted here, so the widget only places them (it has no translations of its own).
 * `left` is empty when there is nothing to show: signed out or without a plan, the widget shows
 * the app's name and opens the app. */
export type WidgetProps = {
  left: string;
  leftLabel: string;
  /** The lock-screen widgets: the calories eaten, the one-word labels, the two lines of the wide
   * one and the bar's share (0 to 1). */
  eaten: string;
  eatenShort: string;
  leftShort: string;
  eatenLine: string;
  leftLine: string;
  share: number;
  /** "Akşam yemeği 19:30"; empty without a next meal, as `budget`. */
  meal: string;
  budget: string;
  snap: string;
  name: string;
  /** Where a tap goes: Today, and the camera for "Tabağı çek" (board 66). */
  todayUrl: string;
  cameraUrl: string;
};

type Translate = (key: string, vars?: Record<string, string>) => string;

/** The widget's props from its content (null: nothing to show), through the app's translations
 * (`text`, the profile namespace) and number format. */
export function widgetProps(data: WidgetData | null, text: Translate, number: (n: number) => string, app: { name: string; scheme: string }): WidgetProps {
  const todayUrl = `${app.scheme}:///`;
  if (data === null) return { left: '', leftLabel: '', eaten: '', eatenShort: '', leftShort: '', eatenLine: '', leftLine: '', share: 0, meal: '', budget: '', snap: '', name: app.name, todayUrl, cameraUrl: todayUrl };
  const { next } = data;
  const meal = next ? text(`widget.meals.${next.slot}`) : '';
  return {
    left: number(data.left),
    leftLabel: text('widget.left'),
    eaten: number(data.eaten),
    eatenShort: text('widget.eatenShort'),
    leftShort: text('widget.leftShort'),
    eatenLine: text('widget.eatenLine', { kcal: number(data.eaten) }),
    leftLine: text('widget.leftLine', { kcal: number(data.left) }),
    share: data.share,
    meal: next ? (next.time ? text('widget.next', { meal, time: next.time }) : text('widget.nextNoTime', { meal })) : '',
    budget: next ? text('widget.budget', { kcal: number(next.budget) }) : '',
    snap: text('widget.snap'),
    name: app.name,
    todayUrl,
    cameraUrl: `${app.scheme}:///scan`,
  };
}
