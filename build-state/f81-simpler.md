# f81 simpler (D139 eleven simplifications in the app)
## Done
- (starting) read docs
## Now
- reading D139, ux-review, board diffs
## Left
- 1..11
## Decisions
## Commands
- bash scripts/check.sh
- 1 done (code): TextField.tsx numberField when no `below` (board 35 keeps none); onboarding height.subtitle, target.lose/gain, health.subtitle (09); profile imperial.lose/gain x3 langs
- 2 done (code): sign-up.tsx consents above buttons
- 3 done (code): foodList.ts searchTab (+test), search.tsx two tabs; food.json (removed search.mine, search.meals, search.mineHint), meal.save, log.manual.keep/hint
- 4 done (code): scanView.ts questionOf/answerOf (+test), question.tsx one tap, scan.json question.titleTwo/titleOne->title, question.show removed; scanFlow presetScan one question
- 5 checked in code: scan/index.tsx shows only camera.hint "Tabağın tamamı kadrajda olsun" (verify on sim)
- 6+7 done (code): menu.json change.title, sheet.left/leftLast (count dropped), preparing.pill removed, meal.snap; menu.tsx pill removed; dev/components text
- 8 done (code): profileView.ts PROFILE_ROWS (+test); profile/index.tsx renders from it, no loadStreak; profile.json rows.history, rows.badges, values.days, values.daysOne removed
- 9 done: advice.tsx clock -> spacer
- 10 done: welcome.body, progress adherence, subscription locked.body (shared with profile/subscription.tsx card; renew.body (123) is its own key, left as board 123)
- 11 done: (tabs)/index.tsx no meals section when no meals; today.json empty removed
## Now: gate (tsc, lint, tests), then simulator
- gate parts ok: tsc, lint, deno test mobile/src 219 passed
## Now: simulator "iPhone 17e" (was shut down; booting). user f81@example.com
- signed-out walk PASS (maestro flow scratchpad/m/signup.yaml): typing 178/92/80, consents gate email button
- shots: signup-compare, search-compare ok; NEXT scan-profile-compare, menu, today first day, 102, 44, 22
- question single tap PASS via stub (maestro scratchpad/m/question.yaml): tap Sıvı yağ -> advice
- menu-compare ok; camera-question ok. NEXT today first day, 102, 44, profile/progress taps, EN/DE
- profile walk PASS (no history/badges rows, widgets under Uygulama opens); progress walk PASS (Kilo takibi->Kilo geçmişi, tile->badges)
- meal detail Kayıtlılara ekle -> saved tab toast PASS. NOW: first-day user f81-first (code 372661), locked f81-locked (629209, free_advice_used set true)
- EN looked (scratchpad/lang/en.png): menu card title wrapped -> EN 'Remaining days', DE 'Restliche Tage' (button says Change/Ändern). NOW DE
- DE meal button shrank: DE wording now Merken/Gemerkt (meal.save, log.manual.keep, food.search.saved, savedHint, meal.saved)
- EN/DE looked (en-screens, de-screens, en-de-signedout). NOW gate, then delete f81 users
## DONE
- gate: bash scripts/check.sh -> all checks passed (136 boards 0 problems; server 160 passed; mobile 219 passed)
- users f81*, f81-first, f81-locked deleted; app left signed out, language tr; "iPhone 17e" shut down again (was off at start)
- shots: build-state/f81-shots/ (15 files)
