You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f32-queued-menu-meal.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: a plate photo of a menu meal taken offline keeps its menu meal

A user opens a meal of the weekly menu (board 33, `mobile/app/menu/[mealId].tsx`) and photographs the plate. The scan (`mobile/src/lib/scanFlow.ts`, read the whole file) then carries `menu: { id, slot }`: the request asks advice for that slot, and when the meal is logged `menu_meal_id` links it to the menu meal (line with `.insert({ ...mealRecord(advice, eaten), … menu_meal_id: s.menu?.id ?? null })`), so the menu shows it as eaten.

Without a connection, `analyse()` puts the photo in the queue (`enqueue` in `mobile/src/lib/offlineQueue.ts`, read it) with `image`, `takenAt` and `stubCase` only. When the connection returns, `app/_layout.tsx` calls `resumeQueued(photo)`, which builds a new scan **without `menu`**: the photo is advised for the slot the server picks by the time, and the meal is logged without `menu_meal_id`. The menu meal stays "not eaten" although the user ate it. (Noted in `specs/001-ai-dietitian-app/decisions.md`, "Notes for later packages": "a plate photo queued while offline loses its menu meal".)

### What to build
- `QueuedPhoto` gets an optional `menu` with the same shape as the scan's (`{ id: string; slot: string | null }`; reuse the scan's type rather than writing it twice if that is simple), with a one-line comment in the style of the file.
- `analyse()` passes `s.menu` to `enqueue`, and `resumeQueued` puts `photo.menu` back into the scan. Photos queued before this change have no `menu` and behave as today.
- Nothing else changes: not the queue's keys, not the timing, not the screens.
- A test, in the style of the `*.test.ts` files in `mobile/src/lib/` (they run with `deno test`; look at `scan.test.ts` and how it reaches `scanFlow.ts`, if it does): if the round trip can be tested without mocking AsyncStorage or the network (for example a small pure function that turns a scan into what is queued and back), test that a queued menu photo comes back with its `menu`, and that a photo without `menu` comes back without one. If it cannot be tested without mocks, do not add mocks: write in your notes why, and the architect checks it on the simulator.

### Files you own
`mobile/src/lib/offlineQueue.ts`, `mobile/src/lib/scanFlow.ts`, a test file in `mobile/src/lib/` if you write one, your notes. Touch nothing else: other builders work at the same time on `mobile/src/lib/day.ts`, `mobile/app/(tabs)/index.tsx`, `mobile/src/components/ContentMenu.tsx`, the translation files and `design/`.

### Checks
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint`, then from the root `deno test -A --quiet mobile/src/`: all must pass. (Do not run `scripts/check.sh` while other builders are editing: if one of its steps fails on a file that is not yours, say so and go on.)
- Do not use the simulator: another builder uses it. Do not reset the database.

### Report
Finish your notes with: the files you changed, the diff in a few lines, the commands you ran and their summary lines, and how the architect can see it on the simulator (the steps, with the development switch for "no connection" that `offlineQueue.ts` describes).
