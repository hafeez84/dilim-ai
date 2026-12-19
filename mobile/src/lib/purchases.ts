// Purchases (decisions.md D66), the only file that knows the purchases vendor: RevenueCat's
// react-native-purchases. With a RevenueCat key (EXPO_PUBLIC_REVENUECAT_IOS_KEY, ..._ANDROID_KEY)
// offers, purchase and restore go to the store; without one, and only in a development build, the
// two decided products are offered and a purchase, restore, cancel or expiry asks the local server
// (`account`, action `dev-purchase`) to write the rows as the store webhook would. Either way the
// app's state is the user's `subscriptions` row, which the server checks before every AI call.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import { callFunction } from './api';
import { config } from './config';
import { localToday, wallClock } from './day';
import { formatNumber, type Lang, type Units } from './format';
import { addDays, guaranteeRows, parsePeriod, trialFor, type Eligibility, type Period, type SubscriptionRow } from './purchaseState';
import { dayLogs, guarantee, guaranteeStart, PARAMS, recordedOnTime, type Guarantee, type IsoDate, type MealSlot } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';

const storeKey = Platform.select({ ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY, android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY });

/** `store` whenever a key is configured. `dev` (D66) only in a development build without a key, so
 * a production build can never reach it; the server refuses `dev-purchase` outside this machine. */
export const mode: 'store' | 'dev' | 'none' = storeKey ? 'store' : __DEV__ ? 'dev' : 'none';

export type Plan = {
  kind: 'yearly' | 'monthly';
  /** The store's product identifier, as `subscriptions.product` names it. */
  product: string;
  /** The store's own price text; null in development mode, where `amount` is shown with format.ts (D15). */
  priceString: string | null;
  amount: number;
  currency: string;
  /** The free trial before the first charge (D4); null when the store offers none. */
  trial: Period | null;
  pkg: PurchasesPackage | null;
};

const devTrial: Period = { unit: 'day', count: config.trialDays };
const { yearly, monthly, currency } = config.fallbackPrices;
const devPlans: Plan[] = [
  { kind: 'yearly', product: 'dilim_ai_yearly', priceString: null, amount: yearly, currency, trial: devTrial, pkg: null },
  { kind: 'monthly', product: 'dilim_ai_monthly', priceString: null, amount: monthly, currency, trial: devTrial, pkg: null },
];

/** The two plans (FR-163): the yearly first, from the store's current offering or `devPlans`. The
 * trial is offered only to a buyer the store gives it: in development mode to someone who never had
 * a subscription (`row`); in the store as RevenueCat's eligibility check answers on iOS (unknown:
 * no trial, D71) and as Google Play's product data offers it on Android (`trialFor`). */
export async function getPlans(row: SubscriptionRow | null): Promise<Plan[]> {
  if (mode === 'dev') return row && row.status !== 'none' ? devPlans.map((p) => ({ ...p, trial: null })) : devPlans;
  if (mode !== 'store') return [];
  const offering = (await Purchases.getOfferings()).current;
  const packages = ([['yearly', offering?.annual], ['monthly', offering?.monthly]] as const).filter(
    (entry): entry is readonly [Plan['kind'], PurchasesPackage] => entry[1] != null,
  );
  const ids = packages.map(([, pkg]) => pkg.product.identifier);
  const answers: Partial<Record<string, { status: number }>> =
    Platform.OS === 'ios' ? await Purchases.checkTrialOrIntroductoryPriceEligibility(ids).catch(() => ({})) : {};
  const { INTRO_ELIGIBILITY_STATUS_ELIGIBLE, INTRO_ELIGIBILITY_STATUS_INELIGIBLE, INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS } = Purchases.INTRO_ELIGIBILITY_STATUS;
  const eligibility = (id: string): Eligibility => {
    const status = answers[id]?.status;
    if (status === INTRO_ELIGIBILITY_STATUS_ELIGIBLE) return 'eligible';
    if (status === INTRO_ELIGIBILITY_STATUS_INELIGIBLE) return 'ineligible';
    if (status === INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) return 'none';
    return 'unknown'; // also when the check failed
  };
  return packages.map(([kind, pkg]) => {
    const { identifier, priceString, price, currencyCode, introPrice, defaultOption } = pkg.product;
    // The free offer in the product data: the introductory price on iOS, the free phase on Android.
    const free = defaultOption?.freePhase;
    const offered = introPrice?.price === 0 ? parsePeriod(introPrice.period) : free ? parsePeriod(free.billingPeriod.iso8601) : null;
    return { kind, product: identifier, priceString, amount: price, currency: currencyCode, trial: trialFor(eligibility(identifier), offered, Platform.OS === 'android'), pkg };
  });
}

/** A plan's or a payment's price: the store's own text when it gave one, otherwise ours (D15),
 * "849,99 TL" ("TL" in every language: it is the lira's own sign in text). */
export const priceOf = ({ amount, currency, priceString }: { amount: number; currency: string; priceString?: string | null }, lang: Lang) =>
  priceString ?? `${formatNumber(amount, lang, 2)} ${currency === 'TRY' ? 'TL' : currency}`;

let configured = false;

/** The signed-in user's own purchase id (row-level security shows no one else's). */
async function purchaseId(): Promise<string> {
  const { data, error } = await supabase.from('purchase_ids').select('purchase_id').single<{ purchase_id: string }>();
  if (error) throw error;
  return data.purchase_id;
}

/** The store knows the user by their purchase id (0015, D107), a secret random id the server gave
 * them, not by the user id other users can see; RevenueCat advises a non-guessable id. Call with
 * the signed-in user, and with null at sign-out. */
export async function identify(userId: string | null) {
  if (mode !== 'store' || !storeKey) return;
  try {
    if (!configured) {
      if (!userId) return;
      Purchases.configure({ apiKey: storeKey, appUserID: await purchaseId() });
      Purchases.addCustomerInfoUpdateListener(() => void refreshSubscription());
      configured = true;
    } else if (userId) {
      await Purchases.logIn(await purchaseId());
    } else {
      await Purchases.logOut();
    }
  } catch (error) {
    console.warn('purchases: identify failed', error);
  }
}

// ------------------------------------------------------------------------------ the state

/** The database's `subscription_access()`, the rule the server's guard applies before every AI
 * call (FR-081, FR-165, FR-166, FR-185): `active` and `grace` (the store has not confirmed a renewal
 * yet, 72 hours: board 106) open the paid features; `claimed` (a guarantee claim, board 113) and
 * `none` (board 102) lock them. */
export type Access = 'active' | 'grace' | 'claimed' | 'none';
const isAccess = (x: unknown): x is Access => x === 'active' || x === 'grace' || x === 'claimed' || x === 'none';
export const isOpen = (access: Access) => access === 'active' || access === 'grace';

type State = { userId: string | null; row: SubscriptionRow | null; freeAdviceUsed: boolean; access: Access };
const signedOut: State = { userId: null, row: null, freeAdviceUsed: false, access: 'none' };
let state = signedOut;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Reads the access, the user's `subscriptions` row and whether the free first advice is used.
 * Without a connection the last known state stays. */
export async function refreshSubscription(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return set(signedOut);
  const [access, sub, profile] = await Promise.all([
    supabase.rpc('subscription_access'),
    supabase
      .from('subscriptions')
      .select('status, product, expires_at, cancelled, verified_at, started_at, first_amount, currency')
      .maybeSingle()
      .overrideTypes<SubscriptionRow | null, { merge: false }>(),
    supabase.from('profiles').select('free_advice_used').eq('id', userId).maybeSingle().overrideTypes<{ free_advice_used: boolean } | null, { merge: false }>(),
  ]);
  if (access.error || sub.error || profile.error || !isAccess(access.data)) return;
  set({ userId, row: sub.data, freeAdviceUsed: profile.data?.free_advice_used ?? false, access: access.data });
}

/** The signed-in user's subscription as last read; `loaded` is false until it was read once. */
export function useSubscription() {
  const userId = useSession().session?.user.id;
  const current = useSyncExternalStore(subscribe, () => state);
  return { ...current, loaded: current.userId !== null && current.userId === userId };
}

/** Board 102: the free first advice is used and the paid features are not open (FR-081). Today
 * shows the locked card, and the menu and dietitian tabs open the trial screen. */
export function useLocked() {
  const { loaded, freeAdviceUsed, access } = useSubscription();
  return loaded && freeAdviceUsed && !isOpen(access);
}

/** The yearly plan's full price as the trial screen shows it, for the cards that offer subscribing
 * again (board 123); null until the store answers or while `enabled` is false. */
export function useYearlyPrice(lang: Lang, enabled: boolean): string | null {
  const [price, setPrice] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    getPlans(null).then(
      (plans) => {
        const yearly = plans.find((p) => p.kind === 'yearly') ?? plans[0];
        if (current && yearly) setPrice(priceOf(yearly, lang));
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [enabled, lang]);
  return enabled ? price : null;
}

// --------------------------------------------------------------------------- the actions

/** `unavailable`: no purchases in this build (no store key, and the server takes no development
 * purchases); the screens say so instead of pretending. */
export type Outcome = 'done' | 'cancelled' | 'nothing' | 'unavailable' | 'failed';

type DevKind = 'trial' | 'purchase' | 'cancel' | 'expire' | 'restore' | 'resume';

/** D66: the local server applies the event the store webhook would get and answers the row. A
 * server without DEV_PURCHASES=1 answers `not_found`. */
async function devPurchase(kind: DevKind, plan?: Plan['kind']): Promise<Outcome | { subscription: SubscriptionRow | null }> {
  const result = await callFunction<{ subscription: SubscriptionRow | null }>('account', { action: 'dev-purchase', kind, ...(plan ? { product: plan } : {}) });
  if (result.ok) return result.data;
  return result.error.code === 'not_found' ? 'unavailable' : 'failed';
}

const isCancelled = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;

/** After a purchase step the row is the webhook's: `subscription_access` is read again, and after
 * the store a few times, until the webhook has written it (the phone's word is not trusted). */
async function settle() {
  await refreshSubscription();
  // ponytail: up to five reads a second apart; a live connection if webhooks turn out slower.
  for (let i = 0; mode === 'store' && !isOpen(state.access) && i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await refreshSubscription();
  }
}

/** Starts the trial of `plan`, or buys it when the user had a subscription before (the stores give
 * one trial; board 62's "Planı değiştir" switches plans this way). */
export async function purchase(plan: Plan): Promise<Outcome> {
  try {
    if (mode === 'dev') {
      const result = await devPurchase(plan.trial ? 'trial' : 'purchase', plan.kind);
      if (typeof result === 'string') return result;
    } else if (mode === 'store' && plan.pkg) {
      await Purchases.purchasePackage(plan.pkg);
    } else {
      return 'unavailable';
    }
  } catch (error) {
    return isCancelled(error) ? 'cancelled' : 'failed';
  }
  await settle();
  return 'done';
}

/** "Satın alımı geri yükle": `nothing` when no running subscription was found. */
export async function restore(): Promise<Outcome> {
  try {
    if (mode === 'dev') {
      const result = await devPurchase('restore');
      if (typeof result === 'string') return result;
      if (!result.subscription) return 'nothing';
    } else if (mode === 'store') {
      const info = await Purchases.restorePurchases();
      if (info.activeSubscriptions.length === 0) return 'nothing';
    } else {
      return 'unavailable';
    }
  } catch {
    return 'failed';
  }
  await settle();
  return isOpen(state.access) ? 'done' : 'nothing';
}

/** The store's own subscription page, where renewal is switched off (cancel, board 81; after a
 * guarantee claim, board 113) or on again (board 104). Development mode writes the change instead. */
export async function manageInStore(intent: 'cancel' | 'resume'): Promise<Outcome> {
  try {
    if (mode === 'dev') {
      const result = await devPurchase(intent);
      if (typeof result === 'string') return result;
    } else if (mode === 'none') {
      return 'unavailable';
    } else if (Platform.OS === 'ios') {
      await Purchases.showManageSubscriptions();
    } else {
      await Linking.openURL(`https://play.google.com/store/account/subscriptions?package=${config.bundleId}`);
    }
  } catch {
    return 'failed';
  }
  await refreshSubscription();
  return 'done';
}

/** Board 105: the store's own refund page; the store decides (FR-167). */
export const openRefundPage = () =>
  Linking.openURL(Platform.OS === 'ios' ? 'https://reportaproblem.apple.com' : 'https://play.google.com/store/account/orderhistory');

/** Development only: ends the trial or subscription now, to walk the locked state (board 102). */
export async function devExpire() {
  if (mode !== 'dev') return 'unavailable';
  const result = await devPurchase('expire');
  await refreshSubscription();
  return typeof result === 'string' ? result : 'done';
}

/** Board 20 opens by itself once, after the first advice; later only from a refused AI call or a
 * tap (spec.md US7 scenario 6: no pop-up repeats the offer). True the first time for a user. */
export async function firstPaywall(userId: string): Promise<boolean> {
  const key = `paywall-shown:${userId}`;
  try {
    if (await AsyncStorage.getItem(key)) return false;
    await AsyncStorage.setItem(key, '1');
    return true;
  } catch {
    return false;
  }
}

/** Board 106 once per unconfirmed period (FR-166). True the first time for this period's end. */
export async function firstGraceNotice(row: SubscriptionRow | null): Promise<boolean> {
  const key = `grace-shown:${row?.expires_at ?? ''}`;
  try {
    if (await AsyncStorage.getItem(key)) return false;
    await AsyncStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------------- the result guarantee

export type GuaranteeClaim = { amount: number; currency: string; status: string };
/** `goal` words the change: lost, gained, or kept within the limit; weights are shown in `units`. */
export type GuaranteeView = { standing: Guarantee; goal: Goal; units: Units; claim: GuaranteeClaim | null; firstPayment: { amount: number; currency: string } | null };

/** The user's units for weights (board 59); metric when unknown. */
async function unitsOf(): Promise<Units> {
  const { data } = await supabase.from('profiles').select('units').maybeSingle().overrideTypes<{ units: Units } | null, { merge: false }>();
  return data?.units ?? 'metric';
}
export type Goal = 'lose' | 'gain' | 'keep';
/** The plan's deficit as the goal whose words the guarantee screens use. */
export const goalOf = (deficitKcal: number): Goal => (deficitKcal > 0 ? 'lose' : deficitKcal < 0 ? 'gain' : 'keep');

/** The guarantee's standing from the user's own records (FR-184, rules.ts `guarantee`) and the claim,
 * if one was made; null before a trial or subscription ever started. */
export async function loadGuarantee(timeZone: string): Promise<GuaranteeView | null> {
  const { data: sub, error } = await supabase
    .from('subscriptions')
    .select('started_at, first_amount, currency')
    .maybeSingle()
    .overrideTypes<{ started_at: string | null; first_amount: number | null; currency: string | null } | null, { merge: false }>();
  if (error) throw error;
  if (!sub?.started_at) return null;
  const startedOn: IsoDate = wallClock(new Date(sub.started_at), timeZone).date;
  const lastDay = addDays(startedOn, PARAMS.guarantee.days - 1);
  const [plans, weighIns, meals, claim, units] = await Promise.all([
    supabase
      .from('plans')
      .select('start_date, created_at, deficit_kcal, start_weight_kg')
      .overrideTypes<{ start_date: IsoDate; created_at: string; deficit_kcal: number; start_weight_kg: number }[], { merge: false }>(),
    supabase.from('weigh_ins').select('local_date, weight_kg, created_at').overrideTypes<{ local_date: IsoDate; weight_kg: number; created_at: string }[], { merge: false }>(),
    supabase.from('meals').select('local_date, slot, created_at').gte('local_date', startedOn).lte('local_date', lastDay).overrideTypes<{ local_date: IsoDate; slot: MealSlot; created_at: string }[], { merge: false }>(),
    supabase.from('guarantee_claims').select('amount, currency, status').maybeSingle().overrideTypes<GuaranteeClaim | null, { merge: false }>(),
    unitsOf(),
  ]);
  const failed = plans.error ?? weighIns.error ?? meals.error ?? claim.error;
  if (failed) throw failed;
  // Exactly as the server's claim computes it (D70, D109: only records written on their own day), so the screen and a claim cannot disagree.
  const rows = guaranteeRows(plans.data ?? [], (weighIns.data ?? []).filter(recordedOnTime));
  const start = guaranteeStart(rows.plans, rows.weighIns, startedOn);
  if (!start) return null;
  const standing = guarantee({ deficitKcal: start.deficitKcal }, startedOn, start.startKg10, dayLogs((meals.data ?? []).filter(recordedOnTime), new Map()), rows.weighIns, localToday(timeZone));
  const firstPayment = sub.first_amount !== null && sub.currency ? { amount: sub.first_amount, currency: sub.currency } : null;
  return { standing, goal: goalOf(start.deficitKcal), units, claim: claim.data, firstPayment };
}

/** Board 109's promise for the user's plan now (FR-184): what the plan predicts for the period and
 * the threshold, from rules.ts `guarantee`. */
export async function guaranteePromise(): Promise<{ goal: Goal; units: Units; predictedKg: number; thresholdKg: number } | null> {
  const { data, error } = await supabase.from('plans').select('deficit_kcal').eq('active', true).maybeSingle().overrideTypes<{ deficit_kcal: number } | null, { merge: false }>();
  if (error) throw error;
  if (!data) return null;
  // The two figures depend on the plan only; any day serves as day 1.
  const day = '2026-01-01';
  const { predictedKg, thresholdKg } = guarantee({ deficitKcal: data.deficit_kcal }, day, 0, [], [], day);
  return { goal: goalOf(data.deficit_kcal), units: await unitsOf(), predictedKg, thresholdKg };
}

/** Board 111's "İade iste" (contracts/api.md, `guarantee-claim`): the server recomputes the standing
 * and writes the claim; access to the paid features ends. */
export async function claimGuarantee(): Promise<boolean> {
  const result = await callFunction<unknown>('account', { action: 'guarantee-claim' });
  await refreshSubscription();
  return result.ok;
}
