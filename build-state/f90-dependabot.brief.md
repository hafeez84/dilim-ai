You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f90-dependabot.md` from the first minute.

## Your work package: GitHub's 9 dependency alerts (3 high, 4 moderate, 2 low)

1. List them: `GH_TOKEN=$(gh auth token --user hafeez84) gh api repos/hafeez84/dilim-ai/dependabot/alerts --paginate -q '.[] | select(.state=="open") | [.number, .security_advisory.severity, .dependency.package.name, .dependency.manifest_path, .security_vulnerability.first_patched_version.identifier, .security_advisory.summary] | @tsv'`. Never use the machine's default gh account.
2. For each: is the package used at run time in the app or the functions, or only in development or the build? Can it be fixed with the patched version inside the current Expo SDK 58 / React Native 0.88 constraints (`npx expo install --check`), or with an npm `overrides` entry? Fix what can be fixed without moving the SDK; for what can't, write why and the risk in one line each.
3. Do not dismiss alerts on GitHub; they close by themselves when the fix is pushed.

### Files you own
`mobile/package.json`, `mobile/package-lock.json`, any other `package.json`/lockfile or `deno.json`/`deno.lock` an alert names, your notes. Another builder changes colours in `mobile/` at the same time: touch no other file.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed" (Docker is being started; wait with `docker info`; start `supabase start` yourself if the gate needs it and stop it after, unless another builder's stack is already up: then use it and do not stop it).
- `npx expo-doctor` in `mobile/` reports no new problem.
- `npm audit` before and after, in the notes.

### Report
Notes: each alert, its fix or why not, the audit before and after, the gate's summary lines. Commit ("f90:", ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git pull --rebase`, push to main over SSH; never force-push.
