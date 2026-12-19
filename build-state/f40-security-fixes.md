# f40 security fixes (D101)
Rules: no db reset, no stack restart. `supabase migration up` for 0013 (APPLIED locally; last part of the file, "1 (the database side)", was applied by psql). Test users f40-*@example.com.
Tests: `deno test -A --config supabase/functions/deno.json supabase/tests/security.test.ts`
## Status
- 1 auth: DONE in files (config.toml: enable_confirmations=true, confirmation template, password_verification_attempt hook; 0013: private.hook_refuse_password). Proved on a 2nd gotrue container (port 59999, removed): signup gives no session, password login rejected, code sign-in works. LIVE STACK NEEDS RESTART; step "1" of security.test.ts fails until then.
- 2 plates sub-folder: policy+bucket (0013) DONE, step 2 passes. removeFolder recursion in account: TODO
- 3 group_profile: DONE (step 3)
- 4 weigh-in future + review cap: TODO
- 5 cap: reserve_ai_call RPC DONE (step 5); guard.ts use: TODO
- 6 guarantee created_at: TODO
- 7 exercise kcal + bucket: DONE (step 7)
## Decisions
- A trigger on auth.users cannot tell password sign-up from code sign-up (OTP users get a random password hash too). Used confirmations + password-verification hook instead.
- Reservation rows: ai_calls model='reserved', count 5 min, real row replaces; cap counts rolling 24h by created_at.
- 4 weigh-in future DONE (handler now opt, tests); 5 guard.ts DONE + guard.test; next: fix function tests that fill caps (meal-advice, chat, menu, review), 6 guarantee, review cap test
- 5 reservations moved to table ai_reservations + release in claude.ts send; review cap 5; 6 DONE (account recordedOnTime, fixture stamps). Left: full check, test for free plate failures optional, report
- plates bucket limit 6 MiB (above MAX_IMAGE_BASE64); migration edited, applied by psql; test uses 7 MiB
