You are a builder in the Dilim AI build harness, working as a screen and icon designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f97-icon-boards.md` from the first minute.

## Your work package: the app icon with a viewfinder, and the seasonal icons (D149, D150)

Read D126, D149 and D150 in `specs/001-ai-dietitian-app/decisions.md`. Look at the current icon (`mobile/assets/icon.svg`, `android-icon-foreground.svg`, `android-icon-monochrome.svg`, `make-icons.sh`, board 00 `design/screens/Marka.html`) and at Cal AI's icon `research/calai-screens/icon-christmas.png` (the owner's reference: an apple inside four rounded scanning corners, with a Santa hat for Christmas). Ours must be clearly our own (D149): our apple slice, our tile and colours.

1. **The new icon** as SVG: the slice inside four rounded viewfinder corners. Try 2 or 3 variants (tile colour dark #111412 vs lime vs white; corners lime, white or grey) and pick the one that reads best at 1024, 180, 60 and 29 px; show all variants on a board so the owner can see the choice. Keep the Android adaptive foreground inside the safe zone and a monochrome version for Android 13 themed icons.
2. **Seasonal icons** (D150): yılbaşı, ramazan (also used for Ramazan Bayramı), ilkbahar, yaz, sonbahar, kış; each the new icon with one small touch on the slice. Drawn as SVG (flat, in the brand's style, no photo-real textures); readable at 60 px.
3. **Boards**: board 00 shows the new icon at several sizes; a new board "Uygulama simgeleri" shows the default and the six seasonal icons on an iPhone home-screen row (light and dark wallpaper); the theme screen board (`Tema.html`) gets a row "Uygulama simgesi" with the seven icons to choose from, and a board for iOS's own notice after a change ("Dilim AI simgesini değiştirdiniz." with OK) in the style of the other system popups. Add the new boards to `design/boards.json` (next free numbers) and link them.
4. **Assets**: write the SVGs to `mobile/assets/icons/` (default and seasonal; `icon.svg` and the Android ones updated to the new default) and extend `make-icons.sh` to render every PNG size both stores and alternate icons need (check Expo's current docs for alternate icon sizes). Render them and look at each. Do not wire anything in the app (a later package does).
5. `python3 design/build.py` reports 0 problems; render your boards and look at them.

### Files you own
`mobile/assets/icon*`, `mobile/assets/android-icon-*`, `mobile/assets/icons/`, `mobile/assets/make-icons.sh`, `design/screens/Marka.html`, `Tema.html`, your new boards, `design/boards.json`, `design/index.html`, `specs/001-ai-dietitian-app/screens.md`, their PNGs, your notes, `build-state/f97-shots/`. Nothing else in `mobile/` (two builders work there now).

### Report
Notes: the variants and which you picked and why, the new boards, the asset list with sizes, what you were unsure about. **Do not commit**; list your files. The architect commits.
