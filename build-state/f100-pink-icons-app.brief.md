You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f100-pink-icons-app.md` from the first minute.

## Your work package: the pink look and the app-icon choice in the app (D148, D150)

Read D148, D149, D150 in `specs/001-ai-dietitian-app/decisions.md`, `build-state/light-palette.md` (the pink section), boards 158 to 165 (pink twins), 31 (`Tema.html`: "Renk" and "Uygulama simgesi"), 166 and 167, and `build-state/f97-icon-boards.md` (the icon assets in `mobile/assets/icons/`).

1. **Pink look.** The accent set (accent, onAccent, accentInk, accentInkOnSelected, selected, selectedLine, the fat macro colours and pills) switches between lime and pink. **Do it without touching the screens**: the screens import `colors` from `mobile/src/theme/tokens.ts` statically; keep that. Make the accent values switchable in one place (for example a small theme module that writes the active set into the exported `colors` object and remounts the navigation tree with a key when it changes, or the cleanest equivalent you can justify) so that every existing and future screen follows. Another builder (f102) is writing new screens at the same time and only uses `colors.*`.
   - Default: pink when the profile's sex is female, lime otherwise; set the moment board 02 is answered in the onboarding (the rest of the onboarding is then pink, as board 159 shows).
   - The choice on the theme screen ("Renk: Yeşil / Pembe") overrides it, stored with the profile (a migration with the next free number after `git pull`; check `supabase/migrations/`) and cached on the phone so the first frame is right.
   - Status bar, splash and widget stay as they are (the mark keeps its colours).
2. **App icon choice.** Add `expo-alternate-app-icons` (check its current README and its Expo SDK 58 compatibility first; if it does not support SDK 58, say so and use the closest maintained alternative), configure the seven icons from `mobile/assets/icons/` (default plus six seasonal; iOS 1024 px without alpha, Android foregrounds on the lime background), and build the "Uygulama simgesi" row on the theme screen as board 31 draws it. iOS shows its own notice (board 167); Android may restart the launcher entry: say what you observe. Prebuild and rebuild the dev app.
3. Tests: the default accent from sex and the override (pure function), and a test that `colors` follows the switch.

### Files you own
`mobile/src/theme/` (and a new theme module), `mobile/app/_layout.tsx` (only for the remount), the theme screen (`mobile/app/profile/theme.tsx` or wherever board 31 lives), `mobile/app/(onboarding)/sex.tsx` (only to set the accent on answer), `mobile/app.config.ts` (plugin), `mobile/package.json` / lockfile, a new migration, their tests, your notes, `build-state/f100-shots/`. Not the new list screens (f102) or `supabase/functions/`.

### Running things
Start the build's stack only if not already up (`supabase status`); if f102 started it, use it and never reset it (no `check.sh --db` while f102 might be using it: run `bash scripts/check.sh` and say so). Metro on port 8083. Simulator "iPhone 17e" (f102 uses the Android emulator `Dilim_AI_Pixel`; agree nothing, just do not use it). Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17"). Stop only what you started, by PID. No paid model calls.

### Checks
The gate passes; on "iPhone 17e": a female sign-up turns pink at board 02 and stays pink through Today, the paywall and the menu (screenshots beside boards 158 to 165); switching to Yeşil on the theme screen turns the app lime without a restart; choosing the Yılbaşı icon shows iOS's notice and the home screen shows the new icon (screenshot the home screen).

### Report
Notes: how the switch works, the library and version, what you observed on each platform, the tests, the gate's lines, screenshots, what was not verified. **Do not commit**; list your files.
