// The pure parts of the profile and privacy screens (boards 55 to 57, 59, 64): the profile's rows, the
// age on the profile card, the current consents, the subscription's line, and the steppers of the nutrition
// goals. No imports, so `deno test` runs it as it is; profile.ts reads and writes the data, and
// the server (plan-update) decides every plan figure.

/** A calendar date, "2026-12-28". */
export type Iso = string;

/** Board 55's rows by section, in order (D139): the rows of the plan a user changes first, weight
 * history and badges only on Progress (boards 38 and 37), the widgets under "Uygulama". */
export const PROFILE_ROWS = {
  plan: ['target', 'pace', 'goals', 'mealTimes', 'exclusions', 'ramadan'],
  tracking: ['reminders', 'health', 'groups'],
  app: ['theme', 'preferences', 'language', 'widgets'],
  account: ['subscription', 'invite', 'support', 'privacy'],
} as const;
export type ProfileSection = keyof typeof PROFILE_ROWS;
export type ProfileRow = (typeof PROFILE_ROWS)[ProfileSection][number];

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

/** What plan-update accepts for a hand-set plan (D68): calories between the floor and 550 kcal over
 * the need, no macro worth more than the day's calories, and protein up to `proteinMax(kcal)` (the
 * plan's own with heart or kidney disease, D54; no limit otherwise). */
export type Limits = { kcalMin: number; kcalMax: number; proteinMax: (kcal: number) => number };

export const withinLimits = (t: Targets, l: Limits) =>
  t.kcal >= l.kcalMin &&
  t.kcal <= l.kcalMax &&
  Math.min(t.protein, t.carbs, t.fat) >= 0 &&
  Math.max(4 * t.protein, 4 * t.carbs, 9 * t.fat) <= t.kcal &&
  t.protein <= l.proteinMax(t.kcal);

/** One step of a stepper on board 57, not taken when it would leave the limits; `refused` tells the
 * screen so (the safety line turns amber when it was the calories going down). */
export function stepTarget(t: Targets, key: keyof Targets, direction: 1 | -1, limits: Limits): { targets: Targets; refused: boolean } {
  const next = { ...t, [key]: t[key] + direction * (key === 'kcal' ? KCAL_STEP : MACRO_STEP) };
  return withinLimits(next, limits) ? { targets: next, refused: false } : { targets: t, refused: true };
}

export const sameTargets = (a: Targets, b: Targets) => a.kcal === b.kcal && a.protein === b.protein && a.carbs === b.carbs && a.fat === b.fat;
