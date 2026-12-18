# s8-screens: profile and privacy screens (T132 to T136)

Simulator "iPhone 17e B" (2AF2873A-BC9B-4297-8C52-4ADBE803889E), test user deniz-b@example.com.
Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us8/

## Board files (brief's names differ)
55 Profil, 56 KisiselBilgi, 57 HedefDuzenle, 59 Tercihler, 60 Dil, 64 Verilerim (has Çıkış yap),
65 Aydinlatma, 79 HesapSil, 80 VeriIndir, 99 RizaGeriAl, 107 Destek. Profile has no sign-out row: it is on 64.

## Done
- profileView.ts + test (5 tests), profile.ts, components/ListRow.tsx, Screen largeTitle prop
- all 8 screens written; exclusions + target-reached wired; sign-in mail link; Today avatar -> /profile
- i18n tr/en/de profile.json (keys match)
- board 57 sentence 1.500 -> 1.600 (HedefDuzenle.html; architect said BeslenmeHedefleri.html, no such
  file), build.py 0 problems, PNG re-rendered (D68)
- overrideLimits uses rules.overrideFloor; macro and heart_kidney protein limits in stepTarget
- tsc and lint clean for my files (purchases.ts errors are the other builder's)

## Now
- comparing boards with presets, then walking plan-update with real taps

## Left
- compare 55,56,57,59,60,64,65,79,80,99,107
- walk: height, override set/remove, health condition, language de and back, health score off,
  exclusions; account (export, delete, support) when it answers
- report

## Decided
- Editing a sign-up answer from 56/55 (sex, birth date, height, workouts, target, pace, health): the
  question screen is rendered by personal.tsx?edit=<field> (onboarding screens are not mine and tie to
  the onboarding store); same title/subtitle/control as the question board, back button, "Kaydet".
- Weight row -> /weigh-in (board 35). Health conditions: personal.tsx?edit=health (dietitian-notes row
  must navigate there: one line in a file not mine; report).
- Sign-out clears today:* and scanQueue:* AsyncStorage keys, then auth signOut.
- Language: i18n.changeLanguage + profiles.language. Applying profiles.language at app start needs
  session.tsx or i18n.ts (not mine): report.
- Support mail link on sign-in shown only when config.supportEmail is set (null now; D26 precedent): report.

## Shapes (build-state/s78-shapes.md)
- plan-update: send only changed fields; {pace} ok; keep goal = {goal:'keep'} only; answer plan has overridden
- subscription_access rpc -> renewsAfterDeletion decides board 79's warning

## Commands
- side by side: python3 scratchpad/side.py OUT board.png[@top] shot.png
- dev presets: /profile?preset=board, /profile/privacy?preset=board&show=withdraw|export|delete
- checks: cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint; root: deno test -A mobile/src/
