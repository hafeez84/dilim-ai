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

- compared 55,56,57,59,60,64,65,79,80,99,107 (scratchpad verify/us8/side-*.png): match; fixed name input
- walked (maestro flows in scratchpad/flows, output verify/us8/maestro): height 178->180 (plan row,
  same 2050), workouts 3-5 -> 2400 toast + Today 2400, override 2200 (floor 1950 amber) + reset ->
  2400, pace fast 1950, diabetes -> 2400 restricted (no fast option), language de and back
  (profiles.language), health score off -> day detail hides score, export (file in exports bucket,
  22 tables), support (support_messages row), consent withdraw -> plan-update 403 -> board 64 ->
  re-grant (consents rows f, t)

- exclusions from profile -> plan-update (no AI call) -> {seafood,gluten}; board 93 new target 78 kg ->
  Today; sign-out -> welcome, AsyncStorage today:*/scanQueue:* cleared, 0 notifications; delete
  (deniz-del3, trial) -> dialog with warning -> welcome, 0 rows in every table, 0 files, OTP for the
  address refused; units lb/ft + tone direct written; links to subscription and dietitian
- fixed on the way: toast shown twice (claimed/blur), day plural, account delete 204 parse
  (accountGone fallback), sign-out leaves unregistered profile screens (router.replace('/'))
- checks: tsc clean, lint clean, deno test mobile/src 92 passed

- report accepted (T132-T136)

## Follow-up package (now)
1. language at start in session.tsx (profile language wins before first signed-in screen; pure choice tested)
2. dietitian-notes.tsx "Sağlık durumu" row -> /profile/personal?edit=health
3. units everywhere: format.ts tested pair (lb<->kg10, ft/in<->cm), weigh-in, weight-history,
   target-reached, (tabs)/progress, progress.ts, progressView.ts; walk weigh-in in lb
4. when told server 204 fixed: remove accountGone workaround if plain call works; delete throwaway again

## Follow-up done
- 4: accountGone removed; plain delete of deniz-del4 -> welcome, 0 rows, keys/notifications cleared
- 2: dietitian-notes health row -> /profile/personal?edit=health&from=notes (no toast there)
- 1: session.tsx applies profiles.language (format.appLanguage, tested) before booted; sign-out -> phone
  language. Relaunch frames (verify/us8/start/frames.png): first painted frame already German
- 3: format.ts Units, shownWeight/storedWeight (round trip tested 30-300 kg; 0.2 lb step = 1 kg10),
  formatWeight/formatHeight/weightNumber; progress.json weight values carry their unit; weigh-in,
  history, target reached, progress (chart in display tenths), profile edits (height ft/in stepper
  via NumberStepper format prop, target lb, pace lb strings in profile.json imperial.*)
- NumberStepper: format prop, adjustsFontSizeToFit (200,4 lb fits)
- question frames now centre the control like boards 02-09 (board 10 one block)
- weigh-in in lb 200,0 -> weigh_ins 90.7, plan target date = kg screen's (24 Haziran 2027)
- checks: tsc clean, lint clean, deno 97 passed, build.py 0 problems
- deniz-b reset to metric, tr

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
- last: weekly-review weight change and notes target row via formatWeight (dietitian.json targetValue
  carries units; progress.json "kg" key removed, unused); kg unchanged vs boards 36, 26; lb verified
  (verify/us8/lb/side-36.png, side-26.png)
