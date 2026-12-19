You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f48-security-followups.md` from the first minute.

## Your work package: what the review of the security changes found (r3, decision D109)

Read `build-state/r3-security-diff-review.md` (findings 1, 3, 5, 6, 9) and D109 in `specs/001-ai-dietitian-app/decisions.md`. Each point: a failing test first, then the fix.

1. **The cap counts requests, not rows** (findings 5 and 6). Today `reserve_ai_call` (`supabase/migrations/0013_security.sql`) counts `ai_calls` rows of the last 24 hours plus live reservations, and `claude.ts` releases a reservation when it writes a row. One chat message with tools writes up to 6 rows; one menu generation 1 or 2; a cache hit writes none but holds a reservation for 5 minutes. Make the cap count **requests**: every accepted `checkDailyCap` is one request kept for 24 hours (the reservation table becomes the request log; nothing is released; `ai_calls` stays the cost log and is no longer counted). Remove `release_ai_reservation` and its call in `claude.ts`. The caps in `supabase/functions/_shared/config.ts` keep their numbers and now mean requests; say so in their comment and in `specs/001-ai-dietitian-app/contracts/api.md`. The tests of f40 (parallel calls, the time zone, the free plate calls) must keep passing; add one that 3 chat messages with tools use 3, not 18.
2. **The guarantee's "recorded on its own day" rule in one place** (finding 1). The server (`supabase/functions/account/handler.ts`, `recordedOnTime`) and the guarantee screen (`mobile/src/lib/purchases.ts`, about lines 340-360, which says it matches the server) must count the same days: move the rule into the rules module (`supabase/functions/_shared/rules.ts`, the shared module both use; read `specs/001-ai-dietitian-app/contracts/rules.md` and add the rule there), give it a test, and use it in both places (the screen then reads `created_at` too). Keep the window as it is.
3. **The blocked list keeps names** (finding 3): when A blocked B and B blocked A, A's own blocked list (board 98, the view near `0010_community.sql:511`) must still name B. Only the people the caller blocked, only in that list; `group_profile` stays as f40 made it.
4. **Account deletion fails loudly** (finding 9): `removeFolder` in `account/handler.ts` throws when the folder is still not empty after its rounds, so the deletion answers an error instead of success with files left.
Database changes go into `supabase/migrations/0016_followups.sql`.

### Files you own
`supabase/migrations/0016_followups.sql`, `supabase/functions/_shared/` (guard, claude, config, rules and their tests), `supabase/functions/account/`, `supabase/tests/`, `mobile/src/lib/purchases.ts` (the guarantee standing only), `specs/001-ai-dietitian-app/contracts/rules.md` and `contracts/api.md` (the lines about this), your notes. Other builders change `mobile/app/(auth)/`, `mobile/app/_layout.tsx`, `mobile/src/lib/onboarding*` and `mobile/app/scan/` meanwhile: do not touch those.

### Checks
Apply the migration with `supabase migration up`; do not reset, stop or restart anything. `bash scripts/check.sh` ends with "all checks passed"; `python3 specs/001-ai-dietitian-app/contracts/rules_check.py` still reproduces every board number. The architect runs `--db` afterwards.

### Report
Notes end with each point, its test (failed before, passes now), the files, the check's summary lines.
