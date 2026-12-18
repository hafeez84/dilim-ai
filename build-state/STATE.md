# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 17 December 2026, story 3 finished except its evaluation sets (T078).

## Done and committed (main)

| What | Tasks | Verified how |
|---|---|---|
| Setup and foundation: rules module, core tables, server helpers, app shell, shared components | T001 to T022 | `scripts/check.sh --db`; components compared with boards on the simulator |
| Story 1: sign-up from the first question to a saved plan, sign-in | T023 to T037 | all tests; every screen compared with its board; sign-up, relaunch, sign-out, sign-in walked on the simulator |
| Story 2, database: meal tables, food seed, story day fixture | T040, T041, half of T038 | 74 isolation steps; seed and fixture tests |
| Story 2, server: `meal-advice` with free first advice, questions, photo cache, stub | T038, T039, T042 to T047, T049, server part of T048 | 18 test steps; three runs over HTTP with the stub |
| Evaluation runner and plate set format | T060 | 9 tests; dry run; never run against a real model |
| Boards 116 and 117 (edit and delete a logged meal) | design | rendered; not reviewed by the owner |
| Story 2, app: Today, tab bar, add sheet, meal detail with edit and delete; camera, analysing, question, advice, correction, over-target, daily limit, offline | T048, T050 to T059, T061 | `scripts/check.sh --db` passes; every board of the story compared side by side (21 to 24, 27, 39 to 44, 75, 83, 90, 100, 116, 117); the whole flow walked on the simulator against the stub |
| Story 3, server: `dietitian_notes` and `chat_messages`, the statistics sheet, the chat with seven tools and the dietitian's own messages, the weekly notes checked against the statistics, the nudge, the cron job | T062 to T065, T069 to T073, T075, T077 | 89 shared tests, 14 database and function tests (163 steps), 9 evaluation-runner tests; chat, review and push-jobs called over HTTP through the edge runtime with the stub. No real model call and no real push |
| Story 3, app: local reminders (five kinds, cancelled when a meal is logged), the reminders screen, the questions asked later (reminders with the system permission, meal times, obstacles), the chat with streaming answers and action buttons, the notes screen with delete | T066 to T068, T074, T076, T079 | `scripts/check.sh --db` passes; boards 11, 13, 15, 25, 26, 58, 73, 77 compared side by side; reminders seen arriving on the simulator; chat and notes walked against the stub |

## In progress

State on 18 December 2026, 04:20. Nothing of this wave is on `main` yet; it is committed after
`bash scripts/check.sh --db` passes with no builder using the database.

| Package | Tasks | Notes file | State |
|---|---|---|---|
| Evaluation sets | T078 | `build-state/s3-evals.md` | Reported done (400 advice cases, 44 safety, 30 chat; dry runs pass). Follow-up running: the rule corrections from its findings, part A (D53 advice never below `fitPlate`, D54 protein with `heart_kidney`, rounded upper limit of `mealBudget`, exports that remove its copies) and part B (`get_summary` must not count today's open meals, `search_foods` orders before it limits, the weigh-in's rebuild call treats 400 as nothing to rebuild) |
| Stories 4 and 5, database | T082, T093, fixture options `menu` and `review` | `build-state/s45-database.md` | Reported done; architect ran `rls.test.ts` and `fixtures.test.ts`: 135 steps pass. `avg_kcal` nullable (D50) |
| Menu on the server | T080, T081, T083 to T086 | `build-state/s4-menu-server.md` | Reported done; `menu` served with the stub; its tests (10 steps) and `menuCheck` (22 tests) pass by its report; architect's own run still to do |
| Weigh-in and weekly review on the server | T092, T094, T095 | `build-state/s5-weighin-server.md` | Reported done with its follow-up (D50, D51, `mondayOf` in `rules.ts`); architect's own run still to do |
| Menu screens | T087, T088, T089 | `build-state/s4-menu-screens.md` | Running; simulator "iPhone 17e", user deniz-a; has the function's contract and the fixture's menu; must switch `menuWeek.ts` to `mondayOf` and apply the 10-minute rule while polling |
| Weigh-in, review and progress screens | T096 to T101 | `build-state/s5-progress-screens.md` | Reported done; architect compared boards 34, 35, 36, 37, 38 with the app (match). Follow-up running: rating request on leaving the review (D56), deleting a weigh-in with new board 118 and a delete policy (D55) |

Still to do by the architect for this wave: read the menu screens' pictures, the pictures of
boards 93, 94 and 118, run the gate with a reset, tick T078 and T080 to T102, commit, push, and
bring the owner's demo copy up to date.

## Next

Story 3 (the dietitian: reminders, chat, notes; tasks from T062), then 4 (weekly menu), 5
(weigh-in and review), 6 (other logging), 7 (subscription and the guarantee), 8 (profile and
privacy), then 9 to 13. Open points for later packages are listed at the end of `decisions.md`.

## What is running on this machine

| Service | How it was started | Needed for |
|---|---|---|
| Local Supabase (Docker) | `supabase start`; `supabase db reset` loads the migrations and the 305 foods | everything on the server |
| Metro | `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start --port 8081` (never with `CI=1`) | the app on the simulators |
| Functions with the model stub | `printf 'AI_STUB=1\n' > /tmp/dilim-stub.env && supabase functions serve --env-file /tmp/dilim-stub.env` | walking the plate flow without a key |
| Simulator "iPhone 17e" | app installed by `cd mobile && npx expo run:ios --device "iPhone 17e" --no-bundler` | first screen builder; test user `deniz-a@example.com` |
| Simulator "iPhone 17e B" | created and installed as `HARNESS.md` describes | second screen builder; test user `deniz-b@example.com` |

### The owner's own copy to try the app

So that the owner can use the app while builders work, a separate copy of what is committed runs
beside the build (set up 18 December 2026 at the owner's request). Nothing in it is shared with
the builders: not the files, not the database, not the simulator.

| Part | Where |
|---|---|
| Files | `~/apps/dilim-ai-demo`, a git worktree at a commit of `main` (`git -C ~/apps/dilim-ai-demo log -1`); its `supabase/config.toml` has project id `dilim-ai-demo` and ports 5532x (not committed) |
| Backend | its own local Supabase stack: API `http://127.0.0.1:55321`, sign-in mail at `http://127.0.0.1:55324`; functions served with the model stub (`supabase functions serve --env-file /tmp/dilim-demo.env` from that folder) |
| App | simulators "Dilim AI demo" and "iPhone 17" (the one DeviceHub booted; the app's own language set to Turkish there), a debug build whose Metro runs on port 8082 (`RCT_METRO_PORT=8082 npx expo run:ios --device "Dilim AI demo" --port 8082` in `~/apps/dilim-ai-demo/mobile`) |
| To see it | Xcode's DeviceHub (`open -a /Applications/Xcode.app/Contents/Applications/DeviceHub.app`); this Xcode has no separate Simulator app |
| To bring it up to date | `git -C ~/apps/dilim-ai-demo checkout --detach main`, `supabase db reset` in that folder, `npm ci` in `mobile/` if packages changed, and a rebuild if a native module was added |
| To remove it | stop Metro on 8082 and the serve process, `supabase stop` in that folder, `git worktree remove ~/apps/dilim-ai-demo`, `xcrun simctl delete "Dilim AI demo"` |

Test users are made with the fixture, for example:
`deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com'); console.log(await signInCode('deniz-a@example.com'));"`
then `python3 scripts/shot.py --signin deniz-a@example.com <code>`.

## The usage limit

The owner's rule has three bands (see `HARNESS.md`): under 50% of the weekly limit Opus builders
write the code; from 50% to 70% opencode's free models write it and Claude only reviews and
verifies; over 70% the build stops. `python3 scripts/usage.py` prints the band and the figures.

The figure comes from the Claude Code status line: `scripts/usage-statusline.py` writes
`build-state/usage.json` (not committed) every 30 seconds. It was switched on in the owner's
account settings (`~/.claude-work/settings.json`, key `statusLine`) on 17 December 2026 at the
owner's word. A new account or machine needs the same entry (the script's header shows it).

First readings, 17 December 2026, late evening: the status line reports two different figures
for the same windows within seconds (week 4% and 2%, five-hour session 26% and 10%; both
windows reset at the same times: the week on Thursday 24 December at 21:00). Which one the
owner's `/usage` screen shows is not known, so the script keeps the highest figure of the
running window and the rule is applied to that. opencode 2.5.1 is installed; a free model
(`opencode/big-pickle`) fixed a test bug in a scratch folder in 15 seconds, so the path works;
no project package has run on it yet.

## Taking the build up in a new session

1. `git pull` on `main`; if `wip/snapshot` is ahead of it, `git restore --source origin/wip/snapshot --worktree -- .` brings the unfinished files back.
2. Read `CLAUDE.md`, `HARNESS.md`, this file, then the notes of each package in `build-state/`.
3. Start the services of the table above that the next package needs.
4. For each package "in progress": give a builder its tasks, its files, the column "What is left" and its notes file, and say that the files already exist.
5. Otherwise continue at the first unticked task of `tasks.md`.

## Resumed after the session limit (18 December 2026, 03:31)

All six builders of this wave were cut off by the five-hour session limit at about 00:50 and
resumed at 03:31 from their notes. What the database gives the other packages is written down in
`build-state/s45-shapes.md`. Since then: the app was rebuilt with `expo-store-review` and
installed on both build simulators; `weigh-in` answers on the shared serve process.

