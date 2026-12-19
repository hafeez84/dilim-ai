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
  if (lastSync === null) return { from: earliest, to: today };
  const next = addDays(lastSync, 1);
  const from = next < earliest ? earliest : next;
  // Already synced today: re-read today so step counts stay current.
  if (from > today) return { from: today, to: today };
  return { from, to: today };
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
