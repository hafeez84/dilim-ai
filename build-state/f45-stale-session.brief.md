You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f45-stale-session.md` from the first minute.

## Your work package: the app stays on its splash with a session of a user who no longer exists (decision D106, second defect)

Read D106 and `build-state/f43-android-rest.md` (setup: after a database reset the app kept its stored session and never left the splash; `pm clear` cured it). The splash waits on `ready` in `mobile/app/_layout.tsx`; `loading` ends only when the sign-out callback fires or after the profile read (`mobile/src/lib/session.tsx`, about lines 40 to 80).

1. Reproduce it on the iOS simulator "iPhone 17e" (boot it if it is shut down; never touch "iPhone 17", the owner's demo): sign in a throwaway user made with the fixture (`supabase/tests/fixtures/reference.ts`, an e-mail like `f45-a@example.com`; `e2e/README.md` shows how), then delete that user with the service role (`supabase.auth.admin.deleteUser`, or `docker exec supabase_db_dilim-ai psql … "delete from auth.users where email = 'f45-a@example.com'"`), then relaunch the app. Also the real-world case: the account deleted on another phone while this one keeps its session (the same thing). Write what the app shows, how long, and what the session code does (add temporary logging if needed, remove it after).
2. Find the cause in the code and fix it: a session whose user is gone must end in the signed-out welcome screen within a few seconds, never a splash that waits for ever. Read supabase-js's current documentation (`getSession`, `getUser`, `onAuthStateChange`, refresh failures) before choosing. Offline must keep working as now (a returning user offline is not signed out: read the `ponytail:` comments in `session.tsx`).
3. Test what can be tested without a device (a pure function, if the decision can be one) and walk both cases on the simulator: deleted user → welcome screen; normal user → Today as before.

### Files you own
`mobile/src/lib/session.tsx`, `mobile/app/_layout.tsx` (only for this), a test file next to what you test, your notes.

### Checks
`bash scripts/check.sh` ends with "all checks passed" (do not reset the database; do not stop or restart the stack or Metro). Another builder may use "iPhone 17e" for a camera check meanwhile: do not uninstall the app or erase the simulator.

### Report
Notes end with: the reproduction, the cause, the fix and why, the walks of both cases with screenshots, the check's summary lines.
