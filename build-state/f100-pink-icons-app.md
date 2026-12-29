# f100 pink look + icon choice (D148, D150) -- DONE, not committed
## Done
- tokens.ts: accents{lime,pink}, accentFor(sex, choice), applyAccent (writes colors + pills.all/leave), markSkin '#A3E635'
- boot.ts: sync SecureStore read of 'dilim.accent', applyAccent before any screen; index.ts entry (package.json main)
- accent.ts: switchAccent (cache + resume list + expo reloadAppAsync), useAccent in _layout (reopen screens after reload; follow profile sex/accent), chooseAccent (profiles.accent then switch)
- sex.tsx: answer -> switchAccent; resume [sex, next]
- migration 0025_accent.sql (profiles.accent lime|pink|null, grant update); applied with `supabase migration up --local`
- expo-alternate-app-icons 11.0.0 pinned; plugin in app.config.ts, names in src/theme/appIcons.ts
- theme.tsx: Renk + Uygulama simgesi cards (board 31); theme.json tr/en/de
- tests: src/theme/accent.test.ts (2)
- iOS walked on iPhone 17e (shots in build-state/f100-shots/, compare-pink.png)
## Decided
- remount cannot work: 113 files StyleSheet.create at module scope, some module constants -> JS reload + reopen screens
- switch happens on Continue of board 02 (ChoiceScreen keeps the pick local; not my file)
## Open (not my files)
- BrandMark.tsx, Character.tsx: fill colors.accent -> colors.markSkin (mark turns pink now)
- Android: not prebuilt/run (f102 owns the emulator)
## Commands
- deno test -A mobile/src/theme/accent.test.ts
- bash scripts/check.sh  -> all checks passed
- walk: build-state/f100-shots/walk.sh (needs Metro 8083, app on iPhone 17e, stack up)
- open app on 8083: xcrun simctl openurl 7393B9C5-0F3A-432C-B2F5-26C4090F1C6F "dilimai://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8083"
