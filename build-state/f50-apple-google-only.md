# f50
- boards done (19,70 lose e-mail; 71,72 retitled); build.py 0 problems
- todo: png, app edits, checks
- png done, app edits done; todo check.sh --db, sim checks
- local stack: .temp/rest-version was v17.2 (missing image), set to v16.5 (ignored file; backup in scratchpad parent)
- check.sh --db: all checks passed (log /tmp/f50-check.log). todo sim checks
- running: supabase start, functions serve (/tmp/dilim-stub.env), Metro 8081 dev. stop at end
- dev sign-in screenshot ok /tmp/f50-dev-signin.png; running e2e/signup-invite.sh
- dev e2e signup-invite.sh PASS. next: release-JS screenshots
- release: sim needs defaults RCT_enableDev NO (xcrun simctl spawn 'iPhone 17e' defaults write com.dilimai.app RCT_enableDev -bool NO); sign-in release shot /tmp/f50-rel-signin.png no email OK. todo sign-up release shot, apple temp, restore (defaults delete RCT_enableDev)
- release signup shot ok. NOW apple:true TEMPORARILY in config.ts: must restore to false

## Report
Done. Stack, Metro, functions stopped; apple flag back to false (git diff shows only the email line added).
Files: design/screens/Hesap.html, Giris.html (e-mail button removed), design/boards.json (71, 72 retitled), generated index.html, screens.md, png/19, png/70; mobile/src/lib/config.ts (email: __DEV__), auth.ts (comment), app/(auth)/sign-up.tsx, sign-in.tsx (button only when config.authProviders.email).
Checks:
- design/build.py: 135 boards, 0 problems. Eposta is linked from EpostaKod (mutual links), so it is not reported as unlinked; no entry-point change needed.
- check.sh --db: all checks passed.
- Dev mode, iPhone 17e: sign-in shows e-mail button; e2e/signup-invite.sh PASS (sign-up screen e-mail button, code, Today).
- Release JS: sign-in and sign-up have no e-mail button; with apple:true (temporary) they match boards 19 and 70 except Google (off).
Screenshots: scratchpad f50-rel-signin.png, f50-rel-signup.png, f50-apple-signin.png, f50-apple-signup.png (also /tmp/f50-*.png).
Not verified: Apple/Google real sign-in, Android, German/Turkish text on release screens (English simulator).
