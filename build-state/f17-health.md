# f17-health (story 11, T148-T149) - health data sync

## Status
- done (code written, checks run). App-open sync hook is ready but needs 1-line wiring in _layout.tsx (owned by other builder).

## Files (mine)
- mobile/src/lib/health.ts (new) - provider interface + dev provider + connected/lastSync storage + syncHealthNow + useHealthSync hook
- mobile/src/lib/healthSync.ts (new) - pure: syncRange, healthRowsToWrite, targetWithBurned
- mobile/src/lib/healthSync.test.ts (new) - 13 tests for pure sync planning + add_burned
- mobile/app/setup/health-sync.tsx (new) - board 14 screen
- mobile/src/lib/day.ts - only add_burned wiring (read profile.add_burned, pass through targetWithBurned)
- mobile/src/i18n/tr/setup.json - healthSync keys (board copy exact)
- mobile/src/i18n/en/setup.json - healthSync keys
- mobile/src/i18n/de/setup.json - healthSync keys
- mobile/src/lib/config.ts - devHealthProvider flag
- build-state/f17-health.md

## Provider interface (health.ts)
- `HealthProvider { available(): boolean; requestPermission(): Promise<'granted'|'denied'>; read(from,to): Promise<{days: {date,steps,exerciseMinutes}[], weights:{date,weightKg}[]}> }`
- `getHealthProvider()` returns dev provider when `__DEV__ && config.devHealthProvider`, else `null` (release build: no provider yet, per D89).
- Dev provider: `available()=true`, `requestPermission()` returns `'granted'` immediately (board 74 is phone's own sheet; dev grants at once), `read()` returns board sample for `to` day: 6240 steps, 35 min walking, no weight.
- No native modules / no HealthKit / no Health Connect installed (per D89).

## Where "connected" is kept
- AsyncStorage on the phone, per-user key: `health:connected:<userId>` ("1" = connected). Same pattern as other per-phone switches (purchases `purchases:*`, weather `today:look:*`). No existing profile column for "health connected"; did not add one.
- Last sync day stored as `health:lastSync:<userId>` (local ISO date) so next open syncs since last sync.

## Sync behavior
- `syncHealthNow(userId, today)`: if provider unavailable or not connected -> no-op. Reads range via `syncRange(today, lastSync)` (since last sync, capped to last 7 days incl today). Calls provider.read(from,to). Fetches existing weigh_ins dates in range; `healthRowsToWrite` skips weigh-ins whose date already exists (never a second row for a day that already has one from user's own hand, never a duplicate). Upserts `activity_days` on `(user_id,local_date)`. Inserts `weigh_ins` with `source:'health'`. On any error returns silently (next open retries). On success stores last sync = to.
- First sync runs from the health-sync screen after connect+grant.
- `useHealthSync(planSaved)` hook exported from health.ts (same shape as useReminders) for app-open sync.

## add_burned (D89 / board 14)
- `targetWithBurned(baseTargetKcal, addBurned, burnedKcal)` in healthSync.ts (pure). `addBurned=false` => returns base target unchanged (board 14: "Yaktığın kaloriyi günlük hedefine geri eklemeyiz."). 
- `addBurned=true` is BLOCKED: rules.ts has no function for how burned calories affect the day's target (and whether steps count). I did NOT invent a formula. Function currently returns base and the gap is documented; a rules.ts function must be added before true-case can work. day.ts reads `profiles.add_burned` and calls the helper (so false case is wired; true case is a no-op placeholder until rule exists).
- Notes/decision: stopped per instruction ("if the rules have no function for it, stop this point and say so in your notes instead of writing a formula").

## Decisions (spec silent / choices)
- Connected/lastSync stored in AsyncStorage per user (not a profile column) because no profile column exists for health connection; matches per-phone switch pattern.
- Dev provider returns the sample for the `to` (today) day only; no weight readings.
- `syncRange` when already synced today re-reads today (steps change during day).
- Weigh-in dedupe is by existing date (any source) within range - satisfies "never a second row for a day that already has one from the user's own hand, and never a duplicate of a reading already written".
- Screen shows unavailable/denied as one-line messages (new copy as specified) and keeps "Şimdi değil". Denied keeps connect button so user can retry.
- `devHealthProvider: true` config flag added; actual gate is `__DEV__ && config.devHealthProvider` (release build never uses dev provider).
- Pure function lives in healthSync.ts (Deno-importable); day.ts imports it. day.ts itself is not Deno-testable due to RN imports, so add_burned test is in healthSync.test.ts.

## Blockers / outside my files
- App-open sync wiring: `useHealthSync(ready && planSaved)` must be called in `mobile/app/_layout.tsx` (I found it: `useReminders(ready && planSaved)` is at line ~61). I could not edit _layout.tsx (owned by other builder). Hook is exported from `mobile/src/lib/health.ts` ready to use: `import { useHealthSync } from '@/lib/health';` then `useHealthSync(ready && planSaved);`
- Route registration: other setup screens are explicitly listed in `_layout.tsx` Stack.Protected (`setup/notifications`, `setup/meal-times`, `setup/obstacles`). `setup/health-sync` is not listed; I could not edit _layout.tsx. Expo Router file routing may resolve it anyway, but adding `<Stack.Screen name="setup/health-sync" />` in _layout.tsx is the safe/consistent fix (other builder owns file).
- Profile health row wiring to `/setup/health-sync` is owned by the other builder (as stated).
- add_burned true-case needs a rules.ts function (burned calories formula / which sources count). Not implemented per instruction.

## Commands / results
- `deno test -A mobile/src/lib/healthSync.test.ts` (first run) => FAILED as expected (module missing), then after impl:
  ok | 13 passed | 0 failed (10ms)
- `cd mobile && source ~/.nvm/nvm.sh && nvm use 24 && npx tsc --noEmit` => exit 0 (no output)
- `cd mobile && source ~/.nvm/nvm.sh && nvm use 24 && npx expo lint` => only 2 problems in OTHER builders' files:
  /mobile/src/i18n/keys.test.ts warning 'KNOWN_FAILURES' unused (not mine)
  /mobile/src/lib/widgetData.test.ts error unresolved './widgetData.ts' (not mine)
  0 problems in my files after fixing unused import and switching test to node:assert/strict.
- `deno test -A --quiet mobile/src/` (project root) => ok | 155 passed | 0 failed (758ms)
