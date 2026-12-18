// Ramadan mode on the phone (story 10, D78): the city's imsak and iftar from ramadan_times,
// switching the mode through plan-update, and the slots' names. The rules of the fasting day are
// rules.ts's (ramadanMealTimes, openRamadanSlots, chooseRamadanSlot); the reminders' plan is
// reminderPlan.ts.
import { callFunction } from './api';
import type { PlanUpdateResponse } from './profile';
import { addDays, type IsoDate, type RamadanTimes } from './rules';
import { supabase } from './supabase';

type TimesRow = { day: IsoDate; imsak: string; iftar: string };

/** The city's imsak and iftar ("HH:MM") for `days` dates from `from`; a date the table does not
 * have is missing, and so is every date without a city (the table is empty until T144). */
export async function fastTimes(city: string | null, from: IsoDate, days = 1): Promise<Map<IsoDate, RamadanTimes>> {
  if (!city) return new Map();
  const { data, error } = await supabase
    .from('ramadan_times')
    .select('day, imsak, iftar')
    .eq('city', city)
    .gte('day', from)
    .lte('day', addDays(from, days - 1))
    .overrideTypes<TimesRow[], { merge: false }>();
  if (error) throw error;
  return new Map(data.map((r) => [r.day, { imsak: r.imsak.slice(0, 5), iftar: r.iftar.slice(0, 5) }]));
}

/** Board 61's switch (contracts/api.md, `plan-update`): the server rebuilds the rest of the week's
 * menu for the new meal pattern without counting a change (FR-056). */
export const saveRamadanMode = (on: boolean) => callFunction<PlanUpdateResponse>('plan-update', { ramadan_mode: on });

/** Ramadan mode as Today last read it (day.ts), for the screens opened from it that name a slot. */
let known = false;
export const rememberRamadan = (on: boolean) => {
  known = on;
};

/** The name of a slot under `key` (each screen's own translation), except that in Ramadan mode the
 * evening snack is "Ara öğün", as board 61 names it. */
export const slotName = (t: (key: string) => string, key: string, slot: string, ramadan = known) =>
  t(ramadan && slot === 'evening_snack' ? 'ramadan:slots.evening_snack' : key);
