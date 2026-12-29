// The pure parts of the dietitian's list in the app (D152, D153; boards 172 to 179): which slot
// Today shows, which slot and option a logged meal belongs to, the week's counts of board 177,
// the options folded as board 174 draws them, and the numbers the dietitian's notes carry (water,
// the hours before sleep). No imports, so `deno test` runs it as it is; list.ts does the I/O and
// dietitianList.ts (the server's module) counts every calorie.

/** The parts of a stored list slot this file reads (dietitianList.ts ListSlot). */
export type Slot = {
  title: string;
  kind: string | null;
  start: string | null;
  end: string | null;
  options: { days_min: number | null; days_max: number | null; kcal: number; items: { name: string; food_id: string | null; fixed: boolean; unit: string | null }[] }[];
};

/** A logged meal of the list's days: its meal slot, local date and time, and its items' foods. */
export type LoggedMeal = { slot: string; date: string; time: string; foodIds: readonly string[] };

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / DAY_MS;
const isoOf = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** The list slot a meal logged at `time` with meal slot `kind` belongs to: the last slot of that
 * kind that has started by then, else the first of that kind; null outside the list. */
export function slotOfMeal(slots: readonly Slot[], kind: string, time: string): number | null {
  let found: number | null = null;
  slots.forEach((slot, i) => {
    if (slot.kind !== kind) return;
    if (found === null || (slot.start !== null && slot.start <= time)) found = i;
  });
  return found;
}

/** The option a meal was eaten as: the one sharing the most foods with it (a swap changes one food,
 * the others still match); null when none shares a food. */
export function optionOfMeal(slot: Slot, foodIds: readonly string[]): number | null {
  let best: number | null = null;
  let most = 0;
  slot.options.forEach((option, i) => {
    const shared = option.items.filter((item) => item.food_id !== null && foodIds.includes(item.food_id)).length;
    if (shared > most) [best, most] = [i, shared];
  });
  return best;
}

/** The slot Today shows (boards 174, 179): the first meal slot not logged today whose time has not
 * passed (its end, else its start), else the last one not logged; null when every meal is logged. */
export function currentSlot(slots: readonly Slot[], logged: ReadonlySet<number>, time: string): number | null {
  const open = slots.map((slot, i) => ({ slot, i })).filter(({ slot, i }) => slot.kind !== null && !logged.has(i));
  const due = open.find(({ slot }) => (slot.end ?? slot.start ?? '23:59') >= time);
  return (due ?? open[open.length - 1])?.i ?? null;
}

/** The list's week (board 177, "24–30 Aralık"): seven days from the day it was confirmed. */
export function listWeek(confirmedOn: string, today: string): { start: string; end: string } {
  const from = dayNumber(confirmedOn);
  const start = from + Math.max(0, Math.floor((dayNumber(today) - from) / 7)) * 7;
  return { start: isoOf(start), end: isoOf(start + 6) };
}

/** Days of the week (`from` to `to`, inclusive) on which each option of each slot was eaten:
 * counts[slot][option]. A day counts once per slot. */
export function weekCounts(slots: readonly Slot[], meals: readonly LoggedMeal[], from: string, to: string): number[][] {
  const seen = slots.map((slot) => slot.options.map(() => new Set<string>()));
  for (const meal of meals) {
    if (meal.date < from || meal.date > to) continue;
    const s = slotOfMeal(slots, meal.slot, meal.time);
    const slot = s === null ? undefined : slots[s];
    const o = slot ? optionOfMeal(slot, meal.foodIds) : null;
    if (s !== null && o !== null) seen[s]?.[o]?.add(meal.date);
  }
  return seen.map((options) => options.map((days) => days.size));
}

/** An option as Today and board 177 show it: an option the list gives no frequency that differs
 * from an earlier option with a frequency in one line only is folded into it as "ya da …" on that line (board 174:
 * "Izgara tavuk göğsü · ya da ızgara hindi"). */
export type ShownOption = { index: number; or: Map<number, string> };

export function foldOptions(slot: Slot): ShownOption[] {
  const shown: ShownOption[] = [];
  slot.options.forEach((option, index) => {
    const into = option.days_min === null && option.days_max === null
      ? shown.find((s) => {
          const other = slot.options[s.index]!;
          if (other.days_max === null && other.days_min === null) return false;
          if (other.items.length !== option.items.length) return false;
          return option.items.filter((item, i) => item.name !== other.items[i]?.name).length === 1;
        })
      : undefined;
    if (!into) return void shown.push({ index, or: new Map() });
    const other = slot.options[into.index]!;
    const line = option.items.findIndex((item, i) => item.name !== other.items[i]?.name);
    into.or.set(line, option.items[line]!.name);
  });
  return shown;
}

/** Every line of the option is fixed ("Sabit", board 179). */
export const allFixed = (option: Slot['options'][number]) => option.items.length > 0 && option.items.every((item) => item.fixed);

const DRINK_UNITS = ['bardak', 'su bardağı', 'çay bardağı', 'fincan', 'sb', 'çb'];
/** Every line is measured in a glass or cup: the button says "İçtim" (board 179). */
export const isDrink = (option: Slot['options'][number]) =>
  option.items.length > 0 && option.items.every((item) => DRINK_UNITS.includes((item.unit ?? '').toLocaleLowerCase('tr')));

/** The water goal a note sets ("Günde en az 2,5 litre su" → 2,500 ml); null without one. */
export function waterNoteMl(notes: readonly string[]): number | null {
  for (const note of notes) {
    if (!/\bsu\b/iu.test(note)) continue;
    const litres = /(\d+(?:[.,]\d+)?)\s*(?:litre|lt|l)\b/iu.exec(note);
    if (litres) return Math.round(Number(litres[1]!.replace(',', '.')) * 1000);
    const ml = /(\d+)\s*ml\b/iu.exec(note);
    if (ml) return Number(ml[1]);
  }
  return null;
}

/** The note that ends eating before sleep ("Uyumadan 2 saat önce yemeyi bitir") and its hours. */
export function sleepNote(notes: readonly string[]): { note: string; hours: number } | null {
  for (const note of notes) {
    const m = /uyumadan\s+(\d+)\s*saat/iu.exec(note);
    if (m) return { note, hours: Number(m[1]) };
  }
  return null;
}

/** "21:00" plus 2 hours: "23:00" (on a clock, past midnight wraps). */
export function addHours(time: string, hours: number): string {
  const h = (Number(time.slice(0, 2)) + hours) % 24;
  return `${String(h).padStart(2, '0')}${time.slice(2)}`;
}

/** "19:00" as the boards write it, "19.00". */
export const clock = (time: string) => time.replace(':', '.');

/** The days of an option ("4 gün", "2–3 gün"): the largest; null without a frequency. */
export const optionDays = (option: Slot['options'][number]) => option.days_max ?? option.days_min;

/** "3'ü", "1'i": the possessive ending of a count of days ("4 günden 3'ü yendi"). */
export function trOf(count: number): string {
  const word = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'][count % 10] ?? '';
  const vowel = [...word].reverse().find((c) => 'aıoueiöü'.includes(c)) ?? 'i';
  const ending = ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' } as Record<string, string>)[vowel] ?? 'i';
  return `${count}'${'aıoueiöü'.includes(word.slice(-1)) ? 's' : ''}${ending}`;
}

/** A time with its Turkish case ending, said as the boards write it: "21.00'de", "23.00'ten",
 * "19.30'da"; the ending follows the last word said (the hour on the hour, else the minutes). */
export function trTime(time: string, ending: 'locative' | 'ablative'): string {
  const [hh = '0', mm = '00'] = time.split(':');
  const n = Number(mm === '00' ? hh : mm);
  const words = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  const tens = ['sıfır', 'on', 'yirmi', 'otuz', 'kırk', 'elli'];
  const word = n % 10 ? words[n % 10]! : tens[Math.floor(n / 10)]!;
  const back = /[aıou][^aıoueiöü]*$/.test(word);
  const hard = /[çfhkpsşt]$/.test(word);
  const suffix = ending === 'locative' ? `${hard ? 't' : 'd'}${back ? 'a' : 'e'}` : `${hard ? 't' : 'd'}${back ? 'an' : 'en'}`;
  return `${clock(time)}'${suffix}`;
}
