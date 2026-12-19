# r4: what the development warnings say

Walked on "iPhone 17e" (development build, Metro 8081), reference user r4@example.com with
`--menu --groups`, story day. A hook on console.warn/error inside the app (through
scripts/app-eval.mjs) recorded everything while about 50 routes were opened (router.replace for each,
router.push for the modals) and Metro's log was read. Not walked by taps: the camera preview itself
(f44 owns it), real purchases, push. The LogBox list holds only one entry, "Open debugger to view
warnings." (the toast): the real warnings go to the debugger/Metro and are below. All walked
screens, once past start-up, log nothing.

## Warnings

1. `Sending \`onAnimatedValueUpdate\` with no listeners registered.` (WARN, 1 to 3 times, this is the
   toast's cause on the iPhone)
   - Source: React Native's native-animated emitter, not app code. Fires intermittently on a cold start
     of a signed-in app landing on Today (runs: 3, 2, 0, 3, 3, 1, 0). Signed out: 0 in 1 run. Never
     while navigating afterwards (hook installed after start-up: pushing /add, /water, /food/voice,
     /scan, /exercise, tabs: none).
   - Suspects in the app (not confirmed): the winter/season layers on Today, `mobile/src/theme/seasons/Art.tsx:51-56`
     (Animated.loop with useNativeDriver, stopped in the effect cleanup when `moving` changes, as
     `useReduceMotion` (src/lib/motion.ts:10) resolves late). Toggling weather_motion off did not remove it
     in one run, so it is not certain it is Art.
   - Verdict: harmless, development only (RN issue pattern, no behaviour change seen). Sure 70% harmless,
     40% on the Art suspect.

2. `` `unstable_settings.initialRouteName` is deprecated. Use `unstable_settings.anchor` instead.`` (WARN, Metro, each time the auth group loads)
   - `mobile/app/(auth)/_layout.tsx:12`.
   - Triggered by: signed-out start-up / the (auth) group.
   - Verdict: a real but small defect: a deprecated API of expo-router 58 that will be removed. Fix: rename
     the key to `anchor` (the comment there explains why the initial route matters, keep it). Sure 90%.

3. `Route "<name>" uses presentation "transparentModal"/"fullScreenModal" but is the first screen in its
   native stack, so it is rendered as a card. Add unstable_settings.anchor ...` (ERROR with a code frame in
   Metro, `app/_layout.tsx:117`; routes add, water, food/voice, scan)
   - Triggered only when one of those routes is the first screen: by `router.replace('/add')` etc., that
     is by scripts/shot.py and deep links/restored state, not by pushing from Today (pushed: no log).
   - Verdict: harmless for real use, but a real one in one case: a cold start or a deep link directly onto
     a sheet route (e.g. a link `dilimai:///scan` or the widget, board 66) shows a card instead of a modal.
     `unstable_settings.anchor = '(tabs)'` in app/_layout.tsx would fix it. Sure 80%.

4. `Expo Router did not navigate to "dilimai:///scan" because a \`Protected\` guard blocks the route and no
   \`redirectTo\` leads to a route that is not protected...` (WARN, once, in Metro)
   - Source: expo-router; guards at `mobile/app/_layout.tsx:120-127` (scan is inside the `planSaved` guard,
     line 129). Triggered by opening /scan while signed out (a builder's shot.py call).
   - Verdict: harmless: the guard does what it should; the (auth) guard at line 120 has a redirectTo, the planSaved
     one (line 127) has none. A deep link to /scan before sign-in is dropped silently. Sure 70%.

5. `Route "groups/report" has no presentation option, so it is shown as a modal because a modal screen is below it`
   (WARN; from build-state/f22-comment-report-toast.md, not reproduced here)
   - Verdict: library notice, harmless; fix is a presentation option on the route. Not walked: unsure.

6. `Waiting for a DevTools connection to app='com.dilimai.app' on device=...` (Metro, many)
   - Metro/Expo's own message for the second device (the Android emulator, and iPhone relaunches by
     other builders). Harmless, nothing in the app.

No errors, no "missing key", no "state update on unmounted" and no slow-list warnings appeared on any
screen: Today, add, menu and a menu meal, progress, dietitian, meal detail, food (detail, search, manual, voice),
water, exercise, day detail, scan (+ barcode, tips), weigh-in, weight history, weekly review, badges,
dietitian notes, paywall, guarantee, why, invite, target-reached, profile and all 15 sub-screens,
groups (list, feed, blocked, new, join), setup (5 screens).

The throwaway user was deleted and the app signed out. No app code changed.

## Report order (real defects first)
1. `(auth)/_layout.tsx:12` deprecated `initialRouteName` (90%).
2. `app/_layout.tsx:117` sheet/scan routes first in the stack render as cards on a cold start or deep link;
   needs `anchor` (80%).
3. `app/_layout.tsx:127` the planSaved guard has no redirectTo: a /scan link before sign-in is dropped (70%, minor).
4. `onAnimatedValueUpdate` (the toast): RN-internal, intermittent, harmless (70%); suspect Art.tsx:51-56 (40%).
