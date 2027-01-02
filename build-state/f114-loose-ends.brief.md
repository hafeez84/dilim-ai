You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f114-loose-ends.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the architect's remaining items (STATE.md, "Open from these days")

Read `build-state/STATE.md` (the first entry under "Next"), and D157 to D163 in `specs/001-ai-dietitian-app/decisions.md`.

1. **Welcome line.** Board 01 (`design/screens/Main.html`) shows "Diyetisyenin varsa listesini takip eder, yoksa planını yapar." under the title; the app's welcome screen does not. Add it, in tr, en and de, matching the board, then put a screenshot beside the board.
2. **Signed-out widget language.** `mobile/src/lib/session.tsx` clears the widget before the app switches to the phone's language, so the signed-out widget can show the previous language. Clear it after the switch, in the phone's language. Check on iOS with the phone in English and the app in Turkish.
3. **`stats.ts` `lowProtein`** (D163): it still scales by calories eaten while `healthScore` now scales by planned meals logged (f111). Make it follow the same rule, with a failing test first, and fix its comment.
4. **Crashlytics dSYMs for release builds** (D157): set up the automatic dSYM upload for iOS release builds, following React Native Firebase's Crashlytics docs for Expo. It is active only when the Firebase variables are set, so a build without them stays unchanged. Show the build phase in the prebuilt project with the variables, and its absence without them. Do not upload anything from a release build unless it is quick; say what was proven.
5. **Walk what was never seen in the running app**, in Turkish on "iPhone 17e", each screenshot beside its board:
   - boards 188 (pregnancy warning), 189 (eating-disorder history) and 191 (one plan, BMI under 25);
   - the exercise day-limit message (no board: show it beside board 52);
   - tapping each new widget (the medium widget's camera button to the camera, the rest to Today);
   - the widgets with the app in English and German.
6. **Android walk** on `Dilim_AI_Pixel` (never `sahada_pixel7`):
   - f110: the "Koç" tab, the paywall with its terms, the legal route signed out, the renewal card;
   - f111: a rapid-loss warning and the one-plan onboarding state;
   - f105's never-checked items: the pink wipe on board 02, a seasonal icon on the launcher, and "Galeriden seç" with the system photo picker.

   If an Android build times out, retry once with a longer wait, then report.

For anything the walks find wrong: fix it if it is clearly within the board and the decisions, and list it otherwise.

### Files you own
Everything the points name, the screens and libraries needed for the fixes the walks find, your notes, and `build-state/f114-shots/`. No other builder is running.

### Running things
- Start the build's Supabase stack (`supabase start` in the root), Metro on 8081, "iPhone 17e" and `Dilim_AI_Pixel`. Stop them all at the end, by PID. Shut the simulator and the emulator down.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17", its functions server).
- No paid model calls.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- `python3 design/build.py` reports 0 problems.
- The screenshots named above.

### Report
Finish your notes with:
- each point, with how it was verified and its screenshot paths;
- the files changed;
- the gate's lines;
- what was not verified.

**Do not commit.**
