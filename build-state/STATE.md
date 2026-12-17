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

| Package | Tasks | Notes file | Files | State |
|---|---|---|---|---|
| Evaluation sets for advice, safety and chat | T078 | `build-state/s3-evals.md` | `evals/**` only | Running since 17 December 2026, 23:40. No real model call; a dry run with canned replies must pass. Then: architect runs `scripts/check.sh`, reads the safety cases, commits, ticks T078 |
| Stories 4 and 5, database | T082, T093, fixture options for a menu and a weekly review | `build-state/s45-database.md` | `supabase/migrations/0004_menu.sql`, `0005_progress.sql`, `supabase/tests/rls.test.ts`, fixtures | Started 18 December 2026, 00:10. The only builder that may reset the database in this wave |
| Menu on the server | T080, T081, T083 to T086, menu stub (D48), `get_menu` and the morning greeting's breakfast | `build-state/s4-menu-server.md` | `supabase/functions/menu/**`, `_shared/menuCheck.ts`, `prompts/menu.ts`, `stub.ts`, `chatTools.ts`, `templates.ts` | Started 18 December 2026, 00:10 |
| Weigh-in and weekly review on the server | T092, T094, T095 | `build-state/s5-weighin-server.md` | `supabase/functions/weigh-in/**`, `review/**`, `_shared/reviewNotes.ts` | Started 18 December 2026, 00:10 |
| Menu screens | T087, T088, T089 | `build-state/s4-menu-screens.md` | `mobile/app/(tabs)/menu.tsx`, `mobile/app/menu/**`, `mobile/app/setup/exclusions.tsx`, `mobile/src/lib/menu.ts` | Started 18 December 2026, 00:10; simulator "iPhone 17e", user deniz-a |
| Weigh-in, review and progress screens | T096 to T101, native module for the rating request | `build-state/s5-progress-screens.md` | `mobile/app/weigh-in.tsx`, `weekly-review.tsx`, `(tabs)/progress.tsx`, `badges.tsx`, `weight-history.tsx`, `target-reached.tsx`, `mobile/app/_layout.tsx`, `mobile/package.json`, `mobile/app.config.ts` | Started 18 December 2026, 00:10; simulator "iPhone 17e B", user deniz-b; rebuilds the app once at the start |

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
| App | simulator "Dilim AI demo" (Turkish), a debug build whose Metro runs on port 8082 (`RCT_METRO_PORT=8082 npx expo run:ios --device "Dilim AI demo" --port 8082` in `~/apps/dilim-ai-demo/mobile`) |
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

## Paused: session limit reached (18 December 2026, about 00:50)

The five-hour session limit was reached while six builders were running (evaluation sets, stories
4 and 5 database, menu server, weigh-in server, menu screens, progress screens). Nothing of this
wave is committed to `main` yet; the unfinished work is on branch `wip/snapshot` and each
builder's notes are in `build-state/<package>.md`. State when paused:

- Migrations `0004_menu.sql` and `0005_progress.sql` are final and applied (the database builder
  reported 134 RLS steps passing); the fixture options `menu` and `review` were still being written.
- The table shapes were sent to the two server builders and the two screen builders.
- The `menu` and `weigh-in` functions were not yet reported ready; the screen builders had not
  walked their flows against them.
- Open for the owner: the demo simulator "Dilim AI demo" runs the app, but the owner did not see
  it in DeviceHub yet; which simulator DeviceHub's window shows was not confirmed.

To continue after the reset (03:30): resume each builder with SendMessage (or start a new one
from its notes file), then review, run `bash scripts/check.sh --db` when no builder uses the
database, compare screens with boards, commit and push.
