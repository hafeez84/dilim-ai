DONE: Leave wrapper on Today, iOS seen, gate passed; Android left to f84
Step1 DONE: Leave added to mobile/src/components/Motion.tsx; Today wraps nextCard in <Leave gap=12>. tsc+eslint clean.
Cards that can leave on Today: nextCard only (today.next -> null after last meal; lock -> closed). Meals section only goes at 0 meals (delete on another screen): not wrapped.
No unit test: only branch is present/still/gone, needs react-native (deno can't import it).
Step2 NOW: iOS sim 2AF2873A, user deniz-b@example.com, frames in build-state/f85-shots/
Step2 iOS DONE: glides ~200ms, meals slide up (build-state/f85-shots/ios-card-leaves.png, 30 fps from 1.3 s). Trigger: router.replace('/(tabs)?now=2026-12-28T18:00') then T22:00 (dinner 19:30 + 120 min closes). Script: scratchpad f85 leave.sh
Step3 NOW: Android look only (emulator shared with f84)
Step3 Android: NOT driven; emulator on f84's welcome screen (signed out), signing in would disturb f84. f84 to look after min 30. Step4 NOW: check.sh
Step4 DONE: bash scripts/check.sh -> all checks passed (219 mobile tests). Sim B left signed in as deniz-b.
Follow-up NOW: TEMP 3000ms in Motion.tsx Leave (REVERT!), Android test with deniz-and84 now=2026-12-23T08:30 -> T11:00
Follow-up DONE: 3000ms REVERTED (git diff empty). Android: mid-collapse frame seen (f85-shots/and-card-leaves-3000ms.png, ~2 s per screencap). Back from another screen: stale card shown first, collapses in view after reload (and-back-to-today-3000ms.png). Temp breakfast row inserted+deleted for deniz-and84. Android left on /(tabs) real clock.
