You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f99-app-fixes.md` from the first minute.

## Your work package: the loose ends of f93 and f95

Read the "Conflicts", "Needed outside my files" sections of `build-state/f93-onboarding-build.md` and `build-state/f95-move-tone-app.md`. Fix:

1. **Height wheel**: in `build-state/f93-shots/05-height.png` the highlight bar sits on 178 cm while 179 cm is the bold, selected value. The highlight and the selected value must be the same row (and the stored value must be the one shown bold). Check the birth-date wheel for the same fault.
2. **Rulers** clipped 20 px at each edge by the screen's scroll view: run them edge to edge as the boards do.
3. **Account screen (board 19)**: the app keeps D139 (consent boxes above the buttons, unticked); correct the board `design/screens/Hesap.html` to match D139, re-render its PNG.
4. **Boards 84 and 87** show the progress bar at ~100 %, the app at 50 %: make the app follow the boards.
5. `e2e/signup-*.yaml` walk the old nine questions: update them to the new flow and run them (Maestro is installed).
6. `app/paywall.tsx` opens `setup/notifications` after a trial starts: the onboarding now asks it; remove that step if the permission was already answered.
7. `theme/motion.ts`: remove the unused `welcome` timings.
8. The Menu tab opens the exclusions screen once for a user without a menu although the onboarding asks it now: skip when the answer exists.
9. `spec.md` lines ~1015 and 1017 (the board table) still say nine questions and boards 11 to 15 asked later: bring in line with D141/D142.
10. `app/setup/*` (opened from the profile) still use the old rows without icons: use the new `OptionRow` with icons as in the onboarding.
11. Text on the `selected` tint in paywall, ramadan, subscription and other screens: switch to `accentInkOnSelected` / `textMutedOnSelected` (grep for `colors.selected`).
12. `mobile/app/_layout.tsx`: put `profile/notification-examples` inside the `planSaved` guard.
13. Sign-out clears `move:planned:<user>` and `move:offered:<user>` (the key list in `profile.ts`).
14. The invite field of board 151: make it reachable by screen readers (accessible label, `accessible` on the TextInput); check with the accessibility inspector or Maestro's view hierarchy.

### Files you own
Everything in `mobile/` the points name, `e2e/`, `spec.md` (the board table lines only), `design/screens/Hesap.html` and its PNG, your notes, `build-state/f99-shots/`. Not `data/` or `supabase/` (another builder works there).

### Running things
Start the build's stack (`supabase start`) and Metro (`npx expo start --port 8081`) yourself, stop both and your simulator at the end. Use "iPhone 17e". Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17"). Stop only processes you started; never `pkill` by pattern (stop by PID). Another builder (f101) may start `supabase start` too: if the stack is already up, use it and do not stop it.

### Checks
`bash scripts/check.sh --db` ends with "all checks passed" (if f101 is using the stack, run without `--db` and say so); the e2e flows pass; screenshots of points 1, 2, 4 and 10 beside their boards in `build-state/f99-shots/`.

### Report
Notes: each point with what changed and how it was verified. **Do not commit**; list your files. The architect commits.
