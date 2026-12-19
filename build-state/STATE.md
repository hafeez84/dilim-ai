# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 19 December 2026, 01:07: the harness is stopped at 70% of the week (D83); story 12's screens are on `main`; the demo copy shows them.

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
| Story 6, server: `water_logs`, `exercise_logs`, `activity_days`, `frequent_foods`, `frequent_meals`, `food_search` with Turkish letters folded (D65), `barcode` (Open Food Facts, checked before storing), the `text` and `label` kinds of `meal-advice`, `waterGoal`, `healthChecks`, the slot rule in `rules.ts`, water in the dietitian's context | T103 to T107 | gate after a clean reset (267 database steps); HTTP runs with the stub |
| Story 6, app: barcode, product, label mode, food search, food detail, saved foods, the estimate when nothing is found, the add sheet with frequent meals; manual entry, voice (logs at once, D60; typing mode where the phone cannot recognise on the device), exercise, water, the day detail with a templated tip (D61) | T108 to T114 | boards 39, 45 to 54, 101 and 119 to 122 compared with the app by the architect; every flow walked with real taps against the stub; real speech not tried (simulator) |
| Menus evaluation set; the upper protein limit for `heart_kidney` menus (D62) | T090 | 34 tests in `evals/`; dry run of every set |
| Stories 7 and 8, server: `store-webhook` (RevenueCat events in one table), `account` (export, delete, support, guarantee claim, development purchases behind `DEV_PURCHASES`, D66), `subscription_access` as the one source of access with the 72-hour grace (D69), the guarantee's rules on the server (D70), the trial-ending reminder, `plan-update` with every limit of a hand-set plan (D68), consent checked by `weigh-in` | T115 to T117, T121 to T124, T126, T128 to T131 | gate after a clean reset (333 database steps); every action seen over HTTP |
| Story 7, app: the purchases module (RevenueCat's module, development mode without a key), paywall, why, guarantee terms, subscription with cancel and resume, the unverified-subscription sheet, Today locked and after a subscription ended (board 123), the five guarantee states | T118 to T121, T125 | boards 20, 62, 81, 102 to 106, 109 to 115 and 123 compared with the app by the architect; a new user walked from sign-up through trial, cancel, expiry and purchase with real taps; **the real store path has never run** |
| Story 8, app: profile, personal details and nutrition goals through `plan-update`, preferences, language (the profile's language wins at start), privacy with export, consent withdrawal and account deletion, support; units (lb, ft) on every screen of the app | T132 to T137 | boards 55 to 57, 59, 60, 64, 65, 79, 80, 99 and 107 compared with the app by the architect; every flow walked with real taps |
| Story 9: `weather_cache`, `ramadan_times` (empty), the 81 provinces, `weather-refresh` behind a provider interface with a stub (D72), the weather in the dietitian's context with a six-hour age limit (D74); the four season layers, Today's theme, weather line and first sentence, the theme screen with a one-time location reading | T138 to T143 | gate after a clean reset (339 database steps); boards 21, 28 to 31, 76 and 123 compared with the app by the architect; the walk with real taps; 50 of the 81 coordinates cross-checked by the architect, none against an official source |
| Story 10, Ramadan mode: the fasting day in `rules.ts` (D78, D79), `meal-advice`, the menu with a Ramadan week, the dietitian's messages, logged days and weekly statistics on fasting days (D80), dates at iftar; the app's screen 61 with the doctor-first popup (board 124), Today, the menu tab, every way to log, and reminders moved to sahur and iftar. Also a fix for a first menu asked for in the afternoon (a story 4 defect). Three small parts were written by a free model (opencode) from exact briefs and reviewed line by line | T145 to T147 (T144 open) | gate after a clean reset; boards 61 and 124 compared with the app by the architect; the walk with real taps on a test week; **the official times are not loaded**: Diyanet's site refused automated reading |
| Launch gates written; access-rule coverage and secrets checked; the sample menu's evening snack (D75) | T162, T167 | by the architect (documents and checks); the fixture change by a free model, reviewed and tested |
| Story 12, database: groups, members, posts, comments, likes, reports, blocks with their access rules, the views the screens read, `join_group`, the export extended, a fixture option `groups` (D81) | T151 | gate after a clean reset (375 database steps); the migration read line by line by the architect; every rule's test seen failing when the rule is weakened (builder) |

## In progress

**The harness is stopped: the week's usage reached the owner's stop line of 70% (D83, 19 December
2026, 01:07).** No builder is running. When work resumes the rule is D82 and D83: Fable
orchestrates and decides and writes no code; all code goes through opencode's free models
(`scripts/free-builder.sh <package> [model]`), `freebuff` if those run out (not installed; it is
in the npm registry); pause at 80% of the five-hour session; the owner sets the week's stop line.

**Done on 19 December 2026 (story 12's screens, T152 to T155), all written by the free model
`subq-savant-1.4-free` from briefs `build-state/f6*` to `f11*`:** the groups list (board 67), the
blocked list (98), creating a private group (69) with the invite link, joining by a link, the
feed (68) with the composer, likes, the options sheet (95) and the block popup (97), the comments
sheet (82), the report screen (96). Evidence:
- `bash scripts/check.sh --db` passed (46 database tests, 378 steps; 126 app tests) before the
  last small fix (the "Katıl" label); the type check, lint and the app tests were run again after it.
- Every one of the eight boards was compared with the app on the simulator by the architect.
- Tapped through with Maestro and checked in the database: join a public group, write a post,
  like, the menu of one's own post, the menu of another's post, report a post (the report row
  holds the kind, the author and the text), write a comment, block a member (the member's post
  disappears), create a private group (the real link is shown), and a second account joining that
  kind of group by opening its link (two members afterwards).
- Four defects were found by looking and sent back: the composer touching the bottom edge, a gap
  on the report screen, no confirmation after a report from the feed, the join button reading
  "join" (D85).

**Not done, and to do first when work resumes:**
- The architect has not read the code of these screens line by line (D84).
- Not tapped: "Gruba git" after creating a group, the system share sheet of the invite link,
  "Engeli kaldır" on the blocked list, deleting one's own post or comment, reporting a comment,
  taking a like back. The screen for a wrong link was drawn correctly before the key rename of
  D85 and not looked at again after it.
- The name field of board 69 shows the keyboard's spelling underline under a group's name: switch
  spelling help off for that field.
- A test user switched by `scripts/shot.py --signout` and `--signin` without restarting the app
  leaves screens that wait for the session's user empty (seen on `/groups/new`); after a restart
  they draw. Restart the app after switching (`xcrun simctl terminate` and `launch`). Whether a
  real sign-out and sign-in in the app shows the same was not checked.
- What no board draws yet and a member needs: sharing a private group's link again later, leaving
  a group, the owner deleting it. `blocked_between` still reveals a block (D81).

**What was learned about opencode's free models**: they have their own quota. On 18 and 19
December `deepseek-v4.1-flash-free` and `big-pickle` answered "Free usage limit reached";
`subq-savant-1.4-free` did seven packages in a row without a limit and worked well from boards and
pattern files; `flint-v1.1-free`, `iceman-free` and `nemotron-3.5-lightning-free` answered a probe
and were not used. Probe before a package: `opencode run -m opencode/<model> "Reply with the
single word: ok"` in an empty folder. Builders are denied `supabase db reset` (`opencode.json`):
the architect resets and runs the database tests for them. A package that is cut off is continued
by another model from its notes with a short second brief (`f6b-groups-list.brief.md`). Start a
package only with the tool's background mode, never with `&`. Free models cannot see the
simulator: every defect of 19 December was a visual one that the checks could not catch, so look
at every screen and tap through every flow (`maestro --device <udid> test flow.yaml`; a text that
has an accessibility label of its own is found by that label, not by its text).

## Next

In this order (every package through `scripts/free-builder.sh`, cut small, with the files to copy
the pattern from; the architect reads every line, runs the checks and looks at each screen):
1. Read the code of story 12's screens (D84) and tap what was not tapped (list above); fixes go
   back to a builder.
2. Story 12, what a member still needs: draw a group menu board and a delete confirmation (copy
   the markup of boards 95 and 97), then build sharing the link again, leaving, deleting.
3. The evaluation package for Ramadan (`evals/user.ts`, the four Ramadan menu profiles, the two
   safety cases in `build-state/s10-server.md`).
4. Story 13 (invite screen 63 and the invite code at sign-up; the widget's screen 66 and data; the
   native widget and the reward need the owner's developer and RevenueCat accounts: build what can
   be verified, list the rest). Story 11 (health data) the same way.
5. Polish: T159 accessibility, T160 placeholders, T164 translations (with the key test of D85),
   T165 screenshots.
Waiting for the owner: T144 (the official prayer times), T127 (the store accounts), T161 and T163
(the Anthropic key), T166 (real phones). The gates before the stores are in
`specs/001-ai-dietitian-app/checklists/launch.md`; open points are at the end of `decisions.md`.

## What is running on this machine

| Service | How it was started | Needed for |
|---|---|---|
| Local Supabase (Docker) | `supabase start`; `supabase db reset` loads the migrations and the 305 foods | everything on the server |
| Metro | `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start --port 8081` (never with `CI=1`) | the app on the simulators |
| Functions with the stubs | `/tmp/dilim-stub.env` holds `AI_STUB=1`, `CRON_SECRET=local-dev-cron-secret`, `DEV_PURCHASES=1`, `STORE_WEBHOOK_SECRET=local-dev-webhook-secret`, `WEATHER_STUB=1`; then `supabase functions serve --env-file /tmp/dilim-stub.env` from the project root. After a database reset run the weather refresh once: `curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"` | walking every flow without a key, a store or a weather service |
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
| State | at stories 1 to 10 and 12 (commit `9575fc0`, 19 December 2026; no rebuild was needed: checkout, `supabase migration up`, functions restarted, app relaunched). Its group "Haftada yarım kilo" holds sample members, two posts and comments (fixture user `ornek-uye@example.com`, made with `reference.ts --groups` run from the demo folder); the owner's own account was not touched. Its Metro still answers on 8082 although the shell that started it ended: if the app cannot connect, run `npx expo start --port 8082` in `~/apps/dilim-ai-demo/mobile`. Only the simulator "iPhone 17" is booted for it, shown by Xcode's DeviceHub. Its functions run with `AI_STUB=1`, `DEV_PURCHASES=1` and `WEATHER_STUB=1` (`/tmp/dilim-demo.env`). To update it after a commit that adds a native module, run the session's `scratchpad/demo-update.sh` (checkout, migrations, rebuild, servers, install) |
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
