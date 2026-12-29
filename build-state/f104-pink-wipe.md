# f104 pink wipe on board 02 -- DONE, not committed; check.sh all checks passed (241 passed)
## Done
- BrandMark.tsx, Character.tsx: skin + stem colors.markSkin (mark lime in pink look; seen in f104-shots/mark-pink.png)
- boards 02 + 159: wipe line in the Motion comment
- ChoiceScreen (Onboarding.tsx): prop accentOf; on a pick measures root, row, footer (getBoundingClientRect);
  AccentLayer = copies of fill, selected row (+tick, Grow), Continue in one palette (accents[...] values);
  old look unclipped, new look in a clip sliding in from the right (translateX x2, native driver), 500 ms boardEase;
  at end: overlay dropped if new look == booted look; reduce motion -> at once
- sex.tsx: accentOf={(sex) => accentFor(sex, null)}; reload on Continue unchanged (f100 switchAccent)
- recording: f104-shots/wipe.mp4 (walk.sh + wipe.yaml), frames wipe-frames.png, continue-frames.png
## Findings
- Continue: no lime anywhere after reload, but the reload is visible: ~0.7 s black (+ dev "Downloading" banner),
  welcome ~0.3 s (pink), then pushes of 02 and 03. Hiding it needs _layout.tsx (not mine).
- no-reload onboarding: every shared component builds styles at module scope -> not small, not done
## Commands
- bash scripts/check.sh
- Metro: cd mobile && npx expo start --port 8083 --dev-client (my PID 80065, stopped)
- signed-out state: xcrun simctl keychain 7393B9C5-0F3A-432C-B2F5-26C4090F1C6F reset, reopen app
- build-state/f104-shots/walk.sh
