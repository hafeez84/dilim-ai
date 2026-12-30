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
  /** The macros eaten and their targets, in grams (Today.macros; board 185). */
  macros: { eaten: Grams; target: Grams };
};

/** day.ts's `Grams`, repeated because this file imports nothing. */
export type Grams = { protein: number; carbs: number; fat: number };

/** What the widget draws: the calories left and eaten, the eaten share of the target (0 to 1, for
 * the ring and the lock screen's bar), the next meal, or none, and the macros. `macros` is absent in
 * content kept on the phone from before board 185 (widget.ts's last write). */
export type WidgetData = {
  left: number;
  eaten: number;
  share: number;
  next: WidgetNextMeal | null;
  macros?: { eaten: Grams; target: Grams };
};

/** The widget's content at `clock` ("HH:MM" on `date`): the calories left, and the next meal
 * while it is still open - rules.md keeps a meal open 120 minutes past its time, and the evening
 * snack (no time of its own) until it is logged. A summary of another day has no next meal. */
export function widgetData(today: DaySummary, clock: { date: string; time: string }): WidgetData {
  const next = today.next;
  const base = { left: today.left, eaten: today.eaten, share: Math.min(1, today.eaten / today.target), macros: today.macros };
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
  /** The app's accent (D148): the widgets draw the pink look of board 181 when it is pink (D158). */
  accent: Accent;
  /** The pink look's playful line of the day (board 181); empty in the lime look and without
   * numbers. */
  line: string;
  /** Board 185: protein, carbs and fat, each named, with "78 / 140 g" and its bar's share (0 to 1);
   * empty without numbers. */
  macros: WidgetMacro[];
  /** The ring's step on Android, 0 to RING_STEPS: the drawable `widget_ring_<accent>_<step>`
   * (targets/widget/rings/). Rounded down, so the ring never shows more than was eaten, but at
   * least the first step once anything is. */
  ring: number;
  /** The signed-out widget's line and its call to action (board 185); empty in the widget's
   * first layout, which has no translations. */
  emptyLine: string;
  signIn: string;
};

export type WidgetMacro = { name: string; amount: string; share: number };

/** How many steps the Android ring has (41 images per look, 0 to 40). */
export const RING_STEPS = 40;

/** tokens.ts's `Accent`, repeated because this file imports nothing. */
export type Accent = 'lime' | 'pink';

/** How many playful lines profile.json has (`widget.line0` to `widget.line4`). */
const LINES = 5;

/** The key of the day's line (profile.json): the same all day, the next one the next day ("2026-12-28", days since 1970). */
export const widgetLine = (date: string) => `widget.line${(Date.parse(`${date}T00:00:00Z`) / 86_400_000) % LINES}`;

type Translate = (key: string, vars?: Record<string, string>) => string;

/** The widget's props from its content (null: nothing to show), through the app's translations
 * (`text`, the profile namespace) and number format, in the app's accent; `look.date` is the
 * user's local date, which picks the pink look's line. */
export function widgetProps(
  data: WidgetData | null,
  text: Translate,
  number: (n: number) => string,
  app: { name: string; scheme: string },
  look: { accent: Accent; date: string } = { accent: 'lime', date: '' },
): WidgetProps {
  const todayUrl = `${app.scheme}:///`;
  const { accent } = look;
  if (data === null) {
    const emptyLine = text('widget.emptyLine');
    const signIn = text('widget.signIn');
    return { left: '', leftLabel: '', eaten: '', eatenShort: '', leftShort: '', eatenLine: '', leftLine: '', share: 0, meal: '', budget: '', snap: '', name: app.name, todayUrl, cameraUrl: todayUrl, accent, line: '', macros: [], ring: 0, emptyLine, signIn };
  }
  const { next, macros } = data;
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
    accent,
    line: accent === 'pink' ? text(widgetLine(look.date)) : '',
    macros: macros
      ? (['protein', 'carbs', 'fat'] as const).map((key) => ({
          name: text(`widget.${key}`),
          // "78 / 140 g": the same in every language of the app, so not a translation.
          amount: `${number(macros.eaten[key])} / ${number(macros.target[key])} g`,
          share: macros.target[key] > 0 ? Math.min(1, macros.eaten[key] / macros.target[key]) : 0,
        }))
      : [],
    ring: data.share === 0 ? 0 : Math.max(1, Math.floor(data.share * RING_STEPS)),
    emptyLine: '',
    signIn: '',
  };
}
