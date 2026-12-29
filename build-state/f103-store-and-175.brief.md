You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f103-store-and-175.md` from the first minute.

## Your work package: the store texts after today's decisions, and board 175

Read D141 to D154 in `specs/001-ai-dietitian-app/decisions.md` (today's: Cal AI flow, light look, the dietitian's list, move reminder, tones, pink, icons, two marketing lines) and `store/listing.md`, `store/app-store.md`, `store/google-play.md`, `store/screenshots.md`.

1. **Two marketing lines (D151)** throughout the listings in Turkish, English and German: (1) the affordable pocket dietitian for people without one; (2) for people who have a dietitian: follows the dietitian's list, tracks meals and calories, suggests foods of the same value, keeps them going between visits, never replaces the dietitian. Respect `store/listing.md` "What must not be claimed" (no medical claims, no weight promise, "diyetisyen" fallback "beslenme koçu", no price comparison with a dietitian's fee unless sourced).
2. **New features** in the descriptions: the dietitian's list with swaps, voice logging ("Sen söyle, ben hesaplayayım"), the move reminder, the seasonal icons. Keep within the stores' length limits (count them).
3. **Privacy answers** (App Privacy, Data safety): add what the app now collects: step counts (health data, read, for the move reminder; not stored on the server: check `mobile/src/lib/notifications.ts` and `movePlan.ts` to confirm), the onboarding answers stored with the profile (D142: source, other apps, dietitian yes/no, goal), the photo of a dietitian's list and its reading (`supabase/functions/list-read`, migration 0024: what is stored, for how long; check the code). Say plainly which answers need the lawyer.
4. **Screenshots plan** (`store/screenshots.md`): the eight pictures in the light look, one of them for the second marketing line (the list with a swap, board 175 or 174), and say which use the pink look.
5. **Board 175** (`design/screens/ListeAlternatif.html`): redraw per D154 (1): only lean-protein swaps within ±10 % of 224 kcal. Get the real candidates from the code: run the swap function in `supabase/functions/_shared/dietitianList.ts` for Selin's ızgara tavuk (see `dietitianList.test.ts` for how) and draw exactly what it returns (turkey breast 215 "Listende var", bonito 238, and whatever else it gives). Re-render its PNG and look at it. `python3 design/build.py` reports 0 problems.

### Files you own
`store/` (texts only; no screenshots rendered), `design/screens/ListeAlternatif.html`, its PNG, `design/index.html` and `specs/001-ai-dietitian-app/screens.md` if build.py rewrites them, your notes. Nothing in `mobile/` or `supabase/`.

### Report
Notes: what changed per file, the length counts, the privacy answers and which need the lawyer, board 175's swaps. **Do not commit**; list your files. The architect commits.
