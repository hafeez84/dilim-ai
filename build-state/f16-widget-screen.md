# f16 widget screen

## Result
- `mobile/src/lib/widgetData.ts` + `widgetData.test.ts` (6 tests)
- `mobile/app/profile/widgets.tsx` (board 66)
- `mobile/src/i18n/{tr,en,de}/profile.json`: `widget` keys
- `mobile/app/_layout.tsx`: one `<Stack.Screen name="profile/widgets" />`
- `mobile/app/profile/index.tsx`: `onPress` of `rows.health` -> `/setup/health-sync`, of `rows.widgets` -> `/profile/widgets`

## Copied from where
- Frame, back button, loading: `mobile/app/profile/invite.tsx` and `support.tsx` (Screen + back fallback to /profile).
- Board 66 markup (`design/screens/Widget.html`): sizes, gaps, radii.
- Tokens: `mobile/src/theme/tokens.ts`; meal names and snap/left copy match `mobile/src/i18n/tr/scan.json` / `today.json`.
- Day data: `useToday()` from `mobile/src/lib/day.ts`, as Today uses it.

## Decisions (brief silent)
- widgetData takes a structural `DaySummary` `{ date, left, next }`, not `Today`: a type import of `day.ts` makes `deno test` type-check day.ts and its React Native imports (17 errors). `Today` is assignable to `DaySummary`, so the screen passes `today` as it is.
- widgetData.ts has no runtime imports so `deno test` runs it: rules.ts's `slotOpenMinutes` (120) and `minutesOf` are repeated with a comment (the way `progressView.ts` repeats rules' date helpers). The test imports `supabase/functions/_shared/rules.ts` directly to pin the 120-minute boundary against `PARAMS`.
- The clock is `{ date, time }` (wallClock's shape): the next meal is dropped once 120 minutes past its time and when the summary is another day; the evening snack (`time: ''` from day.ts) stays open and is returned without a time. `left` is Today's, never recomputed.
- `?now=` development clock is supported on the route as Today does, so board 66 can be compared on the story day (without it, useToday would load the real date).
- No next meal: the right preview tile keeps the shortcut only, bottom-aligned (the board puts it at the bottom).
- "Tabağı çek" is a plain View inside the picture, not a button (brief).
- profile/index.tsx row comments were left untouched (brief: only the onPress); they are now stale ("nothing is connected before it", "belongs to story 13").

## Could not do as written
- The error line on a failed load: `useToday()` (day.ts) swallows every load failure (`.catch(() => undefined)`) and has no error state, so the screen cannot tell a failure from loading and shows only the frame. Showing it would need a change to `day.ts`, which is not mine. (Also true for Today itself.)

## Checks (Node 24)
- `cd mobile && npx tsc --noEmit` -> no output ("tsc OK"). Typed routes already knew `/profile/widgets` and `/setup/health-sync`.
- `cd mobile && npx expo lint` -> clean, no output. (A stale ESLint cache first reported `./widgetData.ts` unresolved from when the test existed without its module; the new test invalidated the entry. The earlier warning in `src/i18n/keys.test.ts` is another builder's file.)
- `deno test -A --quiet mobile/src/` -> `ok | 156 passed | 0 failed (739ms)`.
- Not done: simulator walk / side-by-side with the board (the brief's checks are the three above; the architect compares screens).
