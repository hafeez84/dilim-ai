You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f89-light-app.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the app in the light palette (decision D144)

Read D144 in `specs/001-ai-dietitian-app/decisions.md` and `build-state/light-palette.md` (follow it exactly). Another builder (f88) is redrawing the boards from the same palette at the same time; you work from the palette file, not from the boards.

1. `mobile/src/theme/tokens.ts`: the light values, the new `accentInk`, darker macro and pill colours, the season colours. Keep the token names so the screens change through the tokens; add a card shadow token (iOS shadow and Android elevation) and use it where cards had only a border, if the existing card component makes that one change.
2. Find every colour not coming from the tokens (`grep -rnE "#[0-9A-Fa-f]{3,8}\b|rgba?\(" mobile/app mobile/src`, about nine files) and move it onto a token, or say why it stays (the camera's dark view stays dark).
3. Every place where lime is used as text, an icon or a tick on the canvas or a card uses `accentInk`; lime stays on filled buttons, the progress bar and the ring.
4. The status bar shows dark content; `app.config.ts`'s splash and background colours read the canvas from tokens (it already does: check), and the Android navigation bar is light. The home-screen widget (iOS and Android native code under `mobile/` targets or plugins) gets the light palette too, if its colours are in the repo.
5. Charts, the calorie ring, the season layers and the plate result on white: look at each and fix what reads badly.

### Files you own
`mobile/src/theme/`, any file under `mobile/app/` and `mobile/src/` whose only change is colour, the widget's colour files, your notes, `build-state/f89-shots/`. No logic changes. Do not touch `mobile/package.json` or the lockfile (another builder updates dependencies at the same time), `design/` or `supabase/`.

### Running things
Start the build's stack (`supabase start` in the root; Docker is being started, wait for it with `docker info`) and Metro (`npx expo start --port 8081` in `mobile/`); stop both and your simulator at the end. Use the simulator "iPhone 17e"; Android only if time allows, the emulator `Dilim_AI_Pixel` (never `sahada_pixel7`). Never touch the owner's demo: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". `HARNESS.md` ("Looking at the app") has the tools. Stop only processes you started; never `pkill` by pattern.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- Screenshots on "iPhone 17e" of: the welcome, a question, Today, the plate result, the menu, the chat, the progress screen, the profile, the paywall, one season theme, in `build-state/f89-shots/`. Look at each.
- The colour grep of point 2 lists only what your notes explain.

### Report
Finish your notes with: the files changed, the colours that stay hard-coded and why, the summary lines of the gate, the screenshots' paths, and what was not verified. Commit (identity from the repo's config; message starts with "f89:", ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git pull --rebase`, push to main over SSH. Another session may push: never force-push.
