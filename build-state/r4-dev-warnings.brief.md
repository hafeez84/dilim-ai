You are a checker in the Dilim AI build harness. Project root: this folder. **You change no app code**; your only file is `build-state/r4-dev-warnings.md`.

## Your work package: what the development warnings say

Builders keep seeing the development toast "Open debugger to view warnings" (decisions.md note 127 calls one of them known). Nobody has read them all. On the iOS simulator "iPhone 17e" (booted, development build, Metro on 8081; never touch "iPhone 17"; builder f44 may use the simulator briefly for the camera: do not uninstall or erase), sign in the reference user (`e2e/README.md`: the fixture with `--menu --groups`, an e-mail like `r4@example.com`, `python3 scripts/shot.py --signin …`), open the story day (`?now=2026-12-28T19:34`) and walk the main screens: Today, the add sheet, the menu tab and a menu meal, progress, the dietitian, the profile and its sub-screens, groups and a feed, the camera, water, a meal's detail. Collect every warning and error the app logs: Metro's output (`/private/tmp/claude-501/-Users-hafizullahqasemi-apps-dilim-ai/965c6adc-78f2-4d1c-b0ee-4fc83a5756f8/tasks/bowo9kjdu.output` is Metro's log; read only its new lines), `xcrun simctl spawn "iPhone 17e" log show --last 10m --predicate 'process == "DilimAI" OR process CONTAINS "Dilim"'` if useful, and LogBox's own list (`scripts/app-eval.mjs` can read app state; see how other notes used it).

For each distinct warning: its text, where it comes from (file:line in `mobile/` if it is the app's, else the library), which screen triggers it, and whether it points at a real defect (a missing key, a state update after unmount, a deprecated API that will break, a slow list) or is harmless (a known library notice). Trace each into the code before you judge it.

Delete your throwaway user at the end (`docker exec supabase_db_dilim-ai psql -U postgres -d postgres -c "delete from auth.users where email = 'r4@example.com'"`) and sign the app out.

### Report
End your notes with the list, real defects first, each with file:line and how sure you are.
