// Pure health-sync planning (no React Native, no Supabase). The app reads from the provider and
// writes the rows this module picks; tests run with `deno test`.

export type HealthDay = { date: string; steps: number; exerciseMinutes: number };
export type HealthWeight = { date: string; weightKg: number };
export type HealthRead = { days: HealthDay[]; weights: HealthWeight[] };

export type ActivityRow = { local_date: string; steps: number; exercise_minutes: number };
export type WeighInRow = { local_date: string; weight_kg: number; source: 'health' };

/**
 * A stored "YYYY-MM-DD" as a calendar date, or null: the check of format.ts's parseDate without
 * its throw (that one is not exported). A value that is not a real date counts as never synced.
 */
export function isoDate(value: string | null): string | null {
  if (value === null) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year = '', month = '', day = ''] = match.slice(1);
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day) ? value : null;
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) =>
  Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const addDays = (iso: string, days: number) => isoOf(dayNumber(iso) + days);

/**
 * The range of days to read from the provider: since the last sync, capped to the last 7 days
 * (including today). `lastSync` is the last day that was synced, or null when never synced.
 */
export function syncRange(today: string, lastSync: string | null): { from: string; to: string } {
  const earliest = addDays(today, -6);
  if (lastSync === null || lastSync < earliest) return { from: earliest, to: today };
  // The last synced day is read again: steps taken after that sync still count.
  if (lastSync > today) return { from: today, to: today };
  return { from: lastSync, to: today };
}

/** Midnight of a calendar day on the phone's clock. */
export const phoneMidnight = (date: string) =>
  new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const pad = (n: number) => String(n).padStart(2, '0');
/** The calendar day of a moment on the phone's clock. */
export const phoneDay = (at: Date) => `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
/** [midnight of `from`, midnight after `to`) on the phone's clock: the moments a provider reads. */
export function phoneSpan(from: string, to: string): { start: Date; end: Date } {
  const end = phoneMidnight(to);
  end.setDate(end.getDate() + 1);
  return { start: phoneMidnight(from), end };
}

/** What the phone's health store returns, before it becomes days (the providers fill this). */
export type HealthRecords = {
  /** Step totals per bucket (a day or a sample); the bucket counts on the day it starts. */
  steps: { start: Date; steps: number }[];
  /** Workouts: the active seconds count on the day the workout starts. */
  workouts: { start: Date; seconds: number }[];
  /** Weight readings in kilograms. */
  weights: { at: Date; kg: number }[];
};

// weigh_ins.weight_kg is numeric(4,1) between 30.0 and 300.0; activity_days.exercise_minutes is
// at most 1,440 (0001_core.sql, 0006_logging.sql).
const MIN_KG = 30;
const MAX_KG = 300;
const DAY_MINUTES = 1440;

/**
 * Turns the health store's records into days in [from, to]: steps summed and minutes of workouts
 * per calendar day, one weight per day (the latest reading). `dateOf` gives a moment's calendar day
 * on the phone. Days with neither steps nor minutes, and weights the database would refuse, are left out.
 */
export function healthReadFrom(
  records: HealthRecords,
  from: string,
  to: string,
  dateOf: (at: Date) => string,
): HealthRead {
  const inRange = (date: string) => date >= from && date <= to;
  const steps = new Map<string, number>();
  const seconds = new Map<string, number>();
  for (const s of records.steps) {
    const date = dateOf(s.start);
    if (inRange(date)) steps.set(date, (steps.get(date) ?? 0) + s.steps);
  }
  for (const w of records.workouts) {
    const date = dateOf(w.start);
    if (inRange(date)) seconds.set(date, (seconds.get(date) ?? 0) + w.seconds);
  }
  const days = [...new Set([...steps.keys(), ...seconds.keys()])]
    .sort()
    .map((date) => ({
      date,
      steps: Math.round(steps.get(date) ?? 0),
      exerciseMinutes: Math.min(DAY_MINUTES, Math.round((seconds.get(date) ?? 0) / 60)),
    }))
    .filter((d) => d.steps > 0 || d.exerciseMinutes > 0);

  const latest = new Map<string, { at: Date; kg: number }>();
  for (const w of records.weights) {
    const date = dateOf(w.at);
    const seen = latest.get(date);
    if (inRange(date) && (!seen || w.at > seen.at)) latest.set(date, w);
  }
  const weights = [...latest.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, w]) => ({ date, weightKg: Math.round(w.kg * 10) / 10 }))
    .filter((w) => w.weightKg >= MIN_KG && w.weightKg <= MAX_KG);

  return { days, weights };
}

/**
 * Turns a provider read into the rows to write. Activity is upserted per day. A health weigh-in is
 * written only when that day has no existing weigh-in at all (never a second row for a day that
 * already has one from the user's own hand, and never a duplicate of a reading already written).
 */
export function healthRowsToWrite(
  read: HealthRead,
  existingWeighInDates: ReadonlySet<string>,
): { activityDays: ActivityRow[]; weighIns: WeighInRow[] } {
  const activityDays: ActivityRow[] = read.days.map((d) => ({
    local_date: d.date,
    steps: d.steps,
    exercise_minutes: d.exerciseMinutes,
  }));
  const weighIns: WeighInRow[] = read.weights
    .filter((w) => !existingWeighInDates.has(w.date))
    .map((w) => ({ local_date: w.date, weight_kg: w.weightKg, source: 'health' as const }));
  return { activityDays, weighIns };
}
