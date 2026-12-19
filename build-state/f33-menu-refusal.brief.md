You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f33-menu-refusal.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: a refused menu request leaves nothing behind and says why (decision D94)

Read decision D94 in `specs/001-ai-dietitian-app/decisions.md` first.

### 1. The server: `dislike` writes its note only once the request is allowed
In `supabase/functions/menu/handler.ts`, `dislike(...)` (read the whole function, and the comment above `createHandler` about "the checks before an AI call") inserts the avoid note into `dietitian_notes` **before** `checkBeforeAi(userId, "menu", localDate)`. When that check refuses (consent withdrawn, no subscription, the menu's daily cap of 5 in `_shared/config.ts`), the request fails but the note stays written.

Change the order so that:
- the meal, the menu, the user, the food list and the plan are read as now;
- if the meal needs a new dish (it is in `plan.fill`), `checkBeforeAi` runs **before** the note is written; a refusal throws as now and nothing is written;
- the note is then written exactly as now (same key, text, effect, same handling of 23505 and 23514), also for a meal that needs no new dish (the early `return accepted(...)` path keeps writing it: a dislike of a past meal is still remembered, it calls no model);
- the prompt's `avoid` still includes the disliked dish (it is added explicitly already: `[...new Set([...avoid, main.key])]`), so reading the notes before writing the new one changes nothing for the prompt. Check that, and say in your notes whether `notes` (passed to `env.start`) must contain the new note; if it must, read the notes after writing it, as now.
- Look at `generate` and `change` in the same file: does either write anything before its `checkBeforeAi`? Only report it in your notes; do not change them.

Test, in `supabase/tests/functions/menu.test.ts` next to the step `dislike replaces one meal, writes the note, is not counted, and the dish stays away` (read how it sets up the user, posts to the function and reads the notes): a new step in which the dislike is refused by the daily cap (bring the user to the cap the way other tests of this file or of `supabase/tests/functions/` do, for example by inserting `ai_calls` rows for today with the service role; read how `checkDailyCap` in `supabase/functions/_shared/guard.ts` counts) and then: the answer is the `daily_limit` error, and **no** `menu_avoid_…` note was written. Write the step so that it fails against the old order (the note was written first); say in your notes how you saw it fail (run it once before changing `handler.ts`).

Format with `deno fmt --config supabase/functions/deno.json <files>` (never plain `deno fmt`). Run `deno check` and `deno lint` with the same config, and the function test: `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts` (the local stack and the functions are running; you may not reset the database; if the test needs a reset to pass, say so and stop).

### 2. The app: `daily_limit` gets its own line on the menu screens
`mobile/src/lib/menu.ts` has `errorShown(error)`, which handles offline, subscription, consent and sign-in; everything else makes the screens show the general error line `t('error')` ("Bir sorun oldu. Tekrar dene.") on the menu tab (`mobile/app/(tabs)/menu.tsx`, the state `problem` and `ErrorLine`) and on the menu meal (`mobile/app/menu/[mealId].tsx`, the state `error`).
- When the error is `daily_limit`, both screens show instead, in the same place and the same style, the text of a new key `limit` in `mobile/src/i18n/{tr,en,de}/menu.json`:
  - tr: `Bugünlük menü hakkın doldu. Yarın yeniden deneyebilirsin.`
  - en: `You've used today's menu requests. You can try again tomorrow.`
  - de: `Deine Menü-Anfragen für heute sind aufgebraucht. Du kannst es morgen wieder versuchen.`
- Simplest way: the screens keep which line to show (the general one or the limit one) instead of a boolean; one small exported helper in `menu.ts` that says which line an error gets, tested in the style of `mobile/src/lib/menuWeek.test.ts` if it is a pure function. Do not change `errorShown`'s other cases. The menu's development presets (`preset === 'error'` in `menu.tsx`) keep working.
- `mobile/src/i18n/keys.test.ts` and `texts.test.ts` must pass.

### Files you own
`supabase/functions/menu/handler.ts`, `supabase/tests/functions/menu.test.ts`, `mobile/src/lib/menu.ts`, a test file next to it if you write one, `mobile/app/(tabs)/menu.tsx`, `mobile/app/menu/[mealId].tsx`, `mobile/src/i18n/{tr,en,de}/menu.json`, your notes. Touch nothing else: other builders work at the same time on `mobile/src/lib/day.ts`, `mobile/app/(tabs)/index.tsx`, `mobile/src/components/ContentMenu.tsx`, `mobile/src/lib/offlineQueue.ts`, `mobile/src/lib/scanFlow.ts`, other translation files and `design/`. Do not use the simulator.

### Checks
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint`, and from the root `deno test -A --quiet mobile/src/`: all pass.
- The server checks above.

### Report
Finish your notes with: the files you changed, the new order of `dislike` in a few lines, how you saw the new test fail before the change and pass after, the commands and their summary lines, and what you found in `generate` and `change`.
