You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it.

## Your work package: finish a package another builder had to leave half done

Another builder was working from the brief `build-state/f6-groups-list.brief.md` (two screens of story 12: the list of groups, board 67, and the blocked list, board 98) and was cut off in the middle of writing `mobile/app/groups/blocked.tsx`. Its notes are in `build-state/f6-groups-list.md`.

1. Read `build-state/f6-groups-list.brief.md` completely: it is your brief too, with the same files you own, the same rules and the same checks. Read everything it lists under "Read first".
2. Read `build-state/f6-groups-list.md` and what already exists: `mobile/app/groups/index.tsx`, `mobile/app/groups/blocked.tsx`, `mobile/src/i18n/{tr,en,de}/groups.json`. Treat the existing code as a colleague's unfinished draft: check every part of it against the brief and the two boards (`design/screens/Gruplar.html`, `design/screens/Engellenenler.html`) and correct what does not match; complete what is missing.
3. Still to do for certain: finish `blocked.tsx`; register the two routes in `mobile/app/_layout.tsx`; give the Gruplar row of `mobile/app/profile/index.tsx` its `onPress`; make the three `groups.json` files hold exactly the same keys; run the checks of the brief and paste their real last lines.
4. Append your notes to `build-state/f6-groups-list.md` under a heading "Finished by a second builder": what you found in the draft, what you corrected and why, the outputs of the checks, and anything you could not do as written.

One known thing: `npx tsc --noEmit` currently reports two errors in `mobile/app/groups/index.tsx`, both because the routes `/groups/new` and `/groups/<id>` do not exist yet (expo-router's typed routes; those screens are another package). Do not cast and do not create those two files: leave the two `router.push` calls as plain strings, make sure these are the only two errors left, and list them in your notes.
