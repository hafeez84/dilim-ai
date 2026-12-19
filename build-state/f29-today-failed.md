# F29: Today when its first load fails (D91, board 128)

## Notes

- Read AGENTS.md, builder.md, CLAUDE.md, HARNESS.md, decisions (D91), the brief, board 128 + PNG.
- Board 128: Notice layout (88 amber circle, alert icon, 26/700 title, 15 grey text, lime button at
  the bottom), tab bar stays. `Notice` + `Button` (primary) is exactly that.
- German texts use "du" ("deinen Teller", "Lass uns deine ..."), so the given "Versuch es ..."
  fits; nothing to report.
- `useToday` has 10 other callers (add, scan/analysing, scan/index, scan/product, dietitian, food
  search, food/[id], profile/widgets, plus scanFlow's comment). Its signature is kept.
- day.ts: added `useTodayState(now) -> { today, failed, retry }`; `useToday` returns its `today`.
  `failed = failedLoad && today === null`, so a stored copy or an earlier answer always wins over
  a later failure. `retry` clears `failedLoad` and bumps an attempt counter that re-runs the load
  effect.
- Lint (`react-hooks/set-state-in-effect`) refused clearing `failedLoad` at the start of the load
  effect. It is cleared in `retry` (an event handler) and on a successful load instead; a focus
  load keeps the notice until its answer.
- Test decision: no `day.test.ts`. day.ts imports react, expo-router, AsyncStorage and
  ./session -> supabase, which Deno cannot load (tried: "Import \"react\" is not a dependency";
  from mobile/: "Cannot find module ... expo-secure-store/build/ExpoSecureStore"). The pure part
  is one derivation (`failedLoad && today === null`); testing it would mean mocking the native
  modules, so it was left to the simulator check.

## Simulator check (iPhone 17e)

- Signed out, created the reference user (`deniz-a@example.com`, code 224431), signed in,
  restarted the app.
- Removed every AsyncStorage `today:` key through `node scripts/app-eval.mjs` (AsyncStorage is
  `mod("@react-native-async-storage/async-storage/src/index.ts").default`).
- Renamed `day_target` to `day_target_off`, restarted: board 128 as in the picture - amber circle
  with alert, "Bir sorun oldu", the grey text, lime "Tekrar dene", tab bar still there. Content
  sits a little lower than the board because of the status bar (D25).
- **The function was renamed back**: `alter function public.day_target_off(date, uuid) rename to
  day_target` ran twice (once per try), each time followed by
  `select count(*) from pg_proc where proname = 'day_target'` -> `1`.
- Tapped "Tekrar dene" with Maestro (`/tmp/f29-retry.yaml`, device
  6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A`): Today came back with 2.050 kcal target, the macros and
  the first-meal card. The second try screenshotted with `simctl io` only (no navigation), so the
  tap alone is what loaded the day again.

## Report

Files changed:
- `mobile/src/lib/day.ts` (useTodayState, useToday, useCallback)
- `mobile/app/(tabs)/index.tsx` (useTodayState, TodayFailed with Notice + Button)
- `mobile/src/i18n/tr/today.json`, `en/today.json`, `de/today.json` (`failed.title/text/retry`)
- no `day.test.ts` (see above)

`bash scripts/check.sh` (summary lines, exit 0):
```
ok | 143 passed (18 steps) | 0 failed
ok | 37 passed | 0 failed
ok | 182 passed | 0 failed
all checks passed
```

Screenshots:
- `/tmp/f29-failed.png` and the comparison `/tmp/f29-side.png` (BugunHata=/tmp/f29-failed.png):
  same circle, title, text and button as the board; only the status bar pushes the content down.
- `/tmp/f29-failed2.png` / `/tmp/f29-retried2.png`: the same failure and Today after only the
  retry tap; `/tmp/f29-retried.png` is the first try's Today.

Nothing else looked wrong on the way.
