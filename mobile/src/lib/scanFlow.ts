// The plate flow in progress, from the photo to the logged meal (user story 2). One scan at a time;
// the screens in app/scan/ read it and call these steps. Every calorie number shown comes from the
// meal-advice response, the database (day_totals, day_target) or rules.ts (recovery).
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { router } from 'expo-router';

import { mealAdvice, type ApiError, type ApiErrorCode, type ApiResult } from './api';
import type { Lang } from './format';
import { mealLogged } from './notifications';
import { dequeue, devOffline, enqueue, showOffline, type QueuedMenu, type QueuedPhoto } from './offlineQueue';
import { addDays, PARAMS, recovery, type HealthCondition, type IsoDate, type Recovery, type Sex } from './rules';
import {
  isAdvice,
  itemRecords,
  localTime,
  mealRecord,
  ownFoodRecord,
  type Advice,
  type EatenAs,
  type FoodCategory,
  type MealAdviceRequest,
  type MealAdviceResponse,
  type Question,
  type SentItem,
} from './scan';
import { supabase } from './supabase';

/** contracts/api.md: at most 1,568 pixels on the long edge, JPEG. */
const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.8;
/** spec.md, edge cases: a slow or unavailable analysis is told to the user within 30 seconds. */
const ANSWER_WITHIN_MS = 30_000;

type Scan = {
  /** The resized JPEG as sent (base64). */
  image: string;
  /** When the photo was taken, the request's `local_time`; its date is the meal's `local_date`. */
  takenAt: string;
  stubCase?: string;
  /** Set while the photo waits in the offline queue. */
  queueKey?: string;
  answers?: Record<string, string>;
  questions?: Question[];
  advice?: Advice;
  /** Corrected name → the name the analysis gave (FR-170). */
  recognisedAs: Record<string, string>;
  /** The meal logged from this advice: logging again replaces it. */
  mealId?: string;
  /** The menu meal the photo is taken for ("Tabağı çek", board 33): the advice is asked
   * for its slot (null: the server picks one by the clock) and the meal logged is linked to it. */
  menu?: QueuedMenu;
};

let scan: Scan | null = null;
export const currentScan = () => scan;

let nowOverride: string | undefined;

/** Development only: take photos at `value` ("2026-12-28T19:34") on the phone's clock, the story
 * day of the boards (`?now=`, read in app/_layout.tsx together with Today's). */
export function overrideScanNow(value: string) {
  if (__DEV__ && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) nowOverride = value;
}

/** The override, for Today's numbers on the camera's screens (`useToday(devNow())`); undefined in
 * a production build. */
export const devNow = () => nowOverride;

/** The server reads `local_time` as the wall-clock time it shows (context.ts). The development
 * clock is on the boards' user's clock, Istanbul (+03:00), as Today reads it. */
export function localNow(): string {
  return nowOverride ? `${nowOverride}:00+03:00` : localTime(new Date());
}

/** Closes the flow onto Today (in development keeping the clock Today was opened with), wherever
 * it was started: closing the screens stops at the tabs on the tab they were on (the menu, for a
 * photo of a menu meal), so the Today tab is chosen after. */
export function backToToday() {
  const at = devNow();
  const today = at ? { pathname: '/' as const, params: { now: at } } : '/';
  router.dismissTo(today);
  router.navigate(today);
}

/** The photo as it is sent: at most 1,568 pixels on the long edge, JPEG, base64. */
export async function preparePhoto(uri: string, width: number, height: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_EDGE) context.resize(width >= height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  context.release();
  image.release();
  if (!base64) throw new Error('the resized photo has no data');
  return base64;
}

export function startScan(image: string, stubCase?: string, menu?: Scan['menu']) {
  scan = { image, takenAt: localNow(), stubCase, recognisedAs: {}, menu };
}

/** Development only (`?preset=board`): the boards' scan, so each screen can be laid beside its
 * board: the reference plate of boards 24 and 42 (as the D29 stub answers it) and the
 * question of board 100. */
export function presetScan() {
  if (!__DEV__) return;
  const item = (name: string, portion_label: string, grams: number, category: FoodCategory, kcal: number, advised_fraction: number) => ({
    name, portion_label, grams, category, kcal, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, sodium_mg: 0,
    advised_fraction, food_id: null, estimated: true,
  });
  scan = {
    image: '',
    takenAt: '2026-12-28T19:34:00+03:00',
    recognisedAs: {},
    questions: [
      { key: 'rice_fat', text: 'Pilav neyle pişti?', options: ['Tereyağı', 'Sıvı yağ', 'Yağsız', 'Bilmiyorum'] },
    ],
    advice: {
      slot: 'dinner', title: 'Akşam yemeği', budget_kcal: 650, plate_kcal: 850, advised_kcal: 585, left_after_kcal: 185,
      verdict: 'eat_part', headline: 'Hepsini bitirme',
      explanation: 'Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.',
      over_budget_minimum: false, macros_advised: { protein_g: 38, carbs_g: 36, fat_g: 32 }, photo_path: null,
      items: [
        item('Adana kebap', '1 şiş, yaklaşık 150 g', 150, 'protein', 380, 1),
        item('Bulgur pilavı', '150 g', 150, 'grain', 190, 0.5),
        item('Lavaş', '1 adet', 60, 'bread', 170, 0),
        item('Ayran', '1 bardak, 200 ml', 200, 'dairy', 75, 1),
        item('Közlenmiş domates, biber', '1 domates, 1 biber', 140, 'vegetable', 35, 1),
      ],
    },
  };
}

/** A photo from the offline queue, sent now with the time it was taken. */
export function resumeQueued(photo: QueuedPhoto) {
  scan = {
    image: photo.image,
    takenAt: photo.takenAt,
    stubCase: photo.stubCase,
    queueKey: photo.key,
    recognisedAs: {},
    ...(photo.menu ? { menu: photo.menu } : {}),
  };
}

/** The answers of board 100 (`{}` when skipped); the next `analyse` sends them. */
export function answer(answers: Record<string, string>) {
  if (scan) scan.answers = answers;
}

/** Where a screen goes with an answer. */
export type Next =
  | { screen: 'advice' | 'fix' | 'question' | 'today' }
  | { screen: 'failed'; code: ApiErrorCode }
  /** `limit`: the day's cap as the server sent it with `daily_limit` (board 90). */
  | { screen: 'limit'; limit: number | null };

/** Replaces the waiting screen with the one for the answer. Dropped items open the correction over
 * the advice (board 42); `today` closes the flow. */
export function go(next: Next) {
  switch (next.screen) {
    case 'fix':
      router.replace('/scan/advice');
      router.push('/scan/fix');
      return;
    case 'failed':
      router.replace({ pathname: '/scan/failed', params: { code: next.code } });
      return;
    case 'limit':
      router.replace({ pathname: '/scan/limit', params: next.limit === null ? {} : { limit: String(next.limit) } });
      return;
    case 'today':
      backToToday();
      return;
    default:
      router.replace(`/scan/${next.screen}`);
  }
}

const offline = { ok: false, error: { code: 'offline', message: 'offline (development switch)', status: null, data: {} } } as const;
const tooSlow = { ok: false, error: { code: 'ai_unavailable', message: 'no answer within 30 seconds', status: null, data: {} } } as const;

function send(request: MealAdviceRequest, stubCase: string | undefined): Promise<ApiResult<MealAdviceResponse>> {
  if (__DEV__ && devOffline.on) return Promise.resolve(offline);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<typeof tooSlow>((resolve) => {
    timer = setTimeout(() => resolve(tooSlow), ANSWER_WITHIN_MS);
  });
  return Promise.race([mealAdvice(request, stubCase), late]).finally(() => clearTimeout(timer));
}

/** The screen for an error (contracts/api.md, error table). */
function screenFor({ code, data }: ApiError): Next {
  switch (code) {
    case 'not_food':
    case 'unreadable':
    case 'ai_unavailable':
      return { screen: 'failed', code };
    case 'daily_limit':
      return { screen: 'limit', limit: typeof data.limit === 'number' ? data.limit : null };
    // Back to Today, which opens the trial screen (board 20) or the privacy screen (board 64) over
    // itself (refusal.ts); a lost session is taken to sign-in by the session guard.
    case 'subscription_required':
    case 'consent_required':
    case 'unauthorized':
      return { screen: 'today' };
    default: // internal, invalid, unknown: nothing to advise, offer a retake
      return { screen: 'failed', code: 'ai_unavailable' };
  }
}

/** Sends the photo (with the answers, if any). Without a connection the photo is queued and
 * board 83 shows. */
export async function analyse(): Promise<Next> {
  const s = scan;
  if (!s) return { screen: 'today' };
  const result = await send(
    {
      kind: 'plate',
      image: { media_type: 'image/jpeg', data: s.image },
      slot: s.menu?.slot ?? null,
      local_time: s.takenAt,
      ...(s.answers ? { answers: s.answers } : {}),
    },
    s.stubCase,
  );
  if (!result.ok && result.error.code === 'offline') {
    s.queueKey ??= await enqueue({
      image: s.image,
      takenAt: s.takenAt,
      stubCase: s.stubCase,
      ...(s.menu ? { menu: s.menu } : {}),
    });
    showOffline(true);
    return { screen: 'today' };
  }
  // Any answer of the server is final for a queued photo.
  if (s.queueKey) {
    await dequeue(s.queueKey);
    s.queueKey = undefined;
  }
  if (!result.ok) return screenFor(result.error);
  if (!isAdvice(result.data)) {
    s.questions = result.data.questions;
    return { screen: 'question' };
  }
  s.advice = result.data;
  return { screen: result.data.dropped_items?.length ? 'fix' : 'advice' };
}

/** Sends the corrected items (kind `items`, board 42); the advice comes back recomputed. */
export async function correct(items: SentItem[], note: string, recognisedAs: Record<string, string>): Promise<Next> {
  const s = scan;
  if (!s?.advice) return { screen: 'today' };
  const result = await send(
    { kind: 'items', items, slot: s.advice.slot, local_time: s.takenAt, ...(note.trim() ? { note: note.trim().slice(0, 300) } : {}) },
    s.stubCase,
  );
  if (result.ok && isAdvice(result.data)) {
    s.advice = result.data;
    s.recognisedAs = recognisedAs;
    return { screen: 'advice' };
  }
  if (!result.ok && result.error.code === 'offline') {
    showOffline(true);
    return { screen: 'today' };
  }
  return result.ok ? { screen: 'today' } : screenFor(result.error);
}

async function userId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('no session');
  return data.session.user.id;
}

/** After "Hepsini yedim": the day's total and how far it is over the target (board 43). */
export type OverTarget = { meal: string; date: IsoDate; plate: number; total: number; over: number };

/**
 * Writes the meal and its items ("Önerilen kadar yedim" or "Hepsini yedim"), and each corrected
 * item as the user's own food (FR-170). Returns the day over its target after eating it all.
 */
export async function logMeal(eaten: EatenAs, lang: Lang): Promise<OverTarget | null> {
  const s = scan;
  const advice = s?.advice;
  if (!s || !advice) throw new Error('no advice to log');
  const user = await userId();
  const date = s.takenAt.slice(0, 10);

  if (s.mealId) await supabase.from('meals').delete().eq('id', s.mealId); // back from board 43
  s.mealId = undefined;
  const meal = await supabase
    .from('meals')
    .insert({ ...mealRecord(advice, eaten), user_id: user, local_date: date, eaten_at: s.takenAt, menu_meal_id: s.menu?.id ?? null })
    .select('id')
    .single()
    .overrideTypes<{ id: string }, { merge: false }>();
  if (meal.error) throw meal.error;
  const items = await supabase.from('meal_items').insert(itemRecords(advice, eaten).map((row) => ({ ...row, user_id: user, meal_id: meal.data.id })));
  if (items.error) {
    await supabase.from('meals').delete().eq('id', meal.data.id);
    throw items.error;
  }
  s.mealId = meal.data.id;
  mealLogged(advice.slot, date);

  const corrected = advice.items.filter((item) => s.recognisedAs[item.name] !== undefined);
  if (corrected.length > 0) {
    // The latest correction of a dish replaces an earlier one.
    const names = corrected.map((item) => s.recognisedAs[item.name]!);
    const old = await supabase.from('foods').delete().eq('owner_id', user).in('recognised_as', names);
    const added =
      old.error ??
      (await supabase.from('foods').insert(corrected.map((item) => ({ ...ownFoodRecord(item, s.recognisedAs[item.name]!, lang), owner_id: user })))).error;
    // The meal is logged; a correction that could not be remembered is not worth failing it.
    if (added) console.warn('own foods not saved', added.message);
  }

  if (eaten === 'advised') return null;
  const [day, target] = await Promise.all([
    supabase.from('day_totals').select('kcal').eq('local_date', date).single().overrideTypes<{ kcal: number }, { merge: false }>(),
    supabase.rpc('day_target', { p_date: date }).single().overrideTypes<{ target_kcal: number }, { merge: false }>(),
  ]);
  if (day.error) throw day.error;
  if (target.error || !target.data) throw target.error ?? new Error('no target for this day');
  const over = day.data.kcal - target.data.target_kcal;
  return over > 0 ? { meal: meal.data.id, date, plate: advice.plate_kcal, total: day.data.kcal, over } : null;
}

/** The ways to make up for the day (rules.ts `recovery`) and tomorrow's target with the first one. */
export async function recoveryFor(over: number, date: IsoDate): Promise<{ options: Recovery; tomorrowKcal: number }> {
  const user = await userId();
  const [profile, weighIn, tomorrow, adjustments] = await Promise.all([
    supabase.from('profiles').select('sex, health_conditions').eq('id', user).single().overrideTypes<{ sex: Sex; health_conditions: HealthCondition[] }, { merge: false }>(),
    supabase
      .from('weigh_ins')
      .select('weight_kg')
      .lte('local_date', date)
      .order('local_date', { ascending: false })
      .limit(1)
      .single()
      .overrideTypes<{ weight_kg: number }, { merge: false }>(),
    supabase.rpc('day_target', { p_date: addDays(date, 1) }).single().overrideTypes<{ target_kcal: number; plan_kcal: number }, { merge: false }>(),
    // f111: what is already taken off the next days counts against their room
    supabase
      .from('day_adjustments')
      .select('local_date, delta_kcal')
      .gt('local_date', date)
      .lte('local_date', addDays(date, PARAMS.carryOverMaxDays))
      .overrideTypes<{ local_date: IsoDate; delta_kcal: number }[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (weighIn.error) throw weighIn.error;
  if (tomorrow.error || !tomorrow.data) throw tomorrow.error ?? new Error('no target for tomorrow');
  if (adjustments.error) throw adjustments.error;
  const existing = Array.from({ length: PARAMS.carryOverMaxDays }, (_, i) =>
    adjustments.data.filter((a) => a.local_date === addDays(date, i + 1)).reduce((sum, a) => sum + a.delta_kcal, 0),
  );
  const options = recovery(over, tomorrow.data.plan_kcal, Math.round(weighIn.data.weight_kg * 10), PARAMS.minIntakeKcal[profile.data.sex], profile.data.health_conditions, existing);
  return { options, tomorrowKcal: tomorrow.data.target_kcal + (options.tomorrowDelta[0] ?? 0) };
}

/** "Yarın daha az ye": smaller targets on the next days, tied to the meal that went over. */
export async function applyReduction(mealId: string, date: IsoDate, deltas: readonly number[]) {
  const user = await userId();
  const { error } = await supabase
    .from('day_adjustments')
    .insert(deltas.map((delta, i) => ({ user_id: user, local_date: addDays(date, i + 1), delta_kcal: delta, source_meal_id: mealId })));
  if (error) throw error;
}
