You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f93-onboarding-build.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: build the new onboarding (D141, D142, D144), and the palette's AA corrections

Read D141, D142 and D144 in `specs/001-ai-dietitian-app/decisions.md`, `build-state/f87-calai-onboarding-boards.md` (the boards' notes, with an animations comment in each board), `build-state/light-palette.md` (with the corrections at the end) and `build-state/f89-light-app.md`. The boards are the source of truth: `design/screens/<Board>.html`, routes in `design/boards.json` (row 1, boards 01 to 15, 18, 19, 141 to 153). Look at `design/png/` and at Cal AI's screens in `research/calai-screens/` (03 to 33) for the motion.

0. **AA corrections** in `mobile/src/theme/tokens.ts`, from the end of the palette file: season date lines, ink on the selected lime tint, muted text on chips, the "half" pill text. Check where each is used.
1. **The flow**: every board of row 1 in the boards' order, each its own route under `mobile/app/(onboarding)/` as `boards.json` names it (new: source, other-apps, chart-plan, expert, plan-start, photo-quicker, accomplish, chart-habit, thanks, burned-calories, invite-code, all-set, generating; existing ones redrawn), with the progress bar and back button of the boards. Remove what the old flow had that the boards no longer have.
2. **Controls, as on the boards**: option rows with an icon on the left and a tick on the right; wheel pickers (birth date, height); a ruler picker for weight and target weight; the three-stop pace slider (its numbers from the rules module only, never typed); full-width charts that draw themselves (143, 148, and the bars of 146); the generating screen (153: a percentage counting to 100 with five checklist lines ticking) leading to the plan. Use React Native's `Animated` API or the existing `mobile/src/components/Motion.tsx`; no new animation library unless one is already installed. Respect "reduce motion" (show the end state).
3. **Data** (D142): the answers of 141, 142, 144 and 147 stored with the profile (a migration adding columns or a jsonb field to the profile table, with RLS as the table has; never sent to the model: grep the prompt builders to prove it); 150's answer feeds the existing burned-calories setting (D89) if there is one; 151's invite code goes through the existing invite path (D87) and a wrong or unknown code never blocks sign-up (shows the board's note, continues).
4. **Opened from the profile**: boards 11 to 14 opened from the profile or the notes screen return there, not into the onboarding (as today; keep it).
5. **Pace variants and the maintain/gain branch** (boards PlanKiloAl, PlanKisitli, PlanYok, PlanYokYeme, YasSiniri) in the new layout.
6. **Board 146** is being changed by another builder (f92: "Sen söyle, ben hesaplayayım", three bars). Build it last: `git pull --rebase --autostash` first and build what the board says then; if f92 has not landed yet, build the committed board and say so.
7. Spec text: FR-160, FR-161 and SC-001 in `specs/001-ai-dietitian-app/spec.md` brought in line with D141 and D142 (the flow asks everything up front).
8. Tests: the existing onboarding tests updated; one test that a bad invite code does not block sign-up; one that the stored answers of 141/142/144/147 never reach a prompt.

### Files you own
`mobile/app/(onboarding)/`, `mobile/app/(auth)/sign-up.tsx`, `mobile/app/index.tsx`, `mobile/src/` components and lib files the onboarding needs (new ones preferred over edits to shared ones), `mobile/src/theme/tokens.ts`, the i18n strings for the onboarding, a new migration in `supabase/migrations/`, the profile function only if it must store the new answers, their tests, `spec.md` (FR-160, FR-161, SC-001 only), your notes, `build-state/f93-shots/`. Not `design/` (f92 edits boards at the same time).

### Running things
Start the build's stack (`supabase start` in the root) and Metro (`npx expo start --port 8081` in `mobile/`); stop both and your simulator at the end. The iOS runtime is installed again: use the simulator "iPhone 17e" (rebuild the dev app with `npx expo run:ios --device "iPhone 17e"`; the old installs are gone). Never touch the owner's demo: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". Stop only processes you started; never `pkill` by pattern. No paid model calls.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- Walk the whole onboarding on "iPhone 17e" from the welcome to the plan, as Deniz (male, 92.0 to 80.0 kg, born to match the boards), and screenshot every screen beside its board (`build-state/f93-shots/NN-name.png`, ours left, board right); look at each; record two screen recordings (`xcrun simctl io booted recordVideo`) of a chart screen and the generating screen to show the motion.
- Read the database afterwards: the profile row has the four stored answers and the plan matches the rules module's numbers for Deniz (2,050 kcal).
- A wrong invite code continues to sign-up.

### Report
Notes: files changed, the migration, the tests added, the gate's summary lines, each check with how it was verified, screenshots' and recordings' paths, and what was not verified. Commit only your files ("f93:", ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git pull --rebase --autostash`, push to main over SSH; never force-push.
