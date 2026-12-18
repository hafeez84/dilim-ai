# Story 10: what the server gives the app (Ramadan mode)

Written by the architect from the server builder's message (18 December 2026). Decision D78,
with two amendments of the same day: an entry before imsak + 30 minutes always belongs to sahur,
and without the city's times no Ramadan reminder is scheduled.

## In `supabase/functions/_shared/rules.ts` (reaches the app through `mobile/src/lib/rules.ts`)

- `type RamadanSlot = "sahur" | "iftar" | "evening_snack"`; `RAMADAN_DAY` is that order.
- `interface RamadanTimes { imsak: string; iftar: string }` ("HH:MM" or the database's "HH:MM:SS").
- `ramadanMealTimes(times | null)` → `{ sahur, iftar, evening_snack }` as "HH:MM": imsak − 45,
  iftar, iftar + 120; null uses the stand-ins.
- `chooseRamadanSlot(now /* minutes after midnight */, times | null, logged: ReadonlySet<MealSlot>)`
  → the slot of a new entry.
- `openRamadanSlots(now, times | null, logged)` → the slots still open, in the day's order.
- Budgets: `mealBudget(targetKcal, eatenKcal, openRamadanSlots(now, times, logged), slot, true)`;
  the split: `dayPlan(target, true)` (900 / 350 / 800 at 2,050).
- `servedIn(menuSlots, slot, ramadan)`: sahur takes breakfast or lunch foods, iftar lunch or
  dinner foods, the evening snack snack or evening-snack foods.
- `PARAMS`: `ramadanSahurBeforeImsakMinutes` 45, `ramadanSnackAfterIftarMinutes` 120,
  `ramadanSahurOpenAfterImsakMinutes` 30, `ramadanStandIn` `{ imsak: "05:30", iftar: "18:30" }`.
- `DaySlot` is unchanged (the normal day).

## Today's times

`supabase.from("ramadan_times").select("imsak, iftar").eq("city", profile.city).eq("day",
localDate).maybeSingle()`; values come back as "HH:MM:SS". No row (no city, a day outside the
table, or the table empty): pass null to the functions for slots and budgets, show no times, and
schedule no Ramadan meal reminder.

**The table is empty and stays empty for now**: Diyanet's site refused the one automated request
(its security block page), so the official times of Ramadan 2027 are not loaded (T144 waits for
the owner).

## `meal-advice`

`slot` also accepts `iftar` and `sahur`, for a user in Ramadan mode only; a slot outside the
user's day answers 400 `invalid`. With `slot: null` the server chooses with `chooseRamadanSlot`
and the city's times. The response's `title` for the evening snack in Ramadan mode is "Ara öğün".

## Fixture

`createReference(email, { ramadan: true })` (or `--ramadan`): Ramadan mode on, city İstanbul,
`ramadan_times` rows for İstanbul for 15 to 21 February 2027 (**test values, not Diyanet's**:
imsak 06:14 falling a minute a day, iftar 18:16 rising a minute a day), and a sahur of 800 kcal
logged at 05:10 on Monday 15 February 2027, so the iftar budget that day is 900. Exported:
`RAMADAN_DATE`, `RAMADAN_TIMES`.
