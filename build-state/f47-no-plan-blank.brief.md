You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f47-no-plan-blank.md` from the first minute.

## Your work package: a signed-in user without a saved plan sees a blank screen (decision D108)

`build-state/f45-stale-session.md` found that a signed-in user without a profile row lands on a blank dark screen: the guards in `mobile/app/_layout.tsx` (`Stack.Protected`) send such a user to `(auth)`, whose first screen `sign-up` (`mobile/app/(auth)/sign-up.tsx`) should redirect to the questions (`<Redirect href={resumeHref(answers)} />`, about line 97) or finish saving the plan (the comment "Already signed in (saving failed before, or the plan was never saved)"). Nobody has read why the screen is blank instead.

Two real ways into that state; reproduce both on the iOS simulator "iPhone 17e" (booted; never touch "iPhone 17", the owner's demo):
1. A new person taps "Zaten hesabım var" (I already have an account) on the welcome screen, enters an e-mail nobody has used (`f47-new@example.com`) and the code from Mailpit (http://127.0.0.1:54324): the code creates the account (`shouldCreateUser: true` in `mobile/src/lib/auth.ts`), which has no plan.
2. A person answers the questions, signs up with the code, and the plan is not saved (simulate the failure of `onboarding-complete` without touching the shared stack: e.g. relaunch the app right after the code is accepted, before the save answers; say what you did), then relaunches.
For each: what the app shows (screenshots), and why, traced in the code. Then fix it so that case 1 lands on the first question of the sign-up (board 02, the plan is made from the answers, then saved into the existing account without a second code) or another screen a board draws for it (look in `design/boards.json`; say which and why), and case 2 resumes the questions or the save with the answers kept on the phone. No blank screen in either. Look at how `email-code.tsx` and `sign-up.tsx` already handle `hasProfile === false`.

### Files you own
`mobile/app/(auth)/*`, `mobile/app/_layout.tsx` (guards only), `mobile/src/lib/onboarding*.ts`, a Maestro flow under `e2e/` with its README row, your notes.

### Checks
`bash scripts/check.sh` ends with "all checks passed" (do not reset, stop or restart the stack or Metro). Walk both cases end to end after the fix: the plan is saved (`docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select u.email, p.id is not null from auth.users u left join profiles p on p.id = u.id where u.email like 'f47-%'"`) and Today opens. Delete your throwaway users afterwards.

### Report
Notes end with: both reproductions with the cause, the fix, both walks with screenshots and the database reading, the check's summary lines.
