// The pure parts of the subscription and guarantee screens (user story 7): the dates the trial
// screen promises (board 20), the stores' periods, and the inputs of rules.ts `guarantee` from the
// user's own rows (boards 110 to 115). Whether the paid features are open is not decided here but
// by the database (`subscription_access`, the function the server's guard uses). No imports, so
// `deno test` runs it as it is; purchases.ts reads the rows and passes in the parameters of rules.ts.

/** A calendar date, "2026-12-28". */
export type Iso = string;

export type SubscriptionStatus = 'none' | 'trial' | 'active' | 'expired';

/** The user's `subscriptions` row (data-model.md, 0007_guarantee). */
export type SubscriptionRow = {
  status: SubscriptionStatus;
  product: string | null;
  expires_at: string | null;
  cancelled: boolean;
  verified_at: string | null;
  started_at: string | null;
  first_amount: number | null;
  currency: string | null;
};

const DAY_MS = 86_400_000;
const dayNumber = (iso: Iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
export const addDays = (iso: Iso, days: number) => isoOf(dayNumber(iso) + days);
export const daysBetween = (from: Iso, to: Iso) => dayNumber(to) - dayNumber(from);

/** A store period: the trial's length or a plan's billing period. */
export type Period = { unit: 'day' | 'week' | 'month' | 'year'; count: number };

/** The date `period` after `iso`; a month after 31 January is the last day of February. */
export function addPeriod(iso: Iso, { unit, count }: Period): Iso {
  if (unit === 'day' || unit === 'week') return addDays(iso, unit === 'week' ? count * 7 : count);
  const [y, m, d] = [Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))];
  const months = m + (unit === 'year' ? count * 12 : count);
  const last = new Date(Date.UTC(y, months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** "P7D", "P1W", "P1M", "P1Y" (the stores' ISO 8601 periods); null for anything else. */
export function parsePeriod(iso: string | null): Period | null {
  const match = /^P(\d+)([DWMY])$/.exec(iso ?? '');
  if (!match) return null;
  const units = { D: 'day', W: 'week', M: 'month', Y: 'year' } as const;
  return { unit: units[match[2] as keyof typeof units], count: Number(match[1]) };
}

/** The trial-ending reminder comes this many days before the first charge (FR-083, board 20). */
export const REMINDER_DAYS_BEFORE = 2;

/** Board 20's three dates for a trial started on `today`: the reminder two days before the first
 * charge, and the first charge when the trial ends. `days` is the trial's length in days. */
export function trialDates(today: Iso, trial: Period): { reminder: Iso; firstCharge: Iso; days: number } {
  const firstCharge = addPeriod(today, trial);
  return { reminder: addDays(firstCharge, -REMINDER_DAYS_BEFORE), firstCharge, days: daysBetween(today, firstCharge) };
}

/** The rows `guaranteeInputs` reads, as the tables return them (row-level security: own rows). */
export type GuaranteeRows = {
  /** Day 1 of the guarantee: the local date of `subscriptions.started_at`. */
  startedOn: Iso;
  plans: readonly { start_date: Iso; created_at: string; deficit_kcal: number }[];
  weighIns: readonly { local_date: Iso; weight_kg: number }[];
  meals: readonly { local_date: Iso; slot: string }[];
  /** The planned meals of a day (rules.ts `PARAMS.plannedMeals.normal`). */
  planned: readonly string[];
};

/** What rules.ts `guarantee` takes besides the dates: the plan in force on `startedOn` (the latest
 * that started on or before it), the last weigh-in on or before it (the first one when none is),
 * each day's count of planned meals logged, and the weigh-ins in tenths of a kilogram. Null when
 * the user has no plan or no weigh-in, which sign-up always writes. */
export function guaranteeInputs({ startedOn, plans, weighIns, meals, planned }: GuaranteeRows) {
  const byStart = [...plans].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.created_at.localeCompare(b.created_at));
  const plan = byStart.filter((p) => p.start_date <= startedOn).at(-1) ?? byStart[0];
  const weights = [...weighIns]
    .sort((a, b) => a.local_date.localeCompare(b.local_date))
    .map((w) => ({ date: w.local_date, weightKg10: Math.round(w.weight_kg * 10) }));
  const start = weights.filter((w) => w.date <= startedOn).at(-1) ?? weights[0];
  if (!plan || !start) return null;

  const slots = new Map<Iso, Set<string>>();
  for (const m of meals) if (planned.includes(m.slot)) slots.set(m.local_date, (slots.get(m.local_date) ?? new Set()).add(m.slot));
  const loggedDays = [...slots].map(([date, logged]) => ({ date, plannedMeals: logged.size }));
  return { deficitKcal: plan.deficit_kcal, startKg10: start.weightKg10, loggedDays, weighIns: weights };
}
