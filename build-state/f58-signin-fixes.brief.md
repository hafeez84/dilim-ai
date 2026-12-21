You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f58-signin-fixes.md` from the first minute.

## Your work package: two sign-in defects found by review r5 (findings 2 and 3 in `build-state/r5-dec20-review.md`)

Read D115 and D116 in `specs/001-ai-dietitian-app/decisions.md`, `mobile/src/lib/auth.ts`, `mobile/src/lib/profile.ts` (`signOutHere`), `mobile/src/lib/config.ts` (how `__DEV__` gates the e-mail button), `mobile/app/(auth)/email.tsx` and `email-code.tsx`.

1. **The e-mail path must not exist in a release build** (D115). Today only the buttons are hidden; the routes and `sendEmailCode` can still be reached, for example by the link `dilimai://email`. Make both screens leave to the welcome screen when the e-mail provider is off, and make `sendEmailCode` and the code check refuse outside development, using the one existing switch in `config.ts` (do not add a second one). Development builds, the Maestro flows and the tests keep working as they do.
2. **Signing out must also sign out of Google.** `auth.ts` has a `signOut()` that calls `GoogleSignin.signOut()`, but nothing calls it; the real path is `signOutHere` in `profile.ts`, used by the sign-out button and after account deletion. Make the one real path clear Google's session too, and on account deletion also call `revokeAccess()`. A failure of Google's call (not signed in with Google, no network) must never stop the sign-out or the deletion. Remove the function nobody calls if it is then dead. Look up the current API of `@react-native-google-signin/google-signin` at the version in `mobile/package.json` before writing.
3. Tests first for both (see them fail), in the style of the tests next to these files.

No simulator is needed and none is yours: another builder (f57) is building a native widget in `mobile/` right now. Touch only the files below; do not run `npm install`, prebuild or a native build.

### Files you own
`mobile/src/lib/auth.ts`, `mobile/src/lib/profile.ts`, `mobile/app/(auth)/email.tsx`, `mobile/app/(auth)/email-code.tsx`, their tests, your notes.

### Checks
The app's type check, lint and tests as `scripts/check.sh` runs them for `mobile/` (read the script and run those steps; do not run it with `--db`). If a failure comes from f57's unfinished files and not from yours, say which.

### Report
Files and why, the failing-then-passing test output, what was not verified (nothing was tapped: say so).
