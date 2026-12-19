You are a code reviewer in the Dilim AI build harness. Project root: this folder. **You change no file** except your notes, `build-state/r3-security-diff-review.md`.

## Your work package: review today's security changes

Packages f40 and f42 (decisions D101, D104, D105 in `specs/001-ai-dietitian-app/decisions.md`; their notes `build-state/f40-security-fixes.md`, `build-state/f42-security-rest.md`) changed the server's sign-in rules, the AI cap, the guarantee, weigh-ins and rate limits. Read the diff: `git diff 7231f41 HEAD -- supabase/` (and `git log --oneline 7231f41..HEAD -- supabase/` for the commits). Look for what would hurt a real user or let one user harm another:
- the AI cap: can a normal user be refused though under the cap (reservations not released: routes where `checkBeforeAi`/`checkDailyCap` runs but `claude.ts` never writes the row, e.g. a refused request, an error before the call, the stub path, `menu`, `chat`, cron paths)? Can the cap still be passed?
- the guarantee's `recordedOnTime`: can an honest user who logs late at night, in another time zone, or offline (the app queues photos and logs them later: `mobile/src/lib/offlineQueue.ts`) lose days they really logged?
- weigh-ins: does anything legitimate (onboarding's first weigh-in, the weigh-in function, health import, the fixtures) now fail?
- sign-in: does anything in the app or the tests still use a password, a magic link of a type the new rules refuse, or `signUp`?
- the new SQL functions: `security definer` with `search_path`, grants, advisory-lock keys that collide.
For every finding: file:line, what goes wrong, a concrete case, and certain / likely / suspicion; trace each into the code. You may run read-only commands and the existing tests; do not write to the database except through tests that clean up after themselves.

### Report
End your notes with the findings ranked most serious first, then one line per file read.
