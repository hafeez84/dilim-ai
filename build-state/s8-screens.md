# s8-screens: profile and privacy screens (T132 to T136)

Simulator "iPhone 17e B" (2AF2873A-BC9B-4297-8C52-4ADBE803889E), test user deniz-b@example.com.
Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us8/

## Board files (brief's names differ)
55 Profil, 56 KisiselBilgi, 57 HedefDuzenle, 59 Tercihler, 60 Dil, 64 Verilerim (has Çıkış yap),
65 Aydinlatma, 79 HesapSil, 80 VeriIndir, 99 RizaGeriAl, 107 Destek. Profile has no sign-out row: it is on 64.

## Done
- read brief, decisions, spec US8, api.md, data-model, boards, existing code

## Now
- writing src/lib/profileView.ts (+test), profile.ts, then screens

## Left
- profileView.ts + test; profile.ts
- profile/index, personal (+ ?edit=<field> question screens), nutrition-goals, preferences, language,
  privacy (+79,80,99 dialogs), privacy-notice, support; sign-in mail link; exclusions + target-reached
- i18n tr/en/de profile.json
- Today avatar -> /profile (one edit, other builder edits same file)
- compare boards, walk with real taps when functions answer, checks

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

## Commands
- checks: cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit && npx expo lint; root: deno test -A mobile/src/
