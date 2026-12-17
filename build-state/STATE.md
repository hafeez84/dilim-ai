# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 17 December 2026, during story 2.

## Done and committed (main)

| What | Tasks | Verified how |
|---|---|---|
| Setup and foundation: rules module, core tables, server helpers, app shell, shared components | T001 to T022 | `scripts/check.sh --db`; components compared with boards on the simulator |
| Story 1: sign-up from the first question to a saved plan, sign-in | T023 to T037 | all tests; every screen compared with its board; sign-up, relaunch, sign-out, sign-in walked on the simulator |
| Story 2, database: meal tables, food seed, story day fixture | T040, T041, half of T038 | 74 isolation steps; seed and fixture tests |
| Story 2, server: `meal-advice` with free first advice, questions, photo cache, stub | T038, T039, T042 to T047, T049, server part of T048 | 18 test steps; three runs over HTTP with the stub |
| Evaluation runner and plate set format | T060 | 9 tests; dry run; never run against a real model |
| Boards 116 and 117 (edit and delete a logged meal) | design | rendered; not reviewed by the owner |

## In progress (files uncommitted, in the working tree and on `wip/snapshot`)

| Package | Tasks | Files | State | What is left |
|---|---|---|---|---|
| Today, add sheet, meal detail | T050, T051, T052, T058 | `mobile/app/(tabs)/**`, `mobile/app/add.tsx`, `mobile/app/meal/**`, `mobile/src/lib/day.ts`, `meals.ts`, `mobile/src/i18n/*/{today,add,meal}.json`, icon `flame` in `Icon.tsx` | **Finished and reviewed**: the builder walked edit, delete, favourite and the stored copy; the architect compared boards 21, 27, 44, 116 and 117: match. Notes in `build-state/today.md` | Nothing to build. It is committed together with the camera flow, because `meal/[id].tsx` imports from the camera flow's `scan.ts` and its routes are registered in the camera flow's `_layout.tsx`. Then tick T050, T051, T052, T058 |
| Camera flow | T053 to T057, T059, screen of T048 | `mobile/app/scan/**`, `mobile/app/_layout.tsx`, `mobile/src/lib/api.ts`, `scan.ts`, `scanFlow.ts`, `offlineQueue.ts`, `mobile/src/components/{OfflineScreen,RoundButton,Notice}.tsx`, `mobile/assets/dev/**`, `mobile/src/i18n/*/{scan,offline}.json` | **Built and walked end to end with the stub** (as advised: 1.865 eaten, 185 left; ate all: over-target, adjustment written; dark photo; question; correction with own food; same photo twice; offline). The architect compared boards 22, 23, 24, 41, 42, 43, 75, 83, 90, 100: match. Notes in `build-state/camera-flow.md` | The builder is making two fixes: the line "185 kcal kalır" on the advice screen moves into the pinned footer (it was cut by the buttons), and the daily cap on board 90 comes from the server's `daily_limit` error (`limit`) instead of a copied constant. Then: architect looks at the new `cmp-24.png`, runs `scripts/check.sh --db`, updates `contracts/api.md` for `limit`, commits both packages, ticks T048, T050 to T059 and T061 |

## After story 2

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
