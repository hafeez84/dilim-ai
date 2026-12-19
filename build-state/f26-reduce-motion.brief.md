You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f26-reduce-motion.md` from the first minute.

## Your work package: the app respects the phone's "Reduce Motion" setting (task T159, last part)

The app animates in five files: `mobile/src/components/Sheet.tsx` (three calls), `mobile/src/components/Toast.tsx` (two), `mobile/src/theme/seasons/Art.tsx` (one), `mobile/app/(tabs)/menu.tsx` (one, a spinner) and the screen transitions set in `mobile/app/_layout.tsx`. Only `Art.tsx` asks the phone whether the user wants less motion (it reads `AccessibilityInfo.isReduceMotionEnabled()` and listens for changes). A user who turned Reduce Motion on still gets sliding sheets and toasts.

### What to build
1. **One shared hook.** Move what `Art.tsx` does into `mobile/src/lib/motion.ts` as one hook that returns whether motion should be reduced and follows changes of the setting; `Art.tsx` uses it and behaves exactly as before. If the hook's logic can be split so that a pure part is testable with `deno test`, test that part; if it is only the phone's API, say so in your notes (no test that only mocks the API).
2. **Sheets and toasts.** With reduced motion, a sheet and a toast do not slide or move: they appear and disappear in place (a short fade of opacity is allowed and is what the platform's own guidance suggests; a duration of zero is fine too). Without reduced motion nothing changes: every duration, easing and distance stays as it is. Keep the callbacks' timing guarantees (what runs after a sheet has closed must still run after it has closed).
3. **The spinner in `menu.tsx`**: a progress indicator is information, not decoration, so it may keep turning; if the code makes it easy, slow nothing and change nothing there. Say in your notes what you decided and why.
4. **Screen transitions in `_layout.tsx`**: read what the navigation library does by itself when Reduce Motion is on (look in `mobile/node_modules` for how `react-native-screens` or the stack handles it; do not assume from memory). Change the transitions only if the library does not already respect the setting, and say what you found.
5. **The test learns the rule.** `mobile/src/accessibility.test.ts` gets a sixth rule in the style of its other rules, with its own small unit tests (one passing, one failing piece of source text): a source file that starts an animation (`Animated.timing`, `Animated.spring`, `Animated.loop`, `withTiming`, `withSpring`, `withRepeat`, `LayoutAnimation`) also uses the shared hook, or is on a short, explained list of exceptions (the spinner, if you left it). The test must still pass and print its summary with the new rule in it.

You can look at the result if you can read pictures: the simulator "iPhone 17e" is booted with the app open, and `python3 scripts/shot.py ROUTE OUT.png` opens a route and saves a screenshot. The app on it may be signed out; `/dev/components` routes work without signing in (`/dev/components?show=time` shows a sheet). Whether the simulator's Reduce Motion can be switched from the command line is for you to find out; if it cannot, say that the reduced path was checked by reading only.

### Files you own
New `mobile/src/lib/motion.ts` (and a test beside it if there is a pure part), `mobile/src/components/Sheet.tsx`, `mobile/src/components/Toast.tsx`, `mobile/src/theme/seasons/Art.tsx`, `mobile/app/(tabs)/menu.tsx` and `mobile/app/_layout.tsx` only if points 3 and 4 need a change, and `mobile/src/accessibility.test.ts` (the new rule). No commits, install nothing, strict TypeScript without casts.

### Checks (paste the real last lines into your notes)
From the project root: `deno test -A mobile/src/accessibility.test.ts` (the summary line) and `deno test -A --quiet mobile/src/`. From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.

### Report
Finish your notes with: per file what changes with reduced motion and what stays, what the navigation library does by itself, the outputs of the checks, and what was checked on the simulator and what only by reading.
