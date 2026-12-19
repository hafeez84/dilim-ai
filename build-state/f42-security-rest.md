# f42 security rest (D105)
Tests: `deno test -A --config supabase/functions/deno.json supabase/tests/security.test.ts` (steps 8,9,10)
- 1 photo_path: DONE (0014 constraint; step 8 failed without it, passes)
- 2 weigh_ins: DONE (0014 policies, update revoked; step 9)
- 3 rate limits: table rate_slots + take_rate_slot (0014, applied, step 10); TODO guard.ts checkRateLimit, 3 handlers, function tests, api.md
- 4 dead localDate param: TODO
No db reset. Container: supabase_db_dilim-ai (docker exec ... psql -U postgres).
## Done (all four)
- 3: guard.ts checkRateLimit, config.rateLimits, account export/support, barcode; tests in account.test.ts, barcode.test.ts; api.md written
- 4: checkBeforeAi(userId, route); callers menu, guard.test, guarantee.test
- check.sh: all checks passed. App: daily_limit shows existing error line (privacy/support: setFailed) or /scan/limit (barcode via errorShown)
- rls.test.ts: weigh_ins entry without update; D55 step dated 2026-12-18. check.sh --db run + weather-refresh run.
- weather-refresh curl run after gate
