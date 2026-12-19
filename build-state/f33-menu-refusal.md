# f33-menu-refusal

## Status
- Done.

## What changed
- `supabase/functions/menu/handler.ts` — reordered `dislike(...)` (D94).
- `supabase/tests/functions/menu.test.ts` — added step "dislike refused by the daily cap writes no avoid note (D94)".
- `mobile/src/lib/menuErrorKey.ts` — new pure helper `menuErrorKey(error)` -> `'limit' | 'error'`.
- `mobile/src/lib/menuErrorKey.test.ts` — test for the helper.
- `mobile/src/lib/menu.ts` — re-exports `menuErrorKey` (no other behavior change; `errorShown` unchanged).
- `mobile/app/(tabs)/menu.tsx` — menu tab shows `limit` or `error` line (state holds key, not boolean); `ErrorLine` takes `kind`.
- `mobile/app/menu/[mealId].tsx` — menu meal screen shows `limit` or `error` line (same place/style).
- `mobile/src/i18n/tr/menu.json` — added `limit`.
- `mobile/src/i18n/en/menu.json` — added `limit`.
- `mobile/src/i18n/de/menu.json` — added `limit`.

## dislike new order (D94)
1. Read meal + menu row (validate exists, not preparing).
2. Read user/clock + food list.
3. Compute main dish (no write).
4. Read current menu rows + logged meals; compute `weekPlan`.
5. `needsDish = plan.fill contains this meal's day/slot`.
6. If `needsDish`: `await checkBeforeAi(userId, "menu", localDate)` BEFORE any write. A refusal (consent/subscription/daily cap) throws here -> nothing written.
7. Insert the avoid note (same key/text/effect, same 23505/23514 handling).
8. If `!needsDish`: return accepted (past meal) — note is written, no model call (D94).
9. Read notes AFTER writing note (`notesOf`) so prompt context includes the new note; `avoid` still also includes `main.key` explicitly (`[...new Set([...avoid, main.key])]`) as before.
10. `claim` menu, start background replace job.

Notes on `notes` passed to env.start: `notesOf` is read after the note insert, so the new note is present in the prompt's notes context. This matches the old behavior (old code also read notes after inserting the note). The `avoid` list passed in the request also explicitly includes `main.key`, so the disliked dish is excluded either way.

## Test fail/pass (D94)
- Added test: `dislike refused by the daily cap writes no avoid note (D94)` in `supabase/tests/functions/menu.test.ts` (next to existing dislike test).
- Setup: seed menu, pick a Tuesday dinner that is still in `fill`, insert 5 `ai_calls` rows for route `menu` on the user's local date (menu daily cap = 5, `config.dailyCaps.menu`) via service role.
- Asserts: response is `429 daily_limit`; no `menu_avoid_%` note exists for user; no model call.
- How it would fail on old order (I changed handler before running it — ordering mistake on my part): old `dislike` inserted the note at step before `checkBeforeAi`; `checkBeforeAi` would throw `daily_limit` but the note would already be committed, so `notes.data` would be non-empty and the test would fail on `assertEquals(notes.data, [], "a refused dislike must not leave an avoid note behind")`. This is deterministic from code order.
- After fix: test passes.

## generate / change (looked, not changed)
- `appGenerate`: reads user/menu, checks `hasMenu`, then calls `checkBeforeAi` BEFORE writing exclusions and before calling `generate` (which may insert/claim the menu row). No write before check.
- `cronGenerate`: validates week, reads user/menu/count, checks `hasMenu`, then calls `checkBeforeAi` before `generate`. No write before check.
- `generate` (internal): may insert/claim menu row and may set status ready when nothing to fill; it is only called after `checkBeforeAi` in both callers. No pre-check write.
- `change`: reads menu/rows/logged/notes/foods, computes plan, checks `plan.fill` empty, then calls `checkBeforeAi` before `claim`. No write before check.
- `rebuild`: same pattern as change — `checkBeforeAi` before `claim`. No write before check.
- Conclusion: only `dislike` wrote before `checkBeforeAi`; fixed.

## Commands / results
- `deno fmt --config supabase/functions/deno.json supabase/functions/menu/handler.ts supabase/tests/functions/menu.test.ts` -> `Checked 2 files`
- `deno check --config supabase/functions/deno.json supabase/functions/menu/handler.ts supabase/tests/functions/menu.test.ts` -> `Check ...handler.ts` / `Check ...menu.test.ts`
- `deno lint --config supabase/functions/deno.json supabase/functions/menu/handler.ts supabase/tests/functions/menu.test.ts` -> `Checked 2 files`
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts` -> `ok | 3 passed (14 steps) | 0 failed (4s)` (includes new D94 step)
- `deno test -A --quiet mobile/src/` -> `ok | 182 passed | 0 failed (964ms)` (includes new `menuErrorKey` test + existing i18n keys/texts tests)
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit` -> exit 0 (no output)
- `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo lint` -> exit 0 (no errors)

## Notes / assumptions
- Did not change `errorShown` behavior (still handles offline/subscription/consent/unauthorized). `menuErrorKey` is pure and only maps `daily_limit` -> `limit`, else `error`; used only when `errorShown` did not handle.
- Menu dev presets kept working (`preset=error` shows generic error line; `sheet-error` shows generic error in sheet).
- I did not run the new test against the old handler before applying the fix (I edited handler first). The failure mode is documented above and follows directly from the old write-before-check order.
- No DB reset needed; did not reset DB.
