You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f104-pink-wipe.md` from the first minute.

## Your work package: the colour changes on board 02 itself, with a right-to-left wipe (the owner's request, D148)

Read `build-state/f100-pink-icons-app.md` (how the accent switch works: `applyAccent`, `boot.ts`, the reload with `reloadAppAsync`), `mobile/app/(onboarding)/sex.tsx` and `ChoiceScreen` in `mobile/src/components/Onboarding.tsx`.

The owner: "when Kadın is selected, change the colours on the same page, with the colours changing from right to left."

1. **On selection** (not on "Devam et"): tapping "Kadın" sweeps the pink look across board 02 from the right edge to the left (about 450–600 ms, ease-out): the selected row, the tick, the progress bar and the button turn pink as the edge passes them. Tapping "Erkek" or "Belirtmek istemiyorum" afterwards sweeps lime back the same way. Lazy, robust way: render the screen's accent-coloured layer twice (lime and pink palettes passed as values, not from the module-level `colors`) and reveal the pink copy through a container whose width grows from the right with React Native's `Animated` (native driver where possible, e.g. a translateX on an inner view inside an overflow-hidden wrapper); or a better approach you can justify. No new animation library. With "reduce motion" on, the colours change at once.
2. **No visible reload on this screen.** The reload of f100 may still happen, but out of sight: on "Devam et" (as today), and the screen that comes back must not flash lime. If you can make the switch without the reload for the onboarding (e.g. the onboarding screens read the accent through a hook), say what it costs and do it only if it stays small.
3. Board: add the wipe to the motion comment of `design/screens/CinsiyetPembe.html` (board 159) and `Cinsiyet.html` (02). Draw nothing new.
4. Also, small: the apple-slice mark must keep lime in the pink look: `src/components/BrandMark.tsx` (line ~9) and `src/components/Character.tsx` (lines ~100, ~106) use `colors.markSkin` instead of `colors.accent` (f100's note).

### Files you own
`mobile/app/(onboarding)/sex.tsx`, `mobile/src/components/Onboarding.tsx` (ChoiceScreen only), `BrandMark.tsx`, `Character.tsx`, `mobile/src/theme/accent.ts` only if point 2 needs it, the two boards' comments, your notes, `build-state/f104-shots/`. Another builder (f102) works on the list screens and the onboarding flow files at the same time: not `onboardingFlow.ts`, `onboardingStore.tsx`, `expert.tsx`, list screens.

### Running things
Metro on port 8083, simulator "iPhone 17e" (f102 has the Android emulator and owns the local stack: never reset the database; if you need a backend, use f102's running stack read-only for sign-up only, or the onboarding's preset without one). Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17"). Stop only what you started, by PID. No paid model calls.

### Checks
`bash scripts/check.sh` (without `--db`) ends with "all checks passed"; a screen recording on "iPhone 17e" (`xcrun simctl io booted recordVideo`) of: Kadın (wipe to pink), Erkek (wipe back), Kadın again, Devam et (next screen pink, no lime flash); the mark lime on a pink screen (screenshot).

### Report
Notes: how the wipe is built, what happens on Devam et, the recording's path, what was not verified. **Do not commit**; list your files.
