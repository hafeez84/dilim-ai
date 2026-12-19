You are a code reviewer in the Dilim AI build harness. Project root: this folder. **You change no file** except your notes, `build-state/r1-groups-review.md`. Other builders work in the same folder at the same time.

## Your work package: read the groups code line by line (decision D84)

Decision D84 in `specs/001-ai-dietitian-app/decisions.md` says the architect's own reading of the groups screens, written by free models on 19 December, is still to do. You do that reading. Read first: `CLAUDE.md`, decisions D81 to D99, `specs/001-ai-dietitian-app/contracts/api.md` (the groups part), and the migration `supabase/migrations/0010_community.sql` (what the database allows) with `0012_private.sql`.

The files: `mobile/app/groups/[id].tsx`, `mobile/app/groups/comments.tsx` (or the comments route under `mobile/app/groups/`), `report.tsx`, `new.tsx`, `join.tsx`, `mobile/src/components/ContentMenu.tsx`, `GroupMenu.tsx`, `Avatar.tsx`, `mobile/src/lib/groupsView.ts` (the two suffix functions especially) and `mobile/src/lib/groups.ts` (or whichever lib file the screens call). For each screen compare with its board in `design/screens/` (find it in `design/boards.json` by its route).

Look for real defects, the kind that would show up for a user or lose data:
- wrong or missing error handling (a failed insert shown as success, a rejected promise swallowed, an error that leaves a spinner forever, offline);
- races (double taps that post twice, a stale list after delete, state set after unmount, two requests answering out of order);
- what a user can see or do that they should not (a blocked user's content, someone else's delete row, a non-member reading a private group), checked against what the database's policies really allow;
- texts not taken from the i18n files, wrong plural or number formats, a button whose destination differs from its board;
- dead code, needless complexity, anything that does not match the codebase's own patterns (compare with the menu or meal screens).

For every finding: the file and line, what goes wrong in one sentence, a concrete way to make it happen (inputs, taps, state), and how sure you are (certain because you traced it / likely / a suspicion). Trace each one to the end before you write it down: read the called function, the policy, the component. A finding you could not trace is marked as a suspicion. Do not pad the list: no style preferences, no "consider adding tests".

You may run read-only commands (`grep`, `git log`, `git blame`, `deno test` of existing tests, reading the database with `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select …"`). Do not write to the database, the simulators or the emulators.

### Report
End `build-state/r1-groups-review.md` with the findings ranked most serious first, then one line per file read ("read, nothing found" where that is so).
