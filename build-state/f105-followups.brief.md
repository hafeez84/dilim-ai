You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f105-followups.md` from the first minute.

## Your work package: the follow-ups of f100, f102 and f104 (D155)

Read D155 in `specs/001-ai-dietitian-app/decisions.md` and the notes `build-state/f100-pink-icons-app.md`, `f102-list-app.md`, `f104-pink-wipe.md`.

1. **The reload after "Devam et" on board 02** (f104 point 2) must not be seen as black, the welcome screen and animated pushes. While a resume is pending, `_layout.tsx` shows a full-screen cover in the canvas colour (the mark centred, as the splash) and pushes the resumed screens without animation, then fades the cover out (~200 ms). If the black frame comes from the native side of `reloadAppAsync`, say what you found and make it as short as possible. Record before/after on "iPhone 17e".
2. **D155 (1)**: for a list user, the generating screen and the plan screen show the list's day, not the maintenance target.
3. **D155 (2)**: a correction like "kivi yerine 2 mandalina olur" replaces the named item (`parseLine` in `supabase/functions/_shared/dietitianList.ts` and/or the check screen), with a test.
4. **D155 (3)**: "Galeriden seç" with `expo-image-picker` (check its SDK 58 version with `npx expo install`), in the onboarding (169) and "Yeni liste yükle".
5. **D155 (4)**: `list/*` routes under the `planSaved` guard in `_layout.tsx`.
6. **D155 (5)**: a read but unconfirmed list can be reopened from Today (a card "Listeni kontrol etmeyi bitir") until confirmed or replaced.
7. **D155 (6)**: in `data/foods/`, "zeytinyağlı" vegetable dishes are not `free_vegetable` (vegetable plus fat: give them group `none` or a new `vegetable_with_fat` if the swap code can use it simply; say which), `build_foods.py` reports no problems.
8. `spec.md` FR-001 still says "nine screens at most": bring it in line with D141/D142 (17 questions, about 3 minutes).
9. **Android**: build the dev app for `Dilim_AI_Pixel` (never `sahada_pixel7`) and check the pink look (a female sign-up through board 02's wipe to Today) and choosing a seasonal icon (what the launcher shows, and whether the app restarts). Screenshots.

### Files you own
Everything the points name in `mobile/`, `supabase/functions/_shared/dietitianList.ts` and its test, `data/foods/` (point 7), `spec.md` (FR-001 only), `mobile/package.json` / lockfile (image picker), your notes, `build-state/f105-shots/`. No one else is building now.

### Running things
Start the build's stack and Metro yourself (8081), the simulator "iPhone 17e" and the emulator `Dilim_AI_Pixel`; stop all at the end, by PID. A stack and `supabase functions serve` (pid 31737) may still be running from f102: stop them first if they are still up (they are the build's, not the owner's demo). Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17"). No paid model calls.

### Checks
`bash scripts/check.sh --db` ends with "all checks passed"; `python3 data/foods/build_foods.py` no problems; the recordings and screenshots above.

### Report
Notes: each point, how it was verified, the gate's lines, what was not verified. **Do not commit**; list your files.
