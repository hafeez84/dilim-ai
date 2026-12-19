# Hand-over: the working context of the build session

Written on 19 December 2026 at the owner's request ("export everything including the context for
another session to pickup"). `CLAUDE.md` says what the project is; this file holds what the
session that built it knew and that is written nowhere else: the owner's instructions in order,
the constraints that are not in the code, how the machine is set up, how verification is really
done, and what was learned about the builders. Nothing here replaces the files it points to.

## Read in this order

1. `CLAUDE.md`: what the app is, the rules that matter most, how the owner wants work done.
2. `build-state/STATE.md`: the live board. "In progress" says what was done last and what was
   not verified; "Next" lists what waits for the owner.
3. `HARNESS.md` and `.claude/agents/builder.md`: how a package is cut, built and accepted.
4. `specs/001-ai-dietitian-app/decisions.md`: D1 to D89, each with its reason. D82 to D89 are
   from the last two days.
5. This file.

## Where everything is

| What | Where |
|---|---|
| Working copy | `~/apps/dilim-ai`, branch `main`, pushed to `git@github.com:hafeez84/dilim-ai.git` (private) |
| The owner's demo copy | git worktree `~/apps/dilim-ai-demo` (detached at the commit it shows) |
| The assistant's memory | `~/.claude-work/projects/-Users-hafizullahqasemi-apps/memory/` (`fit-ai-app.md` is this project's entry) |
| The session's full transcript | `~/.claude-work/projects/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923.jsonl` (local, not in the repository: it holds personal details) |
| Briefs and builders' notes | `build-state/<package>.brief.md` and `build-state/<package>.md`, one pair per package (f1 to f27 are the free-model packages) |
| Tap-through flows | `e2e/` with its README |

The session's scratch folder is gone with the session; the two scripts worth keeping moved into
`scripts/` (`demo-update.sh`, `dev-up.sh`).

## State in a few lines

- 153 of 167 tasks are ticked. Built: stories 1 to 10 and 12, story 13's invitation and widget
  screens, story 11 behind a development provider, the polish tasks that need no person.
- Everything runs against stand-ins: the model (`AI_STUB`), purchases (`DEV_PURCHASES`), weather
  (`WEATHER_STUB`), health data (the development provider), mail (the local mail catcher).
  **No real model call has ever been made.**
- Nothing more can be built and verified without the owner. `build-state/STATE.md`, "Next", lists
  what is needed, in the order that unblocks the most.
- The harness is stopped. Do not start it unless the owner asks. The week's usage stood at 76% when this
  file was finished, one point over the owner's last stop line (75%): the export itself cost it.

## The owner's instructions, in order (the later one wins)

| When | In the owner's words | What it means |
|---|---|---|
| 17 Dec | "build it with a harness; if anything is blocking, make the best decision possible" | Decisions are taken by the architect and recorded in `decisions.md`, not asked back |
| 17 Dec | "keep local version but always push commit to my personal github account username is hafeez84" | Commit and push every finished piece to `main` |
| 18 Dec | "as the harness manager can you make the decision for me … it should choose best" | The review of boards drawn during the build is the architect's too (D75) |
| 18 Dec | "use fable as harness master and opencode for writting the code. update pause to session limit %80" | The architect writes no code; all code through opencode's free models; pause at 80% of the five-hour session (D82) |
| 19 Dec | "stop when weekly limit is %70 … if you ran out of those as well then try using freebuff … once you stop open the app for me to see" | A stop line for the week, set anew each time (70%, then 75%); `freebuff` only when no free model has quota; after stopping, the demo is brought up to date and opened (D83, D86) |
| 19 Dec | "commit push everything at current state" / "export everything including the context" | Done: `main` is pushed, this file exists |

What "stop" has meant each time: finish or cut the running package cleanly, leave `main` passing
the gate, write `build-state/STATE.md`, stop the build's servers, database and simulators, bring
the demo copy up to date, open it on "iPhone 17" in DeviceHub, and say plainly what was not
verified. The week's and session's usage comes from `python3 scripts/usage.py` (`work`, `pause`,
`stop`); its thresholds are in that script and were last set to session 80%, week 75%. It reads a
file the status line writes (`scripts/usage-statusline.py`, configured in the owner's global
Claude Code settings), so it says `unknown` in a session that has no status line yet.

## Constraints that are not in the code

These came from the owner or from what is on this Mac. They bind every session.

- **GitHub**: only the personal account `hafeez84`. The machine's default `gh` account is the
  owner's work account and must never be used here: push over SSH; for `gh` commands prefix
  `GH_TOKEN=$(gh auth token --user hafeez84)`. Commits use the repository's own identity (a
  GitHub no-reply address); never the global one. The owner's work e-mail identifies the owner
  and is never sent to a service or written into this repository; the same holds for the personal
  address the owner signed in with in the demo copy.
- **Nothing goes to another cloud service**, with one exception the owner ordered: code is
  written through opencode's free models, whose providers then receive the code and documents
  they work on. `freebuff` would be a second such exception, allowed only as the fallback.
- **No paid call and no real model call** without the owner's key and approval (D7). No test,
  check or build step may call a paid service.
- **Supabase stays local; nothing is deployed.** `AI_STUB`, `DEV_PURCHASES` and `WEATHER_STUB`
  must never be set on a deployed project (with `DEV_PURCHASES` any signed-in user can write
  their own subscription, D66).
- **No secrets in tracked files.** The values in `/tmp/dilim-stub.env` are local stand-ins.
- **Signing**: simulator builds are unsigned or ad hoc (D28). The Mac holds a second signing
  certificate that belongs to another person: never use it, and never pick a signing certificate
  silently. The owner's own team is CN5SYSVN2F.
- **The assistant enters no passwords or two-step codes and subscribes to nothing** on the
  owner's behalf. A builder can never grant a permission or stand in for the owner's approval.
- **Diyanet**: the owner approved one polite fetch of the official prayer times; the site
  answered with its security block page. Make no further request and do not get around the
  block (D79). The owner supplies the times.
- **The owner's iPhone** can be driven with `terminal-phone` (see `CLAUDE.md`, Notes); its helper
  must be stopped after use: `pkill -f "xcodebuild test-without-building"`.
- **Opening things for the owner**: this Xcode has no Simulator app. A simulator is shown by
  Xcode's DeviceHub (`open -a /Applications/Xcode.app/Contents/Applications/DeviceHub.app`); it
  remembers its device in the defaults domain `com.apple.dt.DeviceKit`, key
  `lastSelectedDeviceIdentifier`. The assistant cannot see the owner's screen: say so instead of
  claiming the window is visible.

## Starting a build session on this Mac

Tools found on 19 December 2026: Node 24 through nvm (`mobile/.nvmrc`; the machine's default
`node` is 20, so always `source ~/.nvm/nvm.sh && nvm use` in `mobile/`), Deno 2.9.9, Supabase
CLI 3.0.0, Maestro 2.11.0, opencode 2.5.1, Xcode 27.3, Docker.

```sh
bash scripts/dev-up.sh          # stub env files, `supabase start`, boots "iPhone 17e", prints the rest
# as background tasks of the session:
supabase functions serve --env-file /tmp/dilim-stub.env
cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start --port 8081      # never with CI=1
# the gate (the second form resets the database first; then refresh the weather):
bash scripts/check.sh
bash scripts/check.sh --db && curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"
```

Simulators: "iPhone 17e" (the build's; the app is installed with
`cd mobile && npx expo run:ios --device "iPhone 17e" --no-bundler`, needed again after a new
native module: prebuild first, `CI=1 npx expo prebuild --platform ios --no-install --clean`),
"iPhone 17e B" (a second builder's), "iPhone 17" (the owner's demo), "Dilim AI demo" (only the
target the demo is built for). Stopping a session: kill Metro on 8081 and the functions,
`supabase stop`, shut the build simulators down; leave the demo running.

## How a thing is verified here

The gate proves the logic. It does not see a screen. On 18 and 19 December every defect of the
free models' work was one the gate passed: a button that read "join", a screen pushed 150 points
down, a confirmation invisible to a screen reader, an invite code erased by the next answer. So:

1. **The gate**: `bash scripts/check.sh --db` before a commit that touches the database,
   `bash scripts/check.sh` otherwise. It must end with "all checks passed". Both forms need the local
   stack and the functions running: with them stopped, six server tests fail ("136 passed, 6
   failed") for that reason alone, as happened on the commit that added this file.
2. **Every screen beside its board**:
   `python3 scripts/shot.py ROUTE OUT.png --wait 4`, then
   `python3 scripts/compare.py OUT.png <BoardFile>=<shot.png> …` puts board and app side by side;
   look at the picture. A board taller than the phone makes the app's picture look stretched in
   the comparison: that is the comparison, not the app. The story day is reached with
   `/?now=2026-12-28T19:34` (development builds only).
3. **A test user**:
   `deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --history --review --menu --groups`
   (options at the top of that file's command-line section), then
   `python3 scripts/shot.py --signout`, `--signin EMAIL CODE` (the code from `signInCode` in the
   same file), and **restart the app** (`xcrun simctl terminate` and `launch`, wait 15 seconds):
   without the restart, screens that wait for the session's user stay empty.
4. **Every flow tapped**: Maestro, `maestro --device <udid> test flow.yaml`; the flows and what
   was learned running them are in `e2e/`. `e2e/signup-invite.sh` runs a whole sign-up.
5. **The database read afterwards** with
   `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select …"`.
6. **Code inside the running app**: `node scripts/app-eval.mjs '<expression>'`, where
   `mod("src/lib/groups.ts")` gives a loaded module by the end of its path. This is how a data
   call is separated from a screen's fault.
7. **A test must be able to fail**: break the thing it guards on purpose once (a key turned into
   an object, a role removed), see the failure name the file and line, restore.

Quirks: `xcrun simctl openurl` sometimes shows the phone's "Open in Dilim AI?" dialog (tap "Open"
with Maestro); a signed-out app on the build simulator is in English; in zsh `GID` is a read-only
variable (do not use it for a group's id); `xcrun simctl io … screenshot` hangs on a simulator
that is not booted; `xcrun simctl ui "iPhone 17e" content_size extra-extra-large` and
`xcrun simctl spawn "iPhone 17e" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true`
switch the two accessibility settings (set them back: `large`, `false`).

## Builders: opencode's free models

`sh scripts/free-builder.sh <package> [model]` runs
`opencode run --auto --title <package> -m opencode/<model>` with the text of
`build-state/<package>.brief.md` and logs to `build-state/<package>.log`. `opencode.json` denies
builders git writes, `gh`, `rm -rf` and anything that resets, stops, links or deploys Supabase.
Start a builder only as a background task of the session, never with `&` inside a command (it
ran twice once).

What made briefs work (the f-series are the patterns to copy):
- One screen or one change per package; the files the builder owns, listed; "touch nothing else".
- Behaviour, texts and tests described; the code never written out. The finished files to copy
  the pattern from, named.
- The board as the source of truth, with "be exact with the board's numbers".
- "Keep notes from the first minute": a package that is cut off is continued by another model
  from the notes with a short second brief (`f6b-groups-list.brief.md`).
- A defect goes back as a new brief with the steps, what was seen, and the cause if known
  (`f15-invite-fix`, `f22-comment-report-toast`): never "it does not work".
- What the builder cannot do is said: it may not reset the database (the architect resets and
  runs the database tests), and parallel builders are told whose files are whose.
- Up to three builders ran in parallel on files that do not overlap.

The models on 19 December 2026 (quota is per model and runs out without warning, in the middle of
a package: "Free usage limit reached"; probe with
`opencode run -m opencode/<model> "Reply with the single word: ok"` in an empty folder):

| Model | What it did here |
|---|---|
| `subq-savant-1.4-free` | The best: about fifteen packages without a limit; exact with boards; **takes and reads simulator screenshots and runs Maestro by itself** when told how |
| `iceman-free` | Usable: health data, the accessibility test and fixes, the texts test; stops honestly at what is outside its files |
| `deepseek-v4.1-flash-free` | Good on libraries and tests (the groups data layer, the Ramadan evaluation package); its quota is small |
| `flint-v1.1-free` | Wrote the translation-key test well; ran out during the next package |
| `big-pickle` | Small packages only; its invitation package had a design fault found in review; runs out quickly |
| `nemotron-3.5-lightning-free` | Answers the probe; never used |
| `hy4-flash-free`, `mimo-v2.6-flash-free`, `muse-ember-1.1-free`, `nemotron-3.5-super-vl-free` | Out of quota every time they were probed |

`freebuff` (an npm command-line agent with a free tier) was never needed and is not installed.

The architect's part after a builder: read every changed line, run the checks, look at every
screen, tap the flow, read the database. On 19 December the stop line once forced a commit before
the reading was done (D84); it was caught up the same day. Do not repeat that without saying so.

## The owner's demo copy

A second copy of the app the owner can use while builders change the first: the worktree
`~/apps/dilim-ai-demo`, its own Supabase stack (project `dilim-ai-demo`, ports 5532x; the
worktree's `supabase/config.toml` is patched for that and must not be committed), its own
functions (`/tmp/dilim-demo.env`), Metro on port 8082, shown on the simulator "iPhone 17". Sign-in
mail of the demo arrives at http://127.0.0.1:55324.

- The owner's own account in it is never touched. Sample content came from the fixture run in the
  demo folder with another address (`--email=ornek-uye@example.com --groups`).
- After a commit without a native change: in the worktree `git checkout --detach main`, patch the
  config (the three substitutions at the top of `scripts/demo-update.sh`),
  `supabase migration up`, restart the demo's functions, relaunch the app on "iPhone 17".
- After a new native module: `bash scripts/demo-update.sh` as a background task (a full rebuild,
  about ten minutes; it ends as the demo's Metro and keeps running).
- If the app cannot connect: `npx expo start --port 8082` in `~/apps/dilim-ai-demo/mobile`.
- It shows the app code of commit `8b46495` (19 December 2026).

## Open, and whose it is

The full lists are in `build-state/STATE.md` ("Next", and "Not done" under "In progress") and in
`specs/001-ai-dietitian-app/checklists/launch.md`. In short:

- **The owner's**: an Anthropic key and the approval of evaluation cost; Apple and Google
  developer accounts and RevenueCat; the invite reward; three placeholder texts; the weather
  provider; the e-mail sender; the official prayer times of Ramadan 2027; a lawyer, a dietitian,
  a native German reader, a person with a screen reader; a domain with a web page for invite and
  group links (they use the app's own scheme and open nothing without the app).
- **For the owner to look at**: boards 109 to 127 (`design/review.html` shows 109 to 123; 124 to
  127 came later) and decisions D84 to D89, which are provisional except D85 and D86.
- **A builder's, when the harness runs again**: a failed load of the day shows an empty frame
  (`useToday` hides load failures); deleting one's own post asks nothing (D88);
  `blocked_between` reveals a block (D81).
- **Never verified**: anything on a real model, a real store, a real phone or Android; the
  phone's own share sheets; "Gruba git" after creating a group; deleting one's own comment.

## Reminder for the owner

A Cal AI free trial was started on the owner's Apple account on 17 December 2026 to study that
app: the annual plan, ₺999,99, **charged around 20 December 2026 unless cancelled**. Whoever
reads this before that date, or cannot tell that it was cancelled, reminds the owner.
