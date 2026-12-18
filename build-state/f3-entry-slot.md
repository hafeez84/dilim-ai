# f3-entry-slot

## Lines changed

### `mobile/src/lib/day.ts`

Before:
```ts
import { mealBudget, minutesOf, openRamadanSlots, PARAMS, ramadanMealTimes, streak, type IsoDate, type MealSlot, type RamadanTimes } from './rules';
...
  next: { slot: MealSlot; time?: string; budget: number } | null;
...
    next: ramadan ? nextFast(time, fast.get(date) ?? null, logged, goal, eaten) : nextMeal(time, profile.data.meal_times, logged, goal, eaten),
```
After:
```ts
import { chooseRamadanSlot, chooseSlot, mealBudget, minutesOf, openRamadanSlots, PARAMS, ramadanMealTimes, streak, type IsoDate, type MealSlot, type MealTimes, type RamadanTimes } from './rules';
...
  next: { slot: MealSlot; time?: string; budget: number } | null;
  /** The meal a new entry belongs to (FR-030; in Ramadan mode D78 and D79), by the rule the server
   * uses. Absent in a copy stored before this field existed. */
  entrySlot?: MealSlot;
...
    next: ramadan ? nextFast(time, fast.get(date) ?? null, logged, goal, eaten) : nextMeal(time, profile.data.meal_times, logged, goal, eaten),
    entrySlot: ramadan
      ? chooseRamadanSlot(minutesOf(time), fast.get(date) ?? null, logged)
      : chooseSlot(minutesOf(time), profile.data.meal_times, logged),
```
`type MealTimes` was added to the import and `ProfileRow.meal_times` changed from `Partial<Record<MealSlot, string>>` to `MealTimes` because `tsc` rejected the first `chooseSlot` call. `logging.ts` types the same database column as `MealTimes`. No cast; `rules.ts` untouched.

### `mobile/app/scan/product.tsx`
```diff
-      await logPortion(portion, amount, label, today.next?.slot ?? 'evening_snack', product.source);
+      await logPortion(portion, amount, label, today.entrySlot ?? today.next?.slot ?? 'evening_snack', product.source);
```

### `mobile/app/add.tsx`
```diff
-  const slot = today ? (today.next?.slot ?? 'evening_snack') : null;
+  const slot = today ? (today.entrySlot ?? today.next?.slot ?? 'evening_snack') : null;
```

### `mobile/app/food/search.tsx`
```diff
-  const slot: MealSlot = today?.next?.slot ?? 'evening_snack';
+  const slot: MealSlot = today?.entrySlot ?? today?.next?.slot ?? 'evening_snack';
```

### `mobile/app/menu/[mealId].tsx`
```diff
 import { useLang } from '@/lib/onboardingStore';
+import { slotName } from '@/lib/ramadan';
 import { backToToday } from '@/lib/scanFlow';
...
-              <Text style={styles.when}>{t('meal.when', { day: weekday, slot: t(`slots.${meal.slot}`) })}</Text>
+              <Text style={styles.when}>{t('meal.when', { day: weekday, slot: slotName(t, `slots.${meal.slot}`, meal.slot) })}</Text>
```
`slotName` in `mobile/src/lib/ramadan.ts` takes `(t, key, slot, ramadan?)` and resolves a non-Ramadan slot through `t(key)`. The `slots.<slot>` key matches both the old menu call and the call in `mobile/app/scan/index.tsx`; in Ramadan mode it overrides `evening_snack` with `ramadan:slots.evening_snack`. Same key shape, no namespace mismatch.

## Checks (real last lines)

From `mobile/`, Node v24.18.0 (`source ~/.nvm/nvm.sh && nvm use`):
- `npx tsc --noEmit`: no output, `exit=0`.
- `npx expo lint`: `env: load .env` / `env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL`, `exit=0`.

From project root:
- `deno test -A --quiet mobile/src/`: `ok | 110 passed | 0 failed (751ms)`.
- `git status --short`: many files are modified/untracked in this shared working tree from other builders; the five source files above are the only files this task edited, plus this report.

## Unexpected
- `chooseSlot(minutesOf(time), profile.data.meal_times, logged)` first failed with `TS2345: Argument of type 'Partial<Record<MealSlot, string>>' is not assignable to parameter of type 'MealTimes'. Types of property 'breakfast' are incompatible. Type 'string | undefined' is not assignable to type 'string'. Type 'undefined' is not assignable to type 'string'.` Fixed by matching `logging.ts`: `ProfileRow.meal_times: MealTimes`.
