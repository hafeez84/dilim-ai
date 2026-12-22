You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f65-apple-icon.md` from the first minute.

## Your work package: the new mark, a slice of an apple, in the app and as the app icon (decision D126)

The owner asked for the app icon to be a slice of an apple. The architect drew it: board 00 (`design/screens/Marka.html`, picture `design/png/00-Marka.png`) is the contract. The mark is five SVG paths in a 48×48 box: the skin, the flesh, two seeds (always `#0F1110`) and the stem (stroke in the skin's colour, width 2.4, round caps). Copy the path data from line 14 of `Marka.html` exactly; draw nothing yourself.

1. `mobile/src/components/BrandMark.tsx`: the new paths. The colours keep their roles: what was the plate's colour is the skin's and the stem's, what was the portion's colour is the flesh's; `onAccent` as before (dark skin on a lime tile). Update the comment. Find every other place that draws the old mark (`git grep "M22 26V7A19" -- mobile`) or names "plate" for the mark.
2. The app icon. `mobile/assets/icon.png` is still Expo's placeholder (a blue "A"). Make, from the same paths, by rendering an SVG with headless Chrome (`design/build.py` shows the command) or another tool already on the machine, no new dependency:
   - `mobile/assets/icon.png`, 1024×1024, no transparency, no rounded corners (the phone rounds it): the middle tile of board 00's "App icon" row: lime `#A3E635` background, dark `#0F1110` skin and stem, flesh `#F4F5F4`, dark seeds; the mark about 58% of the width, centred by eye (the stem makes its box taller than its body).
   - `mobile/assets/android-icon-foreground.png`, 1024×1024, transparent, the same mark inside Android's safe zone (the middle 66%), with the adaptive icon's background colour set to the lime in `mobile/app.config.ts`.
   - `mobile/assets/android-icon-monochrome.png`, 1024×1024, transparent, one colour: the skin and stem as a silhouette with the flesh cut out and the seeds filled.
   - Keep the SVG sources next to them (`mobile/assets/icon.svg` and so on) and one short script or documented command that makes the PNGs again.
   - Look at `mobile/app.config.ts` for every other picture that shows the brand (splash, notification icon, favicon) and give it the mark or say why not.
3. Prove it: look at each PNG; rebuild for the simulator "iPhone 17e" (`npx expo prebuild --platform ios --no-install` then `npx expo run:ios --device "iPhone 17e" --no-bundler`) and take a screenshot of the home screen with the icon, and of the welcome screen beside board 01 (`scripts/compare.py`). **Do not build for Android and do not touch the emulator**: builder f64 is on it; list what must be looked at there (adaptive icon, themed icon, notification icon).

### Machine
- Running and not yours to stop: the local Supabase stack, the functions with the stubs, Metro on port 8081 (shared with f64: never restart it). Never `supabase stop` or `db reset`. Never the owner's demo (folder `~/apps/dilim-ai-demo`, port 8082, simulators "Dilim AI demo" and "iPhone 17").
- f64 is changing `mobile/app/(onboarding)/birth-date.tsx`, `mobile/app/profile/*`, `mobile/src/components/TextField.tsx`, the subscription texts and `scan` files: not yours.

### Files you own
`mobile/src/components/BrandMark.tsx`, `mobile/assets/` (not `dev/`), the icon lines of `mobile/app.config.ts`, the script or note that renders the icons, your notes, screenshots in `build-state/f65-shots/`. Not `design/`.

### Checks
`bash scripts/check.sh` without `--db` ends with "all checks passed" (if it fails only in f64's unfinished files, say which).

### Report
Files, how the PNGs are made, the screenshots' paths, what must be looked at on Android, what was not verified.
