// The pure parts of the subscription and guarantee screens (user story 7): the dates the trial
// screen promises (board 20), the stores' periods, and the user's rows in the shape of rules.ts
// `guaranteeStart` and `guarantee` (boards 110 to 115). Whether the paid features are open is not decided here but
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

/** What the store says of the buyer and a product's free trial: RevenueCat's eligibility check
 * (iOS), `unknown` where it cannot tell (always on Android), `none` when the product has no offer. */
export type Eligibility = 'eligible' | 'ineligible' | 'unknown' | 'none';

/** The trial the paywall may promise (FR-163, D71: nobody reads "free" and is charged at once): the
 * store's offer when the buyer is eligible. When eligibility is unknown (also a failed check) the
 * iPhone shows the no-trial version, as RevenueCat advises; on Android, where there is no check and
 * Google Play lists only the offers the buyer may take, the product data decides. */
export const trialFor = (eligibility: Eligibility, offered: Period | null, android: boolean): Period | null =>
  eligibility === 'eligible' || (eligibility === 'unknown' && android) ? offered : null;

/** Whether the subscription screen lists the result guarantee (board 62): when a claim exists; else
 * while its period or claim window runs (not `closed`), for someone with a running trial or
 * subscription or a first payment (a trial that ended unpaid has nothing to refund and no period);
 * with renewal off (board 104) only while the refund can be claimed. */
export function guaranteeRowShown(g: { status: string; claimed: boolean; running: boolean; paid: boolean; renewalOff: boolean }): boolean {
  if (g.claimed) return true;
  if (g.status === 'closed' || (!g.running && !g.paid)) return false;
  return !g.renewalOff || g.status === 'claimable';
}

/** The trial-ending reminder comes this many days before the first charge (FR-083, board 20). */
export const REMINDER_DAYS_BEFORE = 2;

/** Board 20's three dates for a trial started on `today`: the reminder two days before the first
 * charge, and the first charge when the trial ends. `days` is the trial's length in days. */
export function trialDates(today: Iso, trial: Period): { reminder: Iso; firstCharge: Iso; days: number } {
  const firstCharge = addPeriod(today, trial);
  return { reminder: addDays(firstCharge, -REMINDER_DAYS_BEFORE), firstCharge, days: daysBetween(today, firstCharge) };
}

/** The plans and weigh-ins as rules.ts `guaranteeStart` and `guarantee` take them (the server's
 * claim computes the same, D70): plans in the order they were created, weights in tenths of a
 * kilogram, from the rows of the tables (row-level security: the user's own). */
export function guaranteeRows(
  plans: readonly { start_date: Iso; created_at: string; deficit_kcal: number; start_weight_kg: number }[],
  weighIns: readonly { local_date: Iso; weight_kg: number }[],
) {
  return {
    plans: [...plans]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((p) => ({ startDate: p.start_date, startWeightKg10: Math.round(p.start_weight_kg * 10), deficitKcal: p.deficit_kcal })),
    weighIns: weighIns.map((w) => ({ date: w.local_date, weightKg10: Math.round(w.weight_kg * 10) })),
  };
}

/** The card's text under the plan: the amount is left out when it is not known (a trial row has no first_amount until the first paid event, and the plans may not have loaded). */
export const chargeTextKey = (state: 'trial' | 'active', price: string) =>
  `screen.${state}Text${price ? '' : 'NoPrice'}` as const;

/**
 * D160 (1), board 183: whether Today shows the card before a yearly renewal. From `days` days
 * before the renewal (`renewsOn`, the local date of expires_at) until that day, for an active
 * yearly subscription whose renewal is on, unless the user confirmed it (`confirmedOn`, the local
 * date of the newest granted `renewal` consent) in that window; last year's confirmation does not count.
 */
export function renewalCardDue(
  row: Pick<SubscriptionRow, 'status' | 'product' | 'cancelled'>,
  renewsOn: Iso | null,
  today: Iso,
  confirmedOn: Iso | null,
  days: number,
): boolean {
  if (row.status !== 'active' || row.product !== 'dilim_ai_yearly' || row.cancelled || !renewsOn) return false;
  const left = daysBetween(today, renewsOn);
  if (left < 0 || left > days) return false;
  return !(confirmedOn && daysBetween(confirmedOn, renewsOn) <= days);
}
