// The data of the profile and privacy screens (boards 55 to 57, 59, 60, 64, 79, 80, 99, 107).
// What moves the plan goes through `plan-update` (D17); the settings columns go straight to
// `profiles` (D17, D40); consents are appended rows; export, delete and support are `account`.
// profileView.ts holds the pure, tested parts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import * as Notifications from 'expo-notifications';
import { router, useIsFocused } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { callFunction, type Exclusion } from './api';
import { config } from './config';
import { localToday } from './day';
import { cmToFeetInches, formatNumber, kgToLb, type Lang } from './format';
import { currentConsents, type ConsentKind, type ConsentRow, type Limits, type SubscriptionRow } from './profileView';
import { energyNeed, macros, overrideFloor, PARAMS, type Goal, type HealthCondition, type IsoDate, type Pace, type Sex, type Theme, type Workouts } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';

export type Units = 'metric' | 'imperial';
export type Tone = 'gentle' | 'direct';

/** The settings a user session may write itself (0001_core.sql, the grant on profiles). */
export type Settings = {
  display_name: string | null;
  language: Lang;
  units: Units;
  tone: Tone;
  keep_photos: boolean;
  add_burned: boolean;
  show_health_score: boolean;
};

export type StoredPlan = {
  targetKcal: number;
  protein: number;
  carbs: number;
  fat: number;
  deficitKcal: number;
  targetDate: IsoDate | null;
  overridden: boolean;
};

export type ProfileData = Settings & {
  email: string;
  sex: Sex;
  birthDate: IsoDate;
  heightCm: number;
  workouts: Workouts;
  goal: Goal;
  targetKg10: number | null;
  healthConditions: HealthCondition[];
  exclusions: Exclusion[];
  reminders: Record<string, boolean>;
  ramadanMode: boolean;
  theme: Theme;
  /** The latest weigh-in, in tenths of a kilogram. */
  weightKg10: number;
  plan: StoredPlan;
  /** The user's local date. */
  today: IsoDate;
};

type ProfileRow = Settings & {
  sex: Sex;
  birth_date: IsoDate;
  height_cm: number;
  workouts: Workouts;
  goal: Goal;
  target_weight_kg: number | null;
  health_conditions: HealthCondition[];
  exclusions: Exclusion[];
  reminders: Record<string, boolean>;
  ramadan_mode: boolean;
  theme: Theme;
  timezone: string;
};
type PlanRow = { target_kcal: number; protein_g: number; carbs_g: number; fat_g: number; deficit_kcal: number; target_date: IsoDate | null; overridden: boolean };

const kg10 = (kg: number) => Math.round(kg * 10);

export async function loadProfile(userId: string): Promise<ProfileData> {
  const [auth, profile, plan, weighIn] = await Promise.all([
    supabase.auth.getSession(),
    supabase
      .from('profiles')
      .select(
        'display_name, language, units, tone, keep_photos, add_burned, show_health_score, sex, birth_date, height_cm, workouts, goal, target_weight_kg, health_conditions, exclusions, reminders, ramadan_mode, theme, timezone',
      )
      .eq('id', userId)
      .single()
      .overrideTypes<ProfileRow, { merge: false }>(),
    supabase
      .from('plans')
      .select('target_kcal, protein_g, carbs_g, fat_g, deficit_kcal, target_date, overridden')
      .eq('active', true)
      .single()
      .overrideTypes<PlanRow, { merge: false }>(),
    supabase.from('weigh_ins').select('weight_kg').order('local_date', { ascending: false }).limit(1).single().overrideTypes<{ weight_kg: number }, { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (plan.error) throw plan.error;
  if (weighIn.error) throw weighIn.error;
  const p = profile.data;
  const a = plan.data;
  return {
    email: auth.data.session?.user.email ?? '',
    display_name: p.display_name,
    language: p.language,
    units: p.units,
    tone: p.tone,
    keep_photos: p.keep_photos,
    add_burned: p.add_burned,
    show_health_score: p.show_health_score,
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: p.height_cm,
    workouts: p.workouts,
    goal: p.goal,
    targetKg10: p.target_weight_kg === null ? null : kg10(p.target_weight_kg),
    healthConditions: p.health_conditions,
    exclusions: p.exclusions,
    reminders: p.reminders,
    ramadanMode: p.ramadan_mode,
    theme: p.theme,
    weightKg10: kg10(weighIn.data.weight_kg),
    plan: { targetKcal: a.target_kcal, protein: a.protein_g, carbs: a.carbs_g, fat: a.fat_g, deficitKcal: a.deficit_kcal, targetDate: a.target_date, overridden: a.overridden },
    today: localToday(p.timezone),
  };
}

/** `load` again on every focus of the screen (a change saved on another screen shows at once);
 * null until it answers. `load` must be a module-level function. */
export function useFocused<T>(load: (userId: string) => Promise<T>, preset: T | null): [T | null, (value: T) => void] {
  const userId = useSession().session?.user.id;
  const focused = useIsFocused();
  const [value, setValue] = useState<T | null>(preset);
  useEffect(() => {
    if (preset || !userId || !focused) return;
    let current = true;
    load(userId)
      .then((fresh) => current && setValue(fresh))
      .catch(() => undefined); // no connection: the screen keeps what it had
    return () => {
      current = false;
    };
  }, [preset, userId, focused, load]);
  return [value, setValue];
}

/** A settings column, written by the user's own session (D17). */
export async function saveSettings(userId: string, patch: Partial<Settings>): Promise<boolean> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  return !error;
}

// --------------------------------------------------------------------------------- plan-update

/** contracts/api.md, `plan-update`: the fields that move the plan, an override, or `null` to
 * return to the calculated plan. */
export type PlanUpdateRequest =
  | {
      height_cm?: number;
      workouts?: Workouts;
      sex?: Sex;
      birth_date?: IsoDate;
      goal?: Goal;
      target_weight_kg?: number;
      health_conditions?: HealthCondition[];
      exclusions?: Exclusion[];
      pace?: Pace;
    }
  | { override: { target_kcal: number; protein_g: number; carbs_g: number; fat_g: number } | null };

export type PlanUpdateResponse = {
  plan: { target_kcal: number; protein_g: number; carbs_g: number; fat_g: number; deficit_kcal: number; target_date: IsoDate | null; days: number | null; overridden: boolean };
};

export const planUpdate = (request: PlanUpdateRequest) => callFunction<PlanUpdateResponse>('plan-update', request);

/** What board 57 may set, as plan-update checks it with rules.ts (D68): from `overrideFloor` (the
 * energy need less the largest allowed deficit) to 550 kcal over the need; with heart or kidney
 * disease protein up to the plan's (D54). */
export function overrideLimits(p: ProfileData): Limits {
  const profile = { sex: p.sex, birthDate: p.birthDate, heightCm: p.heightCm, workouts: p.workouts, healthConditions: p.healthConditions };
  const need = energyNeed(profile, p.weightKg10, p.today);
  const referenceKg = (kcal: number) => (kcal === need || p.targetKg10 === null ? p.weightKg10 : p.targetKg10) / 10;
  return {
    kcalMin: overrideFloor(profile, p.weightKg10, p.today),
    kcalMax: need + PARAMS.gainPaceKcal.balanced,
    proteinMax: (kcal) => (p.healthConditions.includes('heart_kidney') ? macros(kcal, referenceKg(kcal), p.healthConditions).protein : Infinity),
  };
}

// ------------------------------------------------------------------------- privacy and account

export type Access = 'active' | 'grace' | 'claimed' | 'none';

export type Account = {
  consents: Record<ConsentKind, boolean>;
  subscription: SubscriptionRow | null;
  /** `subscription_access()` (0007_guarantee.sql): whether the paid features are open. */
  access: Access;
};

export async function loadAccount(): Promise<Account> {
  const [consents, subscription, access] = await Promise.all([
    supabase.from('consents').select('kind, granted, created_at').overrideTypes<ConsentRow[], { merge: false }>(),
    supabase.from('subscriptions').select('status, product, expires_at, cancelled').maybeSingle().overrideTypes<SubscriptionRow | null, { merge: false }>(),
    supabase.rpc('subscription_access'),
  ]);
  if (consents.error) throw consents.error;
  if (subscription.error) throw subscription.error;
  const known = ['active', 'grace', 'claimed', 'none'] as const;
  return {
    consents: currentConsents(consents.data),
    subscription: subscription.data,
    // Unknown (no answer): treated as running, so the warning before deletion is not left out.
    access: known.find((a) => a === access.data) ?? 'active',
  };
}

/** Grants or withdraws a consent: a new row, the newest is the state (data-model.md). */
export async function setConsent(userId: string, kind: ConsentKind, granted: boolean): Promise<boolean> {
  const { error } = await supabase.from('consents').insert({ user_id: userId, kind, granted, text_version: config.consentTextVersions[kind] });
  return !error;
}

/** The file is e-mailed as a link that works until `expires_at`. */
export const requestExport = () => callFunction<{ expires_at: string }>('account', { action: 'export' });
export const deleteAccount = () => callFunction<null>('account', { action: 'delete' });

/** After a delete whose answer was lost or unreadable: the account is gone when the auth server no
 * longer knows the session's user (a missing connection is not an answer). */
export async function accountGone(): Promise<boolean> {
  const { error } = await supabase.auth.getUser();
  return error !== null && !isAuthRetryableFetchError(error);
}
export const sendSupport = (message: string) => callFunction<null>('account', { action: 'support', message });

/** What the app keeps on the phone for a user: Today's copy and plate photos waiting to be sent
 * (day.ts, offlineQueue.ts), sign-up answers not sent yet (onboardingStore.tsx) and the scheduled
 * reminders. Removed at sign-out and after the account is deleted; the session itself goes with
 * the sign-out. */
async function forgetDevice() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('today:') || k.startsWith('scanQueue:'));
  await Promise.all([
    AsyncStorage.multiRemove(keys),
    SecureStore.deleteItemAsync('dilim.onboarding'),
    Notifications.cancelAllScheduledNotificationsAsync(),
  ]);
}

/** Board 64 "Çıkış yap", and the end of a deletion (whose session no longer exists on the server:
 * only the phone's copy is dropped); then the welcome screen. */
export async function signOutHere(scope: 'global' | 'local' = 'global'): Promise<void> {
  await forgetDevice().catch(() => undefined);
  const { error } = await supabase.auth.signOut({ scope });
  if (error) await supabase.auth.signOut({ scope: 'local' }); // offline: still signed out here
  // The guards of app/_layout.tsx drop the signed-in screens; the screens opened over them go too.
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}

// ------------------------------------------------------------------------------------- formats

/** "90,9 kg" or "200,4 lb" (FR-092). */
export function weightText(tenths: number, units: Units, lang: Lang): string {
  return units === 'imperial' ? `${formatNumber(kgToLb(tenths / 10), lang, 1)} lb` : `${formatNumber(tenths / 10, lang, 1)} kg`;
}

/** "80 kg", "80,5 kg": a target without a needless decimal (board 55). */
export function targetText(tenths: number, units: Units, lang: Lang): string {
  if (units === 'imperial') return `${formatNumber(kgToLb(tenths / 10), lang, 0)} lb`;
  return `${formatNumber(tenths / 10, lang, tenths % 10 === 0 ? 0 : 1)} kg`;
}

/** "178 cm" or "5 ft 10 in". */
export function heightText(cm: number, units: Units): string {
  if (units === 'metric') return `${cm} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet} ft ${inches} in`;
}

// ------------------------------------------------------------------------------ the boards' user

/** Development only (`?preset=board`): Deniz on the story day, as boards 55 to 57, 59 and 64 draw
 * him (a trial running, every consent but marketing given). */
export const boardProfile: ProfileData | null = __DEV__
  ? {
      email: 'deniz@ornek.com',
      display_name: 'Deniz',
      language: 'tr',
      units: 'metric',
      tone: 'gentle',
      keep_photos: true,
      add_burned: false,
      show_health_score: true,
      sex: 'male',
      birthDate: '1996-03-14',
      heightCm: 178,
      workouts: '0-2',
      goal: 'lose',
      targetKg10: 800,
      healthConditions: [],
      exclusions: ['seafood'],
      reminders: { pre_meal: true, missed_meal: true, weigh_in: true, evening: true, water: false },
      ramadanMode: false,
      theme: 'auto',
      weightKg10: 909,
      plan: { targetKcal: 2050, protein: 140, carbs: 220, fat: 68, deficitKcal: 550, targetDate: '2027-06-03', overridden: false },
      today: '2026-12-28',
    }
  : null;

export const boardAccount: Account | null = __DEV__
  ? {
      consents: { terms: true, health_data: true, marketing: false },
      subscription: { status: 'trial', product: 'dilim_ai_yearly', expires_at: '2099-01-01T00:00:00Z', cancelled: false },
      access: 'active',
    }
  : null;

// --------------------------------------------------------------------------- a message on return

type ReturnMessage = { text: string };
let returnMessage: ReturnMessage | null = null;
/** Messages a focused screen has shown; the others are dropped after CLAIM_MS. */
const claimed = new WeakSet<ReturnMessage>();
const CLAIM_MS = 1500;
const listeners = new Set<() => void>();
const setReturnMessage = (message: ReturnMessage | null) => {
  returnMessage = message;
  listeners.forEach((l) => l());
};

/** A short confirmation shown as a toast on the screen the user goes back to (a plan change on
 * board 56, a support message on board 107). A screen that shows none (Today, after board 93)
 * leaves it unclaimed, and it is dropped. */
export function toastOnReturn(text: string) {
  const message = { text };
  setReturnMessage(message);
  setTimeout(() => {
    if (returnMessage === message && !claimed.has(message)) setReturnMessage(null);
  }, CLAIM_MS);
}

/** The message waiting for the focused screen, and the toast's onHide that clears it. */
export function useReturnToast(): [string | null, () => void] {
  const focused = useIsFocused();
  const message = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => returnMessage,
  );
  useEffect(() => {
    if (focused && message) claimed.add(message);
  }, [focused, message]);
  // Leaving the screen ends the message, also while its toast still shows: it is not shown twice.
  useEffect(() => (focused ? () => setReturnMessage(null) : undefined), [focused]);
  return [focused ? (message?.text ?? null) : null, () => setReturnMessage(null)];
}
