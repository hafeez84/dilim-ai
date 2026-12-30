// The dietitian's list in the app (D143, D152 to D154; boards 168 to 179): the photo kept on the
// phone until the account exists, the calls of list-read and list-swap (contracts/api.md), the
// confirmed list and the day's swaps straight from their tables through row-level security, and
// logging an option as a meal. Every calorie is the server's or dietitianList.ts's (food x multiple).
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';

import { callFunction } from './api';
import { dayRange, listDay, type DaySwap, type ListDay, type ListFood, type ListItem, type ListSlot, type Swap } from './dietitianList';
import { itemRow, portionOf, type Lang } from './foodList';
import { amountText, foodsWhere, logStored } from './foods';
import type { LoggedMeal } from './listView';
import type { IsoDate, MealSlot, Sex } from './rules';
import { useSession } from './session';
import { supabase } from './supabase';

export type { ListItem, ListSlot, Swap } from './dietitianList';
export { correctLine, replacedIndex } from './dietitianList';

// ------------------------------------------------------------------------- the photo (169, 170)

const PHOTO_KEY = 'dilim.listPhoto';
/** As a plate photo (scanFlow.ts): 1,568 pixels on the long edge, JPEG. */
const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.8;

/** Board 169/170: the photo resized and saved on the phone (the cache folder); its address is kept
 * until the account exists and the list is read (D154 (2)). The photo never leaves the phone before. */
export async function keepListPhoto(uri: string, width: number, height: number): Promise<void> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_EDGE) context.resize(width >= height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  context.release();
  image.release();
  await SecureStore.setItemAsync(PHOTO_KEY, saved.uri);
}

/** "Galeriden seç" (boards 169, 170; D155 (3)): a photo from the phone's library, kept as a taken one.
 * False when the user closes the picker. */
export async function pickListPhoto(): Promise<boolean> {
  const picked = await launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
  const photo = picked.canceled ? undefined : picked.assets[0];
  if (!photo) return false;
  await keepListPhoto(photo.uri, photo.width, photo.height);
  return true;
}
export const pendingListPhoto = () => SecureStore.getItemAsync(PHOTO_KEY).catch(() => null);
export const dropListPhoto = () => SecureStore.deleteItemAsync(PHOTO_KEY).catch(() => undefined);

async function photoBase64(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  const image = await context.renderAsync();
  const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  context.release();
  image.release();
  if (!base64) throw new Error('the list photo has no data');
  return base64;
}

// ------------------------------------------------------------------------------- reading (171)

export type ReadList = { id: string; week: string | null; notes: string[]; slots: ListSlot[]; day_kcal: { min: number; max: number }; to_check: number };

/** The list read last, for the check screen (board 172) and its corrections (173). */
let reading: ReadList | null = null;
export const currentReading = () => reading;
export function setReading(next: ReadList) {
  reading = next;
}

/** list-read with the kept photo. `stubCase` as in mealAdvice (development builds only). */
export async function readKeptPhoto(uri: string, stubCase?: string) {
  const data = await photoBase64(uri);
  const result = await callFunction<ReadList>(
    'list-read',
    { kind: 'photo', image: { media_type: 'image/jpeg', data } },
    __DEV__ && stubCase ? { 'x-stub-case': stubCase } : undefined,
  );
  if (result.ok) {
    reading = result.data;
    void refreshList(); // Today offers to finish the check if the user leaves it (D155 (5))
  }
  return result;
}

/** Board 173: one corrected line, matched and counted by the server without a model. */
export const readLine = (text: string) => callFunction<{ item: ListItem }>('list-read', { kind: 'line', text });

// ------------------------------------------------------------------------------- the list (177)

export type StoredList = { id: string; week: string | null; notes: string[]; slots: ListSlot[]; confirmed_at: string };

/** `unfinished`: the newest list is read but not confirmed (D155 (5)); Today offers to finish its check. */
type State = { userId: string | null; list: StoredList | null; unfinished: ReadList | null; loaded: boolean };
let state: State = { userId: null, list: null, unfinished: null, loaded: false };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Reads the user's confirmed list (at most one, 0024) and the newest list if it is only read;
 * without a connection the last ones stay. */
export async function refreshList(): Promise<void> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id ?? null;
  if (!userId) return set({ userId: null, list: null, unfinished: null, loaded: false });
  const [confirmed, newest] = await Promise.all([
    supabase
      .from('dietitian_lists')
      .select('id, week, notes, slots, confirmed_at')
      .eq('status', 'confirmed')
      .maybeSingle()
      .overrideTypes<StoredList | null, { merge: false }>(),
    supabase
      .from('dietitian_lists')
      .select('id, week, notes, slots, status')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .overrideTypes<(Omit<StoredList, 'confirmed_at'> & { status: string }) | null, { merge: false }>(),
  ]);
  const same = state.userId === userId;
  // Without a connection the last list stays (a first read shows the Dilim AI plan's Today).
  if (confirmed.error || newest.error) return set({ userId, list: same ? state.list : null, unfinished: same ? state.unfinished : null, loaded: true });
  const row = newest.data;
  const unfinished =
    row?.status === 'read'
      ? { id: row.id, week: row.week, notes: row.notes, slots: row.slots, day_kcal: dayRange(row.slots), to_check: row.slots.flatMap((s) => s.options.flatMap((o) => o.items)).filter((i) => i.status !== 'ok').length }
      : null;
  set({ userId, list: confirmed.data, unfinished, loaded: true });
}

/** The list read but not confirmed (D155 (5)): null when the newest list is confirmed or set aside. */
export function useUnfinishedList(): ReadList | null {
  const userId = useSession().session?.user.id;
  const current = useSyncExternalStore(subscribe, () => state);
  return current.loaded && current.userId === userId ? current.unfinished : null;
}

/** The signed-in user's confirmed list: undefined until read, null for a user of the Dilim AI plan. */
export function useActiveList(): StoredList | null | undefined {
  const userId = useSession().session?.user.id;
  const current = useSyncExternalStore(subscribe, () => state);
  const loaded = current.loaded && current.userId === userId;
  useEffect(() => {
    if (userId && !loaded) void refreshList();
  }, [userId, loaded]);
  return loaded ? current.list : undefined;
}

/** "Listeyi onayla" (board 172): the list as checked becomes the one in force; the one before is
 * set aside first (contracts/api.md, one confirmed list per user). */
export async function confirmList(list: ReadList): Promise<void> {
  const now = new Date().toISOString();
  const old = await supabase.from('dietitian_lists').update({ status: 'replaced', replaced_at: now }).eq('status', 'confirmed').neq('id', list.id);
  if (old.error) throw old.error;
  const done = await supabase.from('dietitian_lists').update({ slots: list.slots, status: 'confirmed', confirmed_at: now }).eq('id', list.id);
  if (done.error) throw done.error;
  reading = null;
  await dropListPhoto();
  await refreshList();
}

/** Board 178 "Dilim AI planına geç": the list is kept, no longer in force. */
export async function leaveList(id: string): Promise<void> {
  const { error } = await supabase.from('dietitian_lists').update({ status: 'replaced', replaced_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
  await refreshList();
}

// ------------------------------------------------------------------------------- swaps (175)

export const swapsFor = (listId: string, slot: number, option: number, item: number) =>
  callFunction<{ item: { food_id: string | null; group: string; kcal: number | null }; swaps: Swap[] }>('list-swap', { list_id: listId, slot, option, item });

/** A swap picked for today (list_swaps; the list itself never changes). */
export async function saveSwap(listId: string, date: IsoDate, at: Omit<DaySwap, 'food_id' | 'multiple'>, swap: Swap): Promise<void> {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new Error('no session');
  const { error } = await supabase
    .from('list_swaps')
    .upsert({ user_id: userId, list_id: listId, local_date: date, ...at, food_id: swap.food_id, multiple: swap.multiple }, { onConflict: 'list_id,local_date,slot,option,item' });
  if (error) throw error;
}

// ---------------------------------------------------------------------------------- the day (174)

const FOOD_COLUMNS = 'id, slug, name_tr, category, exchange_group, menu_slots, contains, portion_label_tr, portion_g, kcal, sodium_mg';

export type ListDayData = {
  swaps: DaySwap[];
  /** The meals of the list's week so far, with their foods (board 177's counts, the options eaten today). */
  meals: LoggedMeal[];
  foods: Map<string, ListFood>;
  /** For the rules module's minimum intake (D153 (2)). */
  sex: Sex;
};

/** The day's swaps, the week's meals and the foods the list and the swaps name. */
export async function loadListDay(list: StoredList, from: IsoDate, date: IsoDate): Promise<ListDayData> {
  const [swaps, meals, profile] = await Promise.all([
    supabase.from('list_swaps').select('slot, option, item, food_id, multiple').eq('list_id', list.id).eq('local_date', date).overrideTypes<DaySwap[], { merge: false }>(),
    supabase
      .from('meals')
      .select('local_date, slot, eaten_at, meal_items(food_id)')
      .gte('local_date', from)
      .lte('local_date', date)
      .overrideTypes<{ local_date: string; slot: string; eaten_at: string; meal_items: { food_id: string | null }[] }[], { merge: false }>(),
    supabase.from('profiles').select('sex').single().overrideTypes<{ sex: Sex }, { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (swaps.error) throw swaps.error;
  if (meals.error) throw meals.error;
  const daySwaps = swaps.data.map((s) => ({ ...s, multiple: Number(s.multiple) }));
  const ids = [...new Set([...list.slots.flatMap((s) => s.options.flatMap((o) => o.items.flatMap((i) => i.food_id ?? []))), ...daySwaps.map((s) => s.food_id)])];
  const foods = await supabase.from('foods').select(FOOD_COLUMNS).in('id', ids).overrideTypes<ListFood[], { merge: false }>();
  if (foods.error) throw foods.error;
  return {
    swaps: daySwaps,
    meals: meals.data.map((m) => ({ slot: m.slot, date: m.local_date, time: m.eaten_at.slice(11, 16), foodIds: m.meal_items.flatMap((i) => i.food_id ?? []) })),
    foods: new Map(foods.data.map((f) => [f.id, { ...f, portion_g: Number(f.portion_g) }])),
    sex: profile.data.sex,
  };
}

/** "Listene göre" and the rest of the ring (D153 (2)), by dietitianList.ts. */
export const dayOfList = (
  list: StoredList,
  day: { picks: readonly { slot: number; option: number }[]; swaps: readonly DaySwap[]; logged: readonly { slot: number | null; kcal: number }[] },
  foods: ReadonlyMap<string, ListFood>,
  sex: Sex,
): ListDay => listDay(list.slots, day, foods, sex);

/** One line of an option as Today shows it: the dietitian's line, or today's swap in its place. */
export type ShownLine = { item: ListItem; swap: DaySwap | undefined; food: ListFood | undefined; kcal: number | null };

/** An option's lines with today's swaps and the option's calories (food x multiple, summed before
 * rounding as list-read does); a line that is not counted shows no calories. */
export function optionToday(
  option: ListSlot['options'][number],
  at: { slot: number; option: number },
  swaps: readonly DaySwap[],
  foods: ReadonlyMap<string, ListFood>,
): { lines: ShownLine[]; kcal: number } {
  let total = 0;
  const lines = option.items.map((item, i) => {
    const swap = swaps.find((w) => w.slot === at.slot && w.option === at.option && w.item === i);
    const food = foods.get(swap?.food_id ?? item.food_id ?? '');
    const multiple = swap?.multiple ?? (item.status === 'ok' ? item.multiple : null);
    const exact = food && multiple !== null ? food.kcal * multiple : null;
    if (exact !== null) total += exact;
    return { item, swap, food, kcal: exact === null ? null : Math.round(exact) };
  });
  return { lines, kcal: Math.round(total) };
}

/** The food a line is eaten as: today's swap, else the matched food, else the name as written. */
export const listFoodName = (item: ListItem, foods: ReadonlyMap<string, ListFood>, swap?: DaySwap) =>
  foods.get(swap?.food_id ?? item.food_id ?? '')?.name_tr ?? item.name;

/** "Yedim" (board 174): the option's counted lines as one meal of the slot's kind, each line's food
 * at its multiple, a swapped line as the swap's food. */
export async function logOption(title: string, kind: MealSlot, items: readonly ListItem[], swaps: ReadonlyMap<number, DaySwap>, lang: Lang): Promise<void> {
  const lines = items.flatMap((item, i) => {
    const swap = swaps.get(i);
    if (swap) return [{ food_id: swap.food_id, multiple: swap.multiple, label: null }];
    if (item.status !== 'ok' || !item.food_id || item.multiple === null) return [];
    return [{ food_id: item.food_id, multiple: item.multiple, label: item.amount !== null && item.unit ? `${item.amount} ${item.unit}` : null }];
  });
  const foods = new Map((await foodsWhere('id', lines.map((l) => l.food_id))).map((f) => [f.id, f]));
  const rows = lines.flatMap(({ food_id, multiple, label }) => {
    const food = foods.get(food_id);
    if (!food) return [];
    const portion = portionOf(food, lang);
    return [itemRow(portion, multiple, label ?? (multiple === 1 ? portion.label : amountText(portion, multiple, lang)))];
  });
  if (rows.length === 0) throw new Error('nothing on this option can be counted');
  await logStored(title, rows, kind);
}
