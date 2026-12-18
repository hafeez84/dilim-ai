You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. This is a small, exact change to five files in `mobile/`; do only what is written here, touch no other file, install nothing, do not commit, do not reset the database, do not start or stop any server.

## Why

Three screens put a new entry into "the next meal's slot". The rule for the slot of a new entry is a different one (the functions `chooseSlot` and, in Ramadan mode, `chooseRamadanSlot` of `mobile/src/lib/rules.ts`; `mobile/src/lib/logging.ts` already uses them, see its function `logManual`). The two can differ, for example for a second entry shortly before imsak in Ramadan mode. The fix: Today's data carries the slot of a new entry, computed once with the rule, and the three screens read it.

## The changes

### 1. `mobile/src/lib/day.ts`

a. The import from `'./rules'` lists `mealBudget, minutesOf, openRamadanSlots, PARAMS, ramadanMealTimes, streak, type IsoDate, type MealSlot, type RamadanTimes`. Add `chooseRamadanSlot` and `chooseSlot` to it, keeping the list in alphabetical order as it is now.

b. In the type `Today`, directly after the field `next: { slot: MealSlot; time?: string; budget: number } | null;`, add:

```ts
  /** The meal a new entry belongs to (FR-030; in Ramadan mode D78 and D79), by the rule the server
   * uses. Absent in a copy stored before this field existed. */
  entrySlot?: MealSlot;
```

c. In the function that builds the `Today` object, the returned object has the line
`next: ramadan ? nextFast(time, fast.get(date) ?? null, logged, goal, eaten) : nextMeal(time, profile.data.meal_times, logged, goal, eaten),`
Directly after that line add:

```ts
    entrySlot: ramadan
      ? chooseRamadanSlot(minutesOf(time), fast.get(date) ?? null, logged)
      : chooseSlot(minutesOf(time), profile.data.meal_times, logged),
```

The variables `time`, `fast`, `date`, `logged` and `profile` are already in scope there (the line above uses them). If the type checker complains about an argument's type, do not cast and do not change `rules.ts`: read how `mobile/src/lib/logging.ts` calls the same two functions and match it; if it still fails, stop and report the exact error.

### 2. The three screens

Replace the expression that picks the slot, keeping the old expression as the fallback for a stored copy without the new field:

- `mobile/app/scan/product.tsx`: `today.next?.slot ?? 'evening_snack'` becomes `today.entrySlot ?? today.next?.slot ?? 'evening_snack'`
- `mobile/app/add.tsx`: `(today.next?.slot ?? 'evening_snack')` becomes `(today.entrySlot ?? today.next?.slot ?? 'evening_snack')`
- `mobile/app/food/search.tsx`: `today?.next?.slot ?? 'evening_snack'` becomes `today?.entrySlot ?? today?.next?.slot ?? 'evening_snack'`

Each of these expressions occurs once in its file. Change nothing else in these files.

### 3. `mobile/app/menu/[mealId].tsx`

In Ramadan mode the evening snack is called "Ara öğün", and the other screens get the name from the helper `slotName` of `mobile/src/lib/ramadan.ts` (see how `mobile/app/scan/index.tsx` uses it: `slotName(t, \`slots.${slot}\`, slot)`).

a. Add the import `import { slotName } from '@/lib/ramadan';` in its alphabetical place among the `@/lib/...` imports (after the `@/lib/onboardingStore` import and before `@/lib/scanFlow`).

b. The line
`<Text style={styles.when}>{t('meal.when', { day: weekday, slot: t(\`slots.${meal.slot}\`) })}</Text>`
becomes
`<Text style={styles.when}>{t('meal.when', { day: weekday, slot: slotName(t, \`slots.${meal.slot}\`, meal.slot) })}</Text>`

Before you write it, open `mobile/src/lib/ramadan.ts` and read `slotName`: check that the key you pass is in the form the helper expects for this file's translation namespace (compare with the call in `mobile/app/scan/index.tsx`, which uses the same kind of key). If the namespaces differ so that the call would look up a wrong key, stop and report instead of guessing.

## Checks (run them and paste the real last lines)

From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`):
- `npx tsc --noEmit`
- `npx expo lint`

From the project root:
- `deno test -A --quiet mobile/src/`
- `git status --short` (your changes must be only the five files above and your report)

## Report

Write `build-state/f3-entry-slot.md` with: the exact lines before and after in each file, the output of each check, and anything unexpected. Keep it short.
