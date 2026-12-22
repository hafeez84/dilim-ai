You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f63-ios-loose-ends.md` from the first minute.

## Your work package: iOS loose ends, proven by tapping

The simulator "iPhone 17e" is yours alone (boot it; the merged app with the widget and health data is installed; rebuild with `npx expo run:ios --device "iPhone 17e" --no-bundler` only if it does not start). The Android emulator belongs to builder f62.

Things that were built but never seen working. For each: tap it (Maestro, `e2e/` has flows and a guide; `scripts/shot.py`), read the database where a row should change, keep a screenshot.
1. **Account deletion to its last screen** (f58, `build-state/f61-merge-android-health.md` section 4): a throwaway user deletes the account from the privacy screen; the app ends on the welcome screen, the user is gone from `auth.users`, and a relaunch stays on the welcome screen. f61 could not see it because no functions were served; they are now.
2. **The widget in English and German** (f57): switch the app's language in the profile, open Today, and look at both widget sizes on the home screen; texts fit their tiles.
3. **The widget when the next meal changes**: after a logged breakfast the card shows the next meal; with every meal logged it shows what `widgetData.ts` says it should.
4. **Health sync on this simulator** (f61 could not add test data here and proved it on another one): open board 14, connect, and say what happens with an empty Health store (no rows, no error, the screen's state).
5. **Never tapped in story 12** (STATE.md, "Not done"): both share sheets (the invite link of a private group, the group menu's share), "Gruba git", deleting one's own comment with its confirmation.
6. **D110**: a cold start through `dilimai:///scan` (the widget's button) and through a link to a sheet: what does the screen look like, can it be closed, where does closing lead. Describe; fix only if the app is stuck or blank.

A defect that is small and certain: failing test first where TypeScript can test it, fix it, show it again. Anything larger: write it down with a screenshot and go on.

### Machine
- Running and **not yours to stop**: the local Supabase stack, the functions with the stubs (`AI_STUB`, `DEV_PURCHASES`, `WEATHER_STUB`; started by the architect), Metro on port 8081 (shared with f62: never restart it, never `CI=1`). Never `supabase stop` or `db reset`. Never the owner's demo (folder `~/apps/dilim-ai-demo`, port 8082, simulators "Dilim AI demo" and "iPhone 17").
- Test users of your own by the fixture (STATE.md, "Test users"; `reference.ts --groups` for a group with members): addresses starting `f63`.
- f62 is fixing an Android link in `mobile/app.config.ts` and walking Android; if you must change a shared screen file, make the edit small and say so in your notes at once.

### Files you own
Files of `mobile/` that a proven defect needs (each listed in the report), new flows in `e2e/`, your notes, screenshots in `build-state/f63-shots/`.

### Checks
`bash scripts/check.sh` without `--db` ends with "all checks passed".

### Report
Point by point: what you did, what you saw (screenshot, rows), defects found, fixed or left; the gate's summary lines; a plain list of what was not verified.
