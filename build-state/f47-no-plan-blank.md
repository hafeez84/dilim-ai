# f47 notes
- started
- case1 warm: code accepted -> lands on question 1 (not blank) /tmp/f47/02.png; trying cold relaunch
- case1 COLD relaunch: blank (/tmp/f47/03.png). state: (auth) navigator index route = 'email' (alphabetical first, protected when hasProfile=false) -> blank. fix: unstable_settings initialRouteName sign-up in (auth)/_layout
- case1 fixed+walked: initialRouteName sign-up; e2e/signup-existing-session.yaml; db f47-new -> t; shots /tmp/f47/05,09. next: case 2
- case2 attempt1: patching supabase.functions.invoke did not take (plan saved for f47-two). retry with globalThis.fetch override
- case2: fetch override on onboarding-complete -> 'No connection' on sign-up, f47-three has no profile (/tmp/f47/14.png). cold relaunch next
- case2 fixed+walked (/tmp/f47/14,15,16), db f47-three f->t; users deleted; README row added. next: check.sh
- check.sh: all checks passed. DONE; write report
