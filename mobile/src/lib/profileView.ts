// The pure parts of the profile and privacy screens (boards 55 to 57, 59, 64): the age on the
// profile card, the current consents, the subscription's line, and the steppers of the nutrition
// goals. No imports, so `deno test` runs it as it is; profile.ts reads and writes the data, and
// the server (plan-update) decides every plan figure.

/** A calendar date, "2026-12-28". */
export type Iso = string;

/** Whole years on `today` (board 55: "30 yaş"). */
export function ageOn(birthDate: Iso, today: Iso): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

export type ConsentKind = 'terms' | 'health_data' | 'marketing';
export type ConsentRow = { kind: ConsentKind; granted: boolean; created_at: string };

/** data-model.md, consents: append-only, the newest row of each kind is the current state; a kind
 * without a row is not granted. */
export function currentConsents(rows: readonly ConsentRow[]): Record<ConsentKind, boolean> {
  const newest = new Map<ConsentKind, ConsentRow>();
  for (const row of rows) {
    const seen = newest.get(row.kind);
    if (!seen || row.created_at > seen.created_at) newest.set(row.kind, row);
  }
  return {
    terms: newest.get('terms')?.granted ?? false,
    health_data: newest.get('health_data')?.granted ?? false,
    marketing: newest.get('marketing')?.granted ?? false,
  };
}

export type SubscriptionRow = { status: 'none' | 'trial' | 'active' | 'expired'; product: string | null; expires_at: string | null; cancelled: boolean };
/** What the profile's "Abonelik" row says (board 55: "Ücretsiz deneme"); `none` shows a chevron. */
export type SubscriptionLine = 'trial' | 'yearly' | 'monthly' | 'cancelled' | 'none';

/** api.md: a subscription counts until `expires_at`, also when cancelled. A product named neither
 * yearly nor monthly counts as yearly, the plan the boards show. */
export function subscriptionLine(row: SubscriptionRow | null, now: Date): SubscriptionLine {
  if (!row || (row.status !== 'trial' && row.status !== 'active')) return 'none';
  if (row.expires_at !== null && Date.parse(row.expires_at) <= now.getTime()) return 'none';
  if (row.cancelled) return 'cancelled';
  if (row.status === 'trial') return 'trial';
  return /month/i.test(row.product ?? '') ? 'monthly' : 'yearly';
}

/** FR-168, board 79: deleting the account does not stop a subscription that still renews (a trial
 * or a paid period with renewal on, also in the grace period), so the dialog warns and offers to
 * cancel first. `access` is `subscription_access()`. */
export function renewsAfterDeletion(access: 'active' | 'grace' | 'claimed' | 'none', row: SubscriptionRow | null): boolean {
  return (access === 'active' || access === 'grace') && row !== null && !row.cancelled && (row.status === 'trial' || row.status === 'active');
}

/** Board 57: the steps of its buttons ("Kaloriyi 50 azalt"; macros by 5 g, as `macros` rounds). */
export const KCAL_STEP = 50;
export const MACRO_STEP = 5;

export type Targets = { kcal: number; protein: number; carbs: number; fat: number };

/** One step of a stepper on board 57. Calories never go under `floorKcal` (the minimum intake, the
 * board's safety line); grams never under 0. `atFloor` tells the screen the step was refused. */
export function stepTarget(t: Targets, key: keyof Targets, direction: 1 | -1, floorKcal: number): { targets: Targets; atFloor: boolean } {
  const step = key === 'kcal' ? KCAL_STEP : MACRO_STEP;
  const floor = key === 'kcal' ? floorKcal : 0;
  const wanted = t[key] + direction * step;
  if (wanted < floor) return { targets: t, atFloor: true };
  return { targets: { ...t, [key]: wanted }, atFloor: false };
}

export const sameTargets = (a: Targets, b: Targets) => a.kcal === b.kcal && a.protein === b.protein && a.carbs === b.carbs && a.fat === b.fat;
