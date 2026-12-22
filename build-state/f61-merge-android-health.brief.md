You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f61-merge-android-health.md` from the first minute.

## Your work package: finish the merge of health data into the widget's tree, then prove both on the devices

The folder is **in the middle of a git merge** (`git status`): the branch of f60 (real HealthKit and Health Connect) is being merged into `main`, which already holds f57 (the home-screen widget). Three files conflict: `mobile/package.json`, `mobile/package-lock.json`, `mobile/app.config.ts`. Read both builders' notes first: `build-state/f57-native-widget.md` and `build-state/f60-health-native.md` (the second lists what must be run on Android).

1. **Resolve the conflicts by keeping both sides**: both sets of packages (exact versions as each side pinned them), both plugin blocks and f60's Android permissions and `minSdkVersion` in `app.config.ts`. Lock file: take one side, then let npm rewrite it from the merged `package.json` (Node from `mobile/.nvmrc`; `npm install` in `mobile/`), and check that both sides' packages are in it at their pinned versions. `git add` the three files; **do not commit** (the architect concludes the merge). Then type check, lint and `deno test -A --quiet mobile/src/`.
2. **Android** (emulator `Dilim_AI_Pixel`; `ANDROID_HOME=~/Library/Android/sdk`, `GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json`, read nothing else in `~/.dilim-ai/`): prebuild, build, install, and run f60's six Android checks from its notes (Health Connect present, data added in it, grant all and read `activity_days` and `weigh_ins`, no duplicates after a second open, refuse all, grant only steps, the privacy-policy link on Android 14 and later). Then show the widget still works there (add it, its number follows a manual entry).
3. **iOS** (simulator "iPhone 17e"): prebuild, build, install; health sync from board 14 still writes rows; the widget still shows the day's number.
4. **Two fixes of package f58 were never tapped; tap them on iOS**: (a) in a build that behaves as a release (`HARNESS.md`, "To see what a release build shows": `RCT_enableDev`), opening `dilimai://email` and `dilimai://email-code` ends on the welcome screen and shows no e-mail field; delete the key afterwards; (b) in the development build, "Çıkış yap" from the profile signs out and lands on the welcome screen with Google not signed in (the Google call must not block it), and deleting a throwaway account ends on the welcome screen too.
5. A defect you find: failing test first where TypeScript can test it, the smallest fix, and say so. A defect in native behaviour you cannot fix simply: report it with the evidence, do not work around it.

### Machine
- The local Supabase stack is up and shared with builder f56: never `supabase stop`, `db reset` or `functions serve`; do not use the app's AI features (photo, chat, menu, review). Test users by the fixture (STATE.md, "Test users"), an address of your own such as `f61@example.com`.
- You are the only one on the devices now. Start Metro yourself on port 8081 (never `CI=1`), stop it by PID at the end. Never touch the owner's demo: folder `~/apps/dilim-ai-demo`, port 8082, simulators "Dilim AI demo" and "iPhone 17".
- `mobile/ios` and `mobile/android` are ignored by git; keep `mobile/android/app/debug.keystore` (Google's Android client is tied to its SHA-1): do not prebuild Android with `--clean` unless you save and restore that file.

### Files you own
The three conflicted files, anything in `mobile/` a proven defect needs (reported), your notes, screenshots in `build-state/f61-shots/`.

### Checks
`bash scripts/check.sh` without `--db` ends with "all checks passed".

### Report
What you resolved and how, each check of steps 2 to 4 with what you saw (screenshot paths, database rows), defects and fixes, the gate's summary lines, and a plain list of what was not verified.
