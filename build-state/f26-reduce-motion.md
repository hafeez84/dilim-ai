# f26 reduce motion (T159, last part)

## Status
- [x] Read AGENTS.md, builder.md, CLAUDE.md, HARNESS.md, brief, spec FR-152, T159
- [x] Read the five animated files + accessibility.test.ts + tsconfig
- [x] motion.ts hook + Art.tsx uses it (behaviour unchanged: still until the phone answers)
- [x] Sheet.tsx / Toast.tsx
- [x] menu.tsx spinner decision: unchanged
- [x] _layout.tsx navigation check: library reads nothing, so stack gets fade when reduced
- [x] accessibility.test.ts sixth rule + unit tests
- [x] Checks: deno (both), tsc, expo lint
- [x] Simulator: setting switched from the command line, sheet seen with it on

## Decisions
- Hook `useReduceMotion()` is exactly Art's old `useMotion` phone part: state starts
  `true` (still until the phone answers), `AccessibilityInfo.isReduceMotionEnabled()`
  then `reduceMotionChanged`, cleanup removes the listener. There is no pure part to
  test with deno: the logic is only the phone's API subscription, so no test was added
  that would only mock the API.
- Art keeps `useMotion(setting)` = `setting && !reduced`, same behaviour.
- Sheet: reduced -> `open.setValue(1)` instead of the 280 ms slide (the Modal's own
  `animationType="fade"` is the short fade); drag release snaps back with
  `drag.setValue(0)` instead of the spring. Not reduced -> the exact old durations,
  easing and distances.
- Toast: reduced -> keeps the 200 ms opacity fade and the 3 s shown time, the 8 pt rise
  is 0 (in place); the fade's end callback still calls onHide, so the timing guarantee
  is kept. Not reduced -> unchanged.
- menu.tsx spinner: left turning. It is a progress indicator (information, not
  decoration), already carries accessibilityRole="progressbar" and a label, and
  stopping it would hide that the menu is still being prepared. No code change; it is
  the one explained exception in the test.
- _layout.tsx: `animation: reduceMotion ? 'fade' : 'default'`; sheet screens keep their
  explicit fade. Needed because the navigation library reads nothing (below).

## Navigation library: what it does by itself
Checked `mobile/node_modules` (not memory):
- `react-native-screens` (JS `src/`, native `ios/`): no mention of reduce motion,
  `ReduceMotion` or `UIAccessibilityIsReduceMotionEnabled` anywhere.
- expo-router's bundled react-navigation (`expo-router/build/react-navigation`,
  including `native-stack`): no mention either.
- The only reduce-motion reader in node_modules is react-native's own
  `AccessibilityInfo`.
So the stack did not respect the setting by itself; `_layout.tsx` now cross-fades
instead of sliding when it is on. Without it, nothing changes ('default' is the
implicit default).

## Per file: with reduced motion / without
- `mobile/src/lib/motion.ts` (new): `useReduceMotion()` returns true until the phone
  answers, then the setting, followed live. Same in both cases; it is the shared source.
- `mobile/src/theme/seasons/Art.tsx`: reduced -> the snow/rain/leaves stay still (as
  before); not reduced -> the same falling loop, duration and easing. `useMotion`
  unchanged outside.
- `mobile/src/components/Sheet.tsx`: reduced -> appears in place (no 280 ms slide, no
  translate), modal fade stays, drag release snaps back; not reduced -> identical to
  before.
- `mobile/src/components/Toast.tsx`: reduced -> 200 ms fade in place (rise 0), 3 s
  shown, `onHide` after the fade; not reduced -> identical to before.
- `mobile/app/(tabs)/menu.tsx`: unchanged; the preparing ring keeps its 1000 ms turn.
- `mobile/app/_layout.tsx`: reduced -> stack fade; not reduced -> stack default.
- `mobile/src/accessibility.test.ts`: sixth rule `animation-respects-reduce-motion`
  (text scan of app/ and src/components/): an animation starter must use
  `useReduceMotion` or be a listed exception (menu.tsx, explained). Summary line now
  prints `animation-respects-reduce-motion=0`; two new unit tests.

## Checks (real last lines)
- `deno test -A mobile/src/accessibility.test.ts`
  `a11y scan: 110 files, 2144 jsx tags checked; elements: pressables=105, textInputs=12, images=2 | known findings by rule: pressable-needs-role=0, pressable-needs-name=0, textinput-needs-name=0, image-needs-alt-or-hidden=0, text-must-scale=0, animation-respects-reduce-motion=0 (total 0)`
  `ok | 14 passed | 0 failed (64ms)`
- `deno test -A --quiet mobile/src/`
  `ok | 181 passed | 0 failed (1s)`
- `npx tsc --noEmit` (Node v24.18.0): no output, exit 0
- `npx expo lint`: no output (only the .env lines), exit 0

## Simulator vs reading
- Switched from the command line: `simctl ui` has no reduce-motion option, but
  `xcrun simctl spawn booted defaults write com.apple.Accessibility ReduceMotionEnabled -bool true`
  works. Inside the running app `AccessibilityInfo.isReduceMotionEnabled()` returned
  `true`, and a `reduceMotionChanged` subscription received `event true` when the
  value was toggled live from the shell. Set back to false (its original value).
- Seen: `/dev/components?show=time` (a Sheet) renders correctly in place with Reduce
  Motion on (screenshot read).
- Only by reading: the slide-vs-no-slide difference itself. A screenshot takes longer
  than the 280 ms slide (two shots at `--wait 0.05`, both settings, looked identical),
  so the reduced animation path is verified by the code, not by a picture.
