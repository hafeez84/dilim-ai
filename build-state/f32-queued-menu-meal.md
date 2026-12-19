# f32 queued menu meal

## Status
- Done.

## What changed
- `mobile/src/lib/offlineQueue.ts`: added exported `QueuedMenu = { id: string; slot: string | null }` and optional `menu?: QueuedMenu` on `QueuedPhoto` (with one-line comments in file style). Old queued photos have no `menu` field and parse/behave as before.
- `mobile/src/lib/scanFlow.ts`: reused `QueuedMenu` for `Scan.menu` (no duplicated shape). `analyse()` now passes `s.menu` when enqueuing an offline photo. `resumeQueued()` restores `photo.menu` into the scan (only when present). No other logic/timing/screens/keys changed.

## Files changed
- `mobile/src/lib/offlineQueue.ts`
- `mobile/src/lib/scanFlow.ts`
- `build-state/f32-queued-menu-meal.md` (this notes file)

## Diff (summary)
- offlineQueue.ts: +`QueuedMenu` type; +`menu?: QueuedMenu` on `QueuedPhoto`.
- scanFlow.ts: import `QueuedMenu`; `Scan.menu` uses `QueuedMenu`; enqueue payload includes `...(s.menu ? { menu: s.menu } : {})`; `resumeQueued` spreads `...(photo.menu ? { menu: photo.menu } : {})`.

## Commands run (real output summary)
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit` -> used node v24.18.0 (npm v11.16.0), exited 0 (no type errors).
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo lint` -> used node v24.18.0, env loaded, exited 0 (no lint errors).
- `cd /Users/hafizullahqasemi/apps/dilim-ai && deno test -A --quiet mobile/src/` -> `ok | 181 passed | 0 failed (1s)`.

Did not run `scripts/check.sh` (other builders editing concurrently, per instructions).

## Test
- No new automated test added. Reason: `offlineQueue.ts` and `scanFlow.ts` both have top-level RN/Expo imports (`react-native`, `@react-native-async-storage/async-storage`, `expo-router`, `expo-image-manipulator`, supabase, etc.), so neither module can be imported by `deno test` without mocks. The requested round trip is a plain data shape carry-through (store `menu` in queued payload, restore it into scan); adding mocks would be against instructions. Architect can verify on simulator.

## Simulator verification (for architect)
Uses the development "no connection" switch documented in `mobile/src/lib/offlineQueue.ts` (`devOffline.on = true`).

1. Open app on simulator, sign in to a user that has a weekly menu, open a menu meal (board 33, `mobile/app/menu/[mealId].tsx`) and tap "Yerken tabağı çek" / take-plate-photo path so the scan starts with that menu meal.
2. Before taking/sending the photo, enable offline dev switch (e.g. via debug console / `app-eval` style: set `mod("src/lib/offlineQueue.ts").devOffline.on = true`) so `meal-advice` is treated as offline.
3. Take a plate photo and confirm it: analyse fails as offline, photo is queued, board 83 offline gate shows.
4. Turn the switch off (`devOffline.on = false`) and tap "Tekrar dene" (or wait for foreground/15s check). The queued photo resumes and is sent.
5. Expected: the advice/log flow completes for that same menu meal slot, and the logged meal is linked to the menu meal (`menu_meal_id` set) so the menu shows it as eaten. Before this fix the resumed photo lost `menu` and the menu meal stayed not eaten.
6. Also confirm a photo taken outside a menu meal (normal camera flow, no menu) still queues/resumes and logs with no `menu_meal_id` (unchanged behavior).

## Assumptions / notes
- `QueuedMenu` shape matches existing scan menu (`{ id: string; slot: string | null }`) and is exported from offlineQueue to avoid duplicating the shape.
- Only the queue payload and resume path carry `menu`; queue key/timing/screens untouched.
