# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 17 December 2026, story 2 finished (stories 1 and 2 are the first release candidate of the plan).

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

## In progress

Story 3 (the dietitian). Its server side is committed (see the table above). Two screen
packages are still open; each builder keeps its notes in the file named here, and their files
are uncommitted (on `wip/snapshot`).

| Package | Tasks | Notes file | Files | State |
|---|---|---|---|---|
| Reminders and the questions asked later | T066, T067, T068, native module for notifications | `build-state/s3-reminders.md` | `mobile/src/lib/notifications.ts`, `reminderPlan.ts`, `mobile/app/profile/reminders.tsx`, `mobile/app/setup/**`, `mobile/app/_layout.tsx`, `mobile/app.config.ts`, `mobile/package.json`, `mobile/src/i18n/*/{reminders,setup}.json` | Running. The app was rebuilt once with `expo-notifications` and reinstalled on both simulators (no signing team). Still to come: its report, the architect's look at boards 11, 13, 15, 58, 73, 77 |
| Chat and notes screens | T074, T076 | `build-state/s3-chat-screens.md` | `mobile/app/(tabs)/dietitian.tsx`, `mobile/app/dietitian-notes.tsx`, `mobile/src/lib/chat.ts`, `chatStream.ts`, `mobile/src/i18n/*/dietitian.json`, `mobile/src/lib/api.ts` | Built and walked against the stub; the architect compared boards 25 and 26: match. Three follow-ups in progress: a pattern's action note is deleted with it (D44), the profile's time zone follows the phone (D45), the screen imports `paceForDeficit` |

Then: `scripts/check.sh --db`, commit the two packages, tick T066 to T068, T074, T076, T079.
Not started: T078 (evaluation sets for advice, safety and chat).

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
