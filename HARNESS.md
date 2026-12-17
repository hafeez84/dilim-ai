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

## Saving progress and stopping

Work must be resumable at any moment, also after an abrupt stop:

- `build-state/STATE.md` is the live board: what is committed, which packages are in progress
  with their files and what is left, what is running on the machine, and how to take the build
  up in a new session. The architect updates it at every hand-back and before stopping.
- Each running builder keeps `build-state/<package>.md` current after every step (its standing
  brief says how). When a package is committed, its notes are folded into `STATE.md` and the
  file is removed.
- `scripts/snapshot.sh` pushes the whole working tree, committed or not, to the branch
  `wip/snapshot` without touching `main`. It runs every ten minutes while builders work, and
  once more before stopping.

The owner's limit (17 December 2026): the build runs until the account's **weekly usage reaches
50%**, then stops. Stopping means: no new package is started; running builders finish the step
they are in and update their notes; the snapshot is pushed; `STATE.md` is brought up to date;
the architect reports. The figure comes from `build-state/usage.json`, written by the status line script
`scripts/usage-statusline.py`; `build-state/STATE.md` says how it is read and whether it is switched on.

## Starting or resuming

Read `CLAUDE.md`, then this file, then `build-state/STATE.md` and `decisions.md`. Take up the
packages `STATE.md` lists as in progress, then continue at the first unticked task in `tasks.md`. In Claude Code: "continue the build with the harness".

```sh
supabase start            # the checks need the local stack: some server tests use real rows
scripts/check.sh          # design, rules, food list, type check, lint, unit tests
scripts/check.sh --db     # also resets the local database and runs the database tests
```
