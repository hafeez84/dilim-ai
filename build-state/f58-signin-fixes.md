# f58 sign-in fixes (r5 findings 2 and 3)
Status: started. Doing: read files.
Done: -
Left: D115 release-build e-mail gate (email.tsx, email-code.tsx, auth.ts); D116 Google sign-out in profile.ts signOutHere + revokeAccess on deletion; remove dead signOut if unused; tests first.
Checks: mobile type check, lint, tests as scripts/check.sh runs them (no --db).
Finding: Deno cannot load auth.ts/profile.ts (React Native imports), and config.ts fails Deno type check (__DEV__ undeclared; config.ts not mine). A Deno test of the gate is impossible without touching config.ts. Test file tried and removed. Report it; verify with tsc + lint.
Google SDK 17.0.0: signOut(): Promise<null>, revokeAccess(): Promise<null> (installed src + Context7 docs).
Plan: auth.ts drop dead signOut; sendEmailCode/verifyEmailCode refuse when !config.authProviders.email; email screens router.replace('/') when off; profile.ts signOutHere(scope, googleRevoke) calls GoogleSignin.signOut or revokeAccess, errors ignored.
Done: auth.ts gate + dead signOut removed; profile.ts leaveGoogle (signOut in signOutHere, revokeAccess in deleteAccount); email.tsx and email-code.tsx redirect to '/' when off (useEffect + return null after hooks).
Next: run tsc, lint, tests; deno fmt not needed (no server files).
Done: checks pass (tsc 0, expo lint 0, deno 183 passed). Left: report.
Fix: leaveGoogle now try/catch + config.authProviders.google gate (coordinator request).
