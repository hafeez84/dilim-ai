# r5: review of 20 December code (f50 to f55), read at HEAD 0e4cb8f

Findings (all READ, none run):
1. MEDIUM evals/run.ts ~914-935: runner mutates ROUTES[route].model directly, so the AI_TIER guard (chooseRoute) never sees the id: with AI_TIER unset, `--model anthropic/claude-opus-5.5 --yes-spend` calls the paid model (only --yes-spend and a key stand in the way, D123 is procedure, not code). With AI_TIER=paid the runner's stub DB 404s subscription_access => paying=false => forUser swaps in Haiku: every "paid" run silently measures Haiku (since f55).
2. MEDIUM mobile/app/(auth)/email.tsx, email-code.tsx: no __DEV__ guard on the routes (only the buttons are hidden); sendEmailCode has none either. Release safety rests on the hosted project having e-mail off (dashboard setting, D115) while supabase/config.toml still has [auth.email] enabled=true, enable_signup=true: a project made or config-pushed from the repo has e-mail sign-up (D101 pre-registration attack surface).
3. MEDIUM mobile/src/lib/auth.ts:134 signOut() (the one calling GoogleSignin.signOut) is called nowhere; real sign-out and deletion use profile.ts signOutHere. Google SDK keeps its account; no revokeAccess on delete.
4. LOW supabase/functions/_shared/claude.ts routeConfig (DB read + subscription_access rpc + 'active'|'grace') has no test; claude.test.ts passes a client and bypasses it; meal-advice/review tests assert ROUTES.x.model (tautology).
5. LOW mobile config authProviders.apple=false: iPhone shows only Google (rule 4.8, D115 says Apple+Google).
6. LOW free tier is the default: a typo ('Paid') in production sends real users' data to free providers; fail-open by design (D119).
7. LOW paid tier accepts any non-:free `x/y` id from ai_models (not only anthropic/); skip_nonce_check=true (replay of a stolen Google token).
8. INFO project refs/org ids in public repo (not secrets); no key shapes found by git grep.
Sound: models.ts tier logic and chooseRoute/forUser (free refuses non-:free; unpaid in paid tier gets Haiku+ZDR; failed access read = non-paying; failed row read = default), ai_models RLS (no policy, revoke), subscription_access values.
Not read: e2e flows, push code, Firebase wiring beyond app.config.ts, evals results JSON, RESULTS.md, apple path.
