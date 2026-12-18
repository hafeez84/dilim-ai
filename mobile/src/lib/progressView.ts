// The pure parts of the progress screens: the weight chart of board 34, the weigh-in's checks
// (boards 35 and 94), the week of board 37 and the rule of the store's rating request (FR-177).
// No imports, so `deno test` runs it as it is; progress.ts reads the data and asks rules.ts for
// every plan figure (planLine, aheadKg, weighInOptions), which it passes in here.

/** A calendar date, "2026-12-28". */
export type Iso = string;
/** A weight on a day, in tenths of a kilogram: rules.ts's WeighIn. */
export type Point = { date: Iso; weightKg10: number };

const DAY_MS = 86_400_000;
const dayNumber = (iso: Iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const fromDayNumber = (n: number): Iso => new Date(n * DAY_MS).toISOString().slice(0, 10);

// rules.ts's addDays and daysBetween, repeated because this file imports nothing.
const shiftDate = (iso: Iso, days: number): Iso => fromDayNumber(dayNumber(iso) + days);
const daysFrom = (from: Iso, to: Iso) => dayNumber(to) - dayNumber(from);

const latestOnOrBefore = (history: readonly Point[], date: Iso) =>
  history.reduce<Point | undefined>((found, w) => (w.date <= date && (!found || w.date > found.date) ? w : found), undefined);

/** The weigh-in "last week" means (boards 35, 94: 90,9 on 28 December against 91,5 on the 21st):
 * the latest one at least seven days before. */
export const lastWeek = (history: readonly Point[], onDate: Iso) => latestOnOrBefore(history, shiftDate(onDate, -7));

/** A change of more than 5 kg since the last weigh-in on an earlier day is confirmed first (spec.md,
 * edge cases; board 94). A weigh-in of the same day is the one being replaced. */
export const CONFIRM_KG10 = 50;
export function needsConfirmation(history: readonly Point[], onDate: Iso, kg10: number): boolean {
  const previous = latestOnOrBefore(history, shiftDate(onDate, -1));
  return previous !== undefined && Math.abs(kg10 - previous.weightKg10) > CONFIRM_KG10;
}

// --------------------------------------------------------------------------------- the chart

/** A stretch of the plan's dashed line. */
export type Segment = { from: Point; to: Point };

/**
 * The plan line over the chart's days: each plan from its start to the next plan's start (or the
 * last day), so a change of pace starts a new stretch. `plans` are in the order they were made;
 * `line` is rules.ts's planLine in tenths. A plan replaced on the day it started draws nothing.
 */
export function planSegments<P extends { startDate: Iso }>(plans: readonly P[], first: Iso, last: Iso, line: (plan: P, date: Iso) => number): Segment[] {
  const segments: Segment[] = [];
  plans.forEach((plan, i) => {
    const from = plan.startDate > first ? plan.startDate : first;
    const next = plans[i + 1]?.startDate ?? last;
    const to = next < last ? next : last;
    if (to > from) segments.push({ from: { date: from, weightKg10: line(plan, from) }, to: { date: to, weightKg10: line(plan, to) } });
  });
  return segments;
}

/** Board 34's drawing area in the units of its viewBox (318 × 150): the first day at x 36, the last
 * at 306; the highest weight at y 25, the lowest at 107.5 (92,0 and 90,9 kg there). */
export const BOX = { width: 318, height: 150, left: 36, right: 306, top: 25, bottom: 107.5 } as const;
/** Grid steps in tenths: the smallest that draws at most two lines (91 and 92 on the board). */
const GRID_STEPS = [5, 10, 20, 50, 100];

export type Chart = {
  weights: { x: number; y: number }[];
  plan: { x1: number; y1: number; x2: number; y2: number }[];
  /** Horizontal lines with their weight in tenths. */
  grid: { y: number; kg10: number }[];
  first: Iso;
  last: Iso;
};

/** Positions for the weigh-ins (oldest first, at least one) and the plan's stretches. The weights
 * may be tenths of a kilogram or of a pound (the screen converts them first, FR-092): the grid
 * falls on round numbers of whichever unit it is given. */
export function chart(weights: readonly Point[], plan: readonly Segment[]): Chart {
  const first = weights[0]?.date ?? '';
  const last = weights[weights.length - 1]?.date ?? first;
  const values = [...weights.map((w) => w.weightKg10), ...plan.flatMap((s) => [s.from.weightKg10, s.to.weightKg10])];
  let hi = Math.max(...values);
  let lo = Math.min(...values);
  if (hi === lo) [hi, lo] = [hi + 5, lo - 5];
  const span = Math.max(1, daysFrom(first, last));
  const x = (date: Iso) => BOX.left + (daysFrom(first, date) / span) * (BOX.right - BOX.left);
  const y = (kg10: number) => BOX.top + ((hi - kg10) / (hi - lo)) * (BOX.bottom - BOX.top);
  const lines = (step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
    return out;
  };
  const step = GRID_STEPS.find((s) => lines(s).length <= 2) ?? GRID_STEPS[GRID_STEPS.length - 1] ?? 100;
  return {
    weights: weights.map((w) => ({ x: x(w.date), y: y(w.weightKg10) })),
    plan: plan.map((s) => ({ x1: x(s.from.date), y1: y(s.from.weightKg10), x2: x(s.to.date), y2: y(s.to.weightKg10) })),
    grid: lines(step).map((kg10) => ({ y: y(kg10), kg10 })),
    first,
    last,
  };
}

// ------------------------------------------------------------------------------- the week

/** Monday to Sunday of the week of `today` (board 37; `monday` is rules.ts's mondayOf): whether a
 * meal was logged, and whether the day is still to come. */
export function weekDots(monday: Iso, today: Iso, logged: readonly Iso[]): { date: Iso; logged: boolean; future: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(monday, i);
    return { date, logged: logged.includes(date), future: date > today };
  });
}

// ------------------------------------------------------------------- the rating request

/**
 * FR-177: the store's rating request at most once in `intervalDays` (PARAMS.ratingIntervalDays),
 * only on a weekly review that shows progress, never before the first one (the caller has a
 * stored review in hand). Progress is a weight change towards the goal: down while losing, up
 * while gaining; a review without a change (fewer than two weigh-ins) or a plan that keeps the
 * weight never asks.
 */
export function ratingDue(input: { promptedAt: string | null; now: Date; weightChangeKg: number | null; deficitKcal: number; intervalDays: number }): boolean {
  const { promptedAt, now, weightChangeKg, deficitKcal, intervalDays } = input;
  if (weightChangeKg === null || deficitKcal === 0) return false;
  const progress = deficitKcal > 0 ? weightChangeKg < 0 : weightChangeKg > 0;
  if (!progress) return false;
  return promptedAt === null || now.getTime() - new Date(promptedAt).getTime() >= intervalDays * DAY_MS;
}
