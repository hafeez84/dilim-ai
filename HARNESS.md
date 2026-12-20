# How Dilim AI is built

The app is built by a small harness of agents, one phase of
`specs/001-ai-dietitian-app/tasks.md` at a time.

| Role | Model | Does |
|---|---|---|
| Architect | Fable | Takes every decision, cuts a phase into work packages, briefs the builders, reviews what comes back, verifies, records, commits and pushes. This is the main session; in a session that runs on another model, use the `architect` agent |
| Builder | Opus | Writes the code and tests of one work package. Agent `builder` (`.claude/agents/builder.md`) |
| Checks | none | `scripts/check.sh`: the same gate for everyone |

## The loop, per phase

1. **Decide.** The architect reads the phase's tasks and settles what the documents leave open.
   Each decision goes into `specs/001-ai-dietitian-app/decisions.md` before any code depends on it.
2. **Cut.** The phase becomes work packages. A package owns its files; no two packages that run
   at the same time share a file. Only one package at a time uses the local database, and only
   one uses the simulator.
3. **Build.** One builder per package, in parallel where the files allow. A builder never
   commits and never edits `specs/`, `design/` or `data/`.
4. **Verify.** The architect runs `scripts/check.sh` (with `--db` when the database changed),
   reads the diff, and for screens compares the running app with the boards' pictures.
5. **Fix.** Defects go back to a builder with the evidence. Nothing is waved through.
6. **Record.** Tick the tasks in `tasks.md`, update the state in `CLAUDE.md`, commit, push.

## Rules of the harness

- **No paid model call** (any id not ending in `:free`) until the owner says so, or in production (D123). Briefs that may call a model say "free models only".

- The owner asked for decisions to be taken, not asked back. A decision that is the owner's by
  the constitution (legal texts, the dietitian's sign-off) or that spends money is taken
  provisionally, marked as such in `decisions.md`, and reported.
- No test and no build step calls a paid service. Model calls are stubbed until the owner
  provides an Anthropic key and approves the cost of an evaluation run.
- Development runs against the local Supabase stack (`supabase start`, Docker). Nothing is
  deployed anywhere.

## Looking at the app

Screens are checked on the "iPhone 17e" simulator, whose screen is the size of the boards.

```sh
cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start      # Metro; leave it running
xcrun simctl launch "iPhone 17e" com.dilimai.app                     # after `npm run ios` has installed the app once
python3 scripts/shot.py "/dev/components?show=base" /tmp/base.png   # open a route, save a screenshot
python3 scripts/shot.py --signin EMAIL CODE                         # sign the app in (also --signout, --session)
python3 scripts/compare.py /tmp/side.png Cinsiyet=/tmp/sex.png      # board and screenshot side by side
```

Two builders of screens each get their own simulator, so that one's sign-in and data do not
disturb the other's: the second is "iPhone 17e B" (`xcrun simctl create "iPhone 17e B"
com.apple.CoreSimulator.SimDeviceType.iPhone-17e <runtime>`, then `xcrun simctl install` the built
`DilimAI.app` and launch it). The tools address it through `DILIM_SIM="iPhone 17e B"`.

Start Metro without `CI=1`: in CI mode it does not watch files, so edits and new routes never
reach the app. One Metro serves everyone; only the architect starts or stops it.

`scripts/shot.py` takes a lock, so several builders can share the one simulator. A builder of
screens compares every screen with its board this way before reporting; the architect looks at
the same side-by-side pictures before anything is committed.

To see what a release build shows (code behind `__DEV__`, such as the e-mail sign-in, D115), the
debug app must ask Metro for release JavaScript: `xcrun simctl spawn "iPhone 17e" defaults write
com.dilimai.app RCT_enableDev -bool NO`, relaunch the app, and `defaults delete` the key afterwards
(`npx expo start --no-dev` alone changes nothing). Linking the folder to a hosted project writes
that project's PostgREST version to `supabase/.temp/rest-version`; if `supabase start` then asks
for an image that does not exist, put a version the local cache has there (f50 used `v16.5`).

## Saving progress and stopping

Work must be resumable at any moment, also after an abrupt stop:

- `build-state/STATE.md` is the live board: what is committed, which packages are in progress
  with their files and what is left, what is running on the machine, and how to take the build
  up in a new session. The architect updates it at every hand-back and before stopping.
- Each running builder keeps `build-state/<package>.md` current after every step (its standing
  brief says how). When a package is committed, its notes are folded into `STATE.md` and the
  file is removed.
- `scripts/snapshot.sh` pushes the whole working tree, committed or not, to the branch
  `wip/snapshot` without touching `main`, each snapshot on top of the last, so none is
  overwritten. It runs every ten minutes while builders work, and once more before stopping.

The owner's usage rule (18 December 2026; it replaces the 50% and 70% bands of the day before),
read with `python3 scripts/usage.py`:

| Reading | Band | What it means |
|---|---|---|
| week under 65%, session under 80% | `work` | The architect (Fable) is the harness master: it decides, writes the briefs, reviews every changed line, runs the checks, looks at the screens and commits. **Code is written by Claude Code builders**: the `builder` agent run with the Sonnet model, or Haiku for small mechanical packages; the architect orchestrates on Opus; opencode is not used (the owner's word of 19 December 2026, 17:30, D99, replacing the free-model rule of 18 December evening, until the session's pause line is reached) |
| the five-hour session at 80% or more | `pause` | Nothing new is started; running work finishes its step; state is saved and reported. Work continues in the next session |
| the week at 65% or more (the owner's line of 19 December 2026, afternoon; it is set anew each time) | `stop` | Full stop; then the demo app is opened for the owner (the owner's word of 19 December 2026). If opencode's free models are all out of quota, `freebuff` (an npm command-line agent with a free tier) may be tried as the builder |

The figure comes from `build-state/usage-<account>.json` (the account is the name of
`CLAUDE_CONFIG_DIR`, D90), written every 30 seconds by the status line script
`scripts/usage-statusline.py`. The architect reads it before starting a package and at
every hand-back. `unknown` (no fresh figure) is treated as a reason to ask the owner, not as
permission to carry on with large packages.

A package given to a free builder runs like this: the architect writes the brief to
`build-state/<package>.brief.md` (tasks, files owned, checks, what is left); the free builder
works from it and keeps `build-state/<package>.md` like any builder; when it stops, the
architect or an Opus reviewer reads the whole diff, runs `scripts/check.sh`, compares screens
with their boards, and sends defects back with `scripts/free-builder.sh <package> <model>
--continue`. Free models are weaker: review everything, trust nothing unseen. `opencode.json`
denies the free builder commits, pushes, resets, database resets and deploys; `AGENTS.md` gives
it the same standing brief as the Opus builders.
Stopping `scripts/free-builder.sh` does not stop the builder: opencode 2.x runs the session in its
background service, which keeps editing files. Stop it with `opencode session list` and
`opencode session delete <id>` (found on 19 December 2026, when a stopped f37 kept editing
`notifications.ts` beside its Claude replacement).

Crossing a line while builders run: they finish the step they are in and update their notes;
the snapshot is pushed; `STATE.md` is brought up to date; the architect reports and stops
starting work (session at 80%) or stops altogether (week at 75%).

The five-hour session limit is separate: when it runs out, every Claude agent pauses until it
resets, and nothing can drive the free builders either. Work continues from the notes.

## Starting or resuming

Read `CLAUDE.md`, then this file, then `build-state/STATE.md` and `decisions.md`. Take up the
packages `STATE.md` lists as in progress, then continue at the first unticked task in `tasks.md`. In Claude Code: "continue the build with the harness".

```sh
supabase start            # the checks need the local stack: some server tests use real rows
scripts/check.sh          # design, rules, food list, type check, lint, unit tests
scripts/check.sh --db     # also resets the local database and runs the database tests
```

## A new session

`HANDOVER.md` holds the working context of the session that ran this harness until 19 December
2026: read it after `CLAUDE.md` and `build-state/STATE.md`. `bash scripts/dev-up.sh` starts what a
build session needs on this Mac.
