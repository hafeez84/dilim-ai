# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 18 December 2026, stories 4 and 5 finished and committed; next is the menus evaluation set (T090) and story 6.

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
| Evaluation sets for advice, safety and chat, and the rule corrections they led to (D53, D54) | T078 | `scripts/check.sh` passes (28 tests in `evals/`); dry runs of all sets; never run against a real model |
| Stories 4 and 5, database: `weekly_menus`, `menu_meals`, `weekly_reviews`, `weigh_in`, `streak`, `badges`, the cron jobs `menus` and `reviews`, the delete rule for weigh-ins, fixture options `menu` and `review` | T082, T093 | 136 isolation steps after a clean reset; fixture tests |
| Story 4, server: `menu` (generate, change, rebuild, dislike), `menuCheck`, the menu prompt and stub, `get_menu`, the greeting's breakfast | T080, T081, T083 to T086 | 22 unit tests, 11 function steps; HTTP runs with the stub; architect's own end-to-end run (generate, then a weigh-in "faster": the menu was rebuilt at 1,850 kcal without counting a change) |
| Story 5, server: `weigh-in`, the weekly review written to `weekly_reviews`, the context counting from the first plan (D51) | T092, T094, T095 | function tests; reference weigh-in over HTTP gives the three options of the rules contract |
| Story 4, app: the exclusions question, the menu tab with change sheet, preparing and no-changes-left states, the menu meal with "Menüdeki gibi yedim", the photo of a menu meal, dislike | T087 to T089, T091 | boards 12, 32, 33, 78, 91, 92 compared with the app by the architect; walked with real taps against the stub |
| Story 5, app: weigh-in with the 5 kg confirmation, target reached, weekly review with the rating request on leaving it, progress chart, badges, weight history with delete (board 118) | T096 to T102 | boards 34 to 38, 93, 94, 118 compared with the app by the architect; walked with real taps; the rating request seen as the system's development stand-in |

## In progress

Story 6 (decision D57), started 18 December 2026 at about 04:15. State at 04:52, with the
five-hour session limit at 84% (it resets at 08:30): **if the builders were cut off, resume each
with SendMessage, or start a new one from its notes file.** Uncommitted work is on `wip/snapshot`.

| Package | Tasks | Notes file | State |
|---|---|---|---|
| Story 6, database and server | T103 to T107, `waterGoal`, `healthChecks`, slot rules moved to `rules.ts` | `build-state/s6-server.md` | Running. Migration `0006_logging.sql` final and applied (shapes in `build-state/s6-shapes.md`); the rule functions are in; `barcode` is served. Still owed to the architect: the exact responses of `barcode`, `label` and `text` with the stub's cases, and its final report. Must remove the re-export left in `context.ts`. The gate stops at its `foods.test.ts` (test written first) until it is done |
| Story 6, food screens | T108, T109, T110 | `build-state/s6-food-screens.md` | Running; simulator "iPhone 17e", user deniz-a. Has the table shapes; added the `text` and `label` request types and `mealRecord`'s source to `scan.ts`. Waits for the function responses and sample barcodes |
| Story 6, manual, voice, exercise, water, day detail | T111, T112, T113 | `build-state/s6-log-screens.md` | Running; simulator "iPhone 17e B", user deniz-b. Rebuilt the app once with `expo-speech-recognition` (unsigned, installed on both simulators). Has the table shapes and the rule functions; knows D60 (voice logs at once) and D61 (templated tip; no score on a day without meals). Waits for the exact `text` response |
| Menu protein limit for `heart_kidney` (D62) and exports | follow-up | `build-state/s4-menu-server.md` | Reported done; uncommitted until the gate is green |
| Menus evaluation set on the server's own code | follow-up of T090 | `build-state/s3-evals.md` | Reported done (34 tests in `evals/`); uncommitted until the gate is green |

When story 6's builders report: forward the responses to the screen builders, review, read the
pictures (boards 45 to 54 and 101), run `bash scripts/check.sh --db`, update `contracts/api.md`,
`contracts/agent.md` and `contracts/rules.md` (`healthChecks`, `waterGoal`, `chooseSlot`), tick
T103 to T114, commit, push, and bring the owner's demo copy up to date (it needs a rebuild: a
native module was added).

## Next

T090 (the evaluation set `evals/menus/`, 30 profiles covering every exclusion and Ramadan mode), then story 6 (other logging), 7 (subscription and the
guarantee), 8 (profile and privacy), then 9 to 13. Open points for later packages are listed at
the end of `decisions.md`.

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
| State | brought up to commit `63ed95e` (stories 1 to 5) on 18 December 2026: migrations applied with `supabase migration up` (keeps the owner's test account), app rebuilt with the rating module and installed on both demo simulators |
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
