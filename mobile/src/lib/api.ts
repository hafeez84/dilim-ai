// Calls to the server functions of specs/001-ai-dietitian-app/contracts/api.md.
import { config } from './config';
import type { Food } from './foodList';
import type { Lang } from './format';
import { inviteField } from './invite';
import type { OnboardingAnswers } from './onboardingStore';
import { noteRefusal, refusalRoutes } from './refusal';
import type { Goal, HealthCondition, IsoDate, MealSlot, Pace, Sex, Workouts } from './rules';
import type { MealAdviceRequest, MealAdviceResponse } from './scan';
import { supabase } from './supabase';
import { recordError } from './telemetry';

/** The error codes of api.md. */
const serverCodes = [
  'not_food',
  'unreadable',
  'ai_unavailable',
  'daily_limit',
  'subscription_required',
  'consent_required',
  'no_changes_left',
  'invalid',
  'unauthorized',
  'not_found',
  'internal',
] as const;

/** Plus two the app gives itself: `offline` (no answer) and `unknown` (an answer without a known
 * code). The app also gives `unauthorized` itself when there is no session: then nothing is sent. */
export type ApiErrorCode = (typeof serverCodes)[number] | 'offline' | 'unknown';

/** `data` holds the other fields of the error object, such as `renews_on` of `no_changes_left`. */
export type ApiError = { code: ApiErrorCode; message: string; status: number | null; data: Record<string, unknown> };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

/** The screen that shows each code (api.md table, routes from screens.md). The others are shown
 * on the screen that sent the request: `invalid` inline, `not_found` as its empty state,
 * `internal`, `offline` and `unknown` as the general retry message. */
export const errorRoute: Partial<Record<ApiErrorCode, string>> = {
  not_food: '/scan/failed', // 41
  unreadable: '/scan/failed', // 41
  ai_unavailable: '/scan/failed', // 41, with the typing option
  daily_limit: '/scan/limit', // 90
  ...refusalRoutes, // subscription_required: 20 (Today shows board 102); consent_required: 64
  no_changes_left: '/menu', // 32, change button unavailable
  unauthorized: '/sign-in', // 70
};

const isServerCode = (x: unknown): x is (typeof serverCodes)[number] => serverCodes.some((c) => c === x);
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** POST to a server function with the user's session, or GET when `body` is null (`name` then
 * carries the query). Without a session nothing is sent. */
export async function callFunction<T>(name: string, body: object | null, headers?: Record<string, string>): Promise<ApiResult<T>> {
  const fail = (code: ApiErrorCode, message: string, status: number | null = null, data = {}) =>
    ({ ok: false, error: { code, message, status, data } }) as const;

  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return fail('unauthorized', 'no session');

  const { data, error, response } = await supabase.functions.invoke<T>(name, body ? { body, headers } : { method: 'GET', headers });
  if (!error) return { ok: true, data: data as T }; // null only for a 204, where T is null
  if (!response) return fail('offline', error.message);
  // The gateway answers a missing or expired session itself, with its own body shape.
  if (response.status === 401) return fail('unauthorized', error.message, 401);

  const failure = errorOf(response.status, await response.json().catch(() => null), error.message);
  // A server fault, not a refusal (D157): reported by function, code and status only, no message.
  if (failure.code === 'internal' || failure.code === 'unknown' || failure.code === 'ai_unavailable') {
    recordError(new Error(`${name.split('?')[0]} ${failure.code} ${response.status}`), 'function');
  }
  return { ok: false, error: failure };
}

/** The error of a response that is not ok, from its JSON body (`{ "error": { code, message, … } }`);
 * `unknown` when the body carries no known code. Also used by the chat's stream (chat.ts). */
export function errorOf(status: number, json: unknown, fallback: string): ApiError {
  const { code, message, ...data } = isRecord(json) && isRecord(json.error) ? json.error : {};
  if (!isServerCode(code)) return { code: 'unknown', message: fallback, status, data: {} };
  noteRefusal(code); // the trial screen or board 64 opens over Today (refusal.ts)
  return { code, message: typeof message === 'string' ? message : '', status, data };
}

/** A code that arrived some other way (an error event in the chat's stream) as an ApiErrorCode. */
export const apiCode = (code: string): ApiErrorCode => (isServerCode(code) || code === 'offline' ? code : 'unknown');

// ------------------------------------------------------------------------ onboarding-complete

export type Obstacle = 'consistency' | 'portions' | 'eating_out' | 'sweets' | 'cooking';
export type Exclusion = 'meat_poultry' | 'seafood' | 'gluten' | 'lactose' | 'nuts';

export interface OnboardingRequest {
  display_name?: string;
  sex: Sex;
  birth_date: IsoDate;
  height_cm: number;
  workouts: Workouts;
  weight_kg: number;
  goal: Goal;
  target_weight_kg: number | null;
  health_conditions: HealthCondition[];
  /** Asked later in context (FR-161); optional here (decisions.md D22). */
  obstacles?: Obstacle[];
  exclusions?: Exclusion[];
  /** "HH:MM" per meal. */
  meal_times?: Partial<Record<MealSlot, string>>;
  pace: Pace;
  /** Text versions the user accepted (config.consentTextVersions); marketing is a yes or no. */
  consents: { terms: string; health_data: string; marketing: boolean };
  /** D87: friend-invite code from a dilimai://invite link or board 151; ignored when invalid. */
  invite_code?: string;
  /** Board 150 (D89). */
  add_burned?: boolean;
  /** Boards 141, 142, 144, 147 (D142): stored with the profile, never sent to the model. */
  onboarding_answers?: { source?: string; other_apps?: boolean; expert?: boolean; accomplish?: string };
  local_date: IsoDate;
  timezone: string;
  language: Lang;
}

export interface OnboardingResponse {
  plan: {
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    deficit_kcal: number;
    /** Null when the plan keeps the weight. */
    target_date: IsoDate | null;
    days: number | null;
  };
  /** "none" until story 4 creates menus (decisions.md D22). */
  menu_status: 'none' | 'preparing';
  /** D87: a friend-invite code was accepted and linked this call. */
  invited?: boolean;
}

export const completeOnboarding = (request: OnboardingRequest) =>
  callFunction<OnboardingResponse>('onboarding-complete', request);

/**
 * The request from the answers kept on the phone, or null while one the plan needs is missing.
 * The plan starts on the day it was shown (`startDate`); an answer the user skipped is left out and
 * the profile's default applies. Accepting the account screen's two required boxes is the consent.
 */
export function onboardingRequest(
  answers: OnboardingAnswers,
  extra: { marketing: boolean; language: Lang; timezone: string; displayName?: string },
): OnboardingRequest | null {
  const { sex, workouts, birthDate, heightCm, weightKg10, goal, targetKg10, startDate, inviteCode } = answers;
  const pace = answers.pace ?? (goal === 'keep' ? 'keep' : undefined);
  if (!sex || !workouts || !birthDate || !heightCm || !weightKg10 || !goal || !pace || !startDate) return null;
  if (goal !== 'keep' && targetKg10 === undefined) return null;
  return {
    ...(extra.displayName ? { display_name: extra.displayName.slice(0, 40) } : {}),
    sex,
    birth_date: birthDate,
    height_cm: heightCm,
    workouts,
    weight_kg: weightKg10 / 10,
    goal,
    target_weight_kg: goal === 'keep' || targetKg10 === undefined ? null : targetKg10 / 10,
    health_conditions: answers.healthConditions ?? [],
    pace,
    consents: { terms: config.consentTextVersions.terms, health_data: config.consentTextVersions.health_data, marketing: extra.marketing },
    ...(answers.obstacles ? { obstacles: answers.obstacles } : {}),
    ...(answers.exclusions ? { exclusions: answers.exclusions } : {}),
    ...(answers.mealTimes ? { meal_times: answers.mealTimes } : {}),
    ...(answers.addBurned !== undefined ? { add_burned: answers.addBurned } : {}),
    onboarding_answers: {
      ...(answers.source ? { source: answers.source } : {}),
      ...(answers.otherApps !== undefined ? { other_apps: answers.otherApps } : {}),
      ...(answers.expert !== undefined ? { expert: answers.expert } : {}),
      ...(answers.accomplish ? { accomplish: answers.accomplish } : {}),
    },
    ...inviteField(inviteCode),
    local_date: startDate,
    timezone: extra.timezone,
    language: extra.language,
  };
}

// --------------------------------------------------------------------------------- meal-advice

/**
 * A plate photo or the corrected items, answered with advice or with questions. `stubCase` names
 * the canned reply of a run without a model key (decisions.md D29); development builds only.
 */
export const mealAdvice = (request: MealAdviceRequest, stubCase?: string) =>
  callFunction<MealAdviceResponse>('meal-advice', request, __DEV__ && stubCase ? { 'x-stub-case': stubCase } : undefined);

// ------------------------------------------------------------------------------------- barcode

/** contracts/api.md, `GET barcode`: the stored or looked-up product; `not_found` when nobody knows
 * the code. `stubCase` as in `mealAdvice`. */
export const lookupBarcode = (code: string, stubCase?: string) =>
  callFunction<{ food: Food }>(`barcode?code=${encodeURIComponent(code)}`, null, __DEV__ && stubCase ? { 'x-stub-case': stubCase } : undefined);

// ------------------------------------------------------------------------------------ weigh-in

export type WeighInChoice = 'same' | 'faster' | 'slower';

export interface WeighInResponse {
  /** The plan now in force, recomputed by the server with rules.ts; `days` are left from the weigh-in. */
  plan: OnboardingResponse['plan'];
  /** "preparing" when this weigh-in started the review of last week. */
  review_status: 'preparing' | 'none';
  /** At or past the target: the stored plan now keeps the weight (board 93). */
  target_reached: boolean;
}

/** Board 35's choice; the server recomputes the options and refuses one it does not offer (`invalid`). */
export const weighIn = (request: { weight_kg: number; local_date: IsoDate; choice: WeighInChoice }) =>
  callFunction<WeighInResponse>('weigh-in', request);
