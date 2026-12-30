# Dilim AI

An AI nutrition coach app for Turkey, owned by one person (the "owner" in the specs). Everything about
the project is in this folder and in its private GitHub repository: nothing depends on a
claude.ai artifact, a Claude account, a memory store or a session folder. This file is the
hand-over for any new session; `HANDOVER.md` adds the working context of the session that built
the app (the owner's instructions in order, the constraints that are not in the code, how the
machine is set up, how things are verified, what was learned about the builders).

## What it is

A Cal AI-style calorie app with an AI beslenme koçu (nutrition coach; never called a diyetisyen,
a protected title, D159): a personal plan with three paces
(fastest safe, balanced, slow), a photo of the plate before each meal answered with "eat all,
half, leave" per item, a weekly Turkish menu that can be changed three times a week, a weekly
weigh-in that adapts the plan, four season and weather themes, and one AI nutrition coach persona that
knows each user. The per-user coach is the main marketing point. "Dilim" is Turkish for a
slice, which is what the logo shows.

## State (19 December 2026, evening)

Design, specification and food list are done. **The build has started**: the owner gave the
go-ahead on 17 December 2026 ("build it with a harness; if anything is blocking, make the best
decision possible"). Read `HARNESS.md` for how the build runs and
`specs/001-ai-dietitian-app/decisions.md` for every decision taken on the way. Ticked tasks in
`specs/001-ai-dietitian-app/tasks.md` are built and verified; the first unticked task is where
the work continues. Done so far: setup, foundation, user story 1 (sign-up to a saved plan), user
story 2 (plate photo to logged meal), user story 3 (reminders, the coach's chat, notes), user
story 4 (the weekly menu), user story 5 (weigh-in, weekly review, progress), user story 6
(barcode, label, search, saved foods, manual entry, voice, water, exercise, the day detail), user
story 7 (trial, subscription and the result guarantee; purchases run in a development mode
because no store account exists yet, D66), user story 8 (profile, settings, export, account
deletion, support), user story 9 (the four season themes, the weather line, the theme screen;
since 22 December 2026 the weather comes from MET Norway, free and without a key, D130; a stub in tests) and user story
10 (Ramadan mode: the fasting day in the app, the menu, the advice and the coach; the official
prayer times of Ramadan 2027 were loaded on 22 December 2026 through the owner's browser, D129:
81 province centres, 8 February to 8 March, in `supabase/seed/ramadan_times.csv`; not yet in the
hosted project and not yet seen in the running app),
user story 12 (groups: the list, private groups with an invite link, the feed, comments,
reporting and blocking; built on 19 December 2026 through free models, the architect's own reading
of the first half of that code is done, D84; a group's own menu, boards 125 to 127, D88), the
invitation part of user story 13 (board 63 and the link, D87; no reward yet) and its widget screen
(board 66; the native widget is not built), user story 11 behind a development provider (health
data, board 14, burned calories in the day's target, D89; no real HealthKit or Health Connect yet),
and the evaluation sets for advice, safety, chat and menus
(`evals/`, never run against a real model).
On 19 December afternoon (D90 to D101): smaller fixes and boards 128 to 136 drawn from the app; **the first Android build** (D97, D98: it built with no change, the main screens and the reminders' notification channel work on the emulator `Dilim_AI_Pixel`); the groups code read and six defects fixed (D100); a security review whose holes are fixed (D101, D104, D105: sign-in by e-mail code only, AI caps reserved before the call, limits on mail and lookups); two Android defects fixed (D102); after it, the purchase id, the stale session, the blank screen without a plan and the camera's tips (D106 to D110). The harness stopped at D111. On 20 December 2026 a hosted test backend was created on the owner's Supabase account (D112) and paused the same day (D113); it now lives in the owner's second Supabase account (D114, `build-state/STATE.md` has the keychain names); sign-in from the app there waits for an e-mail sender.
On 21 and 22 December 2026 (D124 to D127; builders on Opus and Sonnet): the native home-screen widget on both platforms (T156) and real HealthKit and Health Connect, read only (T148 to T150), both proven on the simulator and the emulator only; Android walked story by story and its findings fixed; a review of 20 December's code and its fixes; **the mark and the app icon are a slice of an apple** (D126; board 00), no longer the plate with one portion set aside. 158 of 167 tasks are ticked.
On 23 December 2026 (D140): the weigh-in screen explains that the early drop on the scale is partly water and that the slowing after it is normal (boards 138 to 140, rule `scaleNote`); the adviser's proposal for a deficit tied to body weight waits for the registered dietitian (`build-state/dietitian-fast-start.md`), nothing of it is built.
Everything that calls the model was walked against a stub, except f54's small paid slices and the
free model's chat and safety slices (`evals/RESULTS.md`): no real plate has been analysed and no
real menu served to a user yet; free models cannot do the photo, menu and review routes (f56). `build-state/STATE.md` is the live board of the build.

| Where | What |
|---|---|
| `design/index.html` | Open in a browser: all 139 boards, clickable |
| `design/screens/<Board>.html` | One plain HTML file per board (inline styles, Turkish copy); the source of truth for the UI |
| `design/boards.json` | The index: number, title, row, route, story |
| `design/build.py` | Checks links, rebuilds `index.html` and `screens.md`; `--png` renders `design/png/` |
| `mobile/` | The Expo app (SDK 58, Node 24 through `mobile/.nvmrc`) |
| `supabase/` | Migrations, Edge Functions and their tests; runs locally with `supabase start` |
| `scripts/check.sh` | The gate: design, rules, food list, type check, lint, all tests (`--db` resets the local database first) |
| `.specify/memory/constitution.md` | Eight rules everything follows |
| `specs/001-ai-dietitian-app/` | spec (103 requirements), plan, research, data model, contracts, screens, quickstart, 167 tasks |
| `data/foods/` | The food list: 305 Turkish foods as recipes, computed from USDA data, in Turkish, English and German. Read its README |
| `research/market.md` | Competitors, prices and review analysis for Turkey, with a to-do list |
| `research/top5-complaints.md` | 1,186 low-star reviews of the top five apps, read and labelled; section 6 maps each complaint to the design change made for it |
| `research/calai-screens/` | Screenshots of Cal AI's own flow, used as the design reference |

The owner approved 107 boards on 17 December 2026: the first 84, the states added while writing
the spec (84 to 99), and the redesign after the competitor study (100 to 108 and edits to about
twenty earlier boards; boards 16 and 17 retired). Boards 109 to 115 (the result guarantee) were
drawn later that day on the owner's instruction, and boards 116 and 117 (editing and deleting a
logged meal), 118 (deleting a weigh-in), 119 to 122 (the permission popups, typing mode and
error state of voice logging) and 123 (Today for a user whose subscription has ended) during the
build. The owner handed the review of these fifteen to the architect on 18 December 2026: all
are kept (decisions.md D75; `design/review.html` shows them). Board 124 (the doctor-first popup
of Ramadan mode, D80) was drawn after that review and has not been seen by the owner. Three approved boards were corrected
during the build and one in that review: board 46 (the Open Food Facts line, D64), board 54
(health score 8, D63), board 57 (calorie floor 1.600, D68) and board 48 (grams, and a second line
a rule can compute, D75).
`design/screens-before-redesign/` holds the 100 screens as they were before the redesign, for
reference only.

## Rules that matter most

- Before changing a pace, a deficit, the minimum intake or a sentence that promises a result, ask the
  `dietitian` agent (`.claude/agents/dietitian.md`, D135). It advises; the registered dietitian signs.

- Every calorie number comes from the rules module, never from the model. The contract is
  `specs/001-ai-dietitian-app/contracts/rules.md`; `rules_check.py` next to it reproduces every
  number on the boards. Run it after any change to the rules or to a board that shows numbers.
- A food's nutrition is never typed in. It is computed from its recipe in `data/foods/dishes/`
  by `python3 data/foods/build_foods.py`, which must report no problems.
- A screen is drawn in `design/screens/` and added to `design/boards.json` before it is built.
  Run `python3 design/build.py` afterwards; it must report 0 problems.
- Design language (light since D144): canvas `#F6F7F5`, white cards with a soft shadow, lines `#E6E8E4`,
  text `#111412`, lime `#A3E635` as a fill only with dark text on it (`#4D7C0F` for lime meaning as text or
  icon), the camera stays dark; Inter 400 to 700, phone boards 390×844. Board 00 is the brand sheet with
  every token. Copy an existing board's markup instead of inventing styles.
- The sample user on the boards is Deniz (92.0 kg to 80.0 kg, 2,050 kcal, story day 28 December
  2026). Keep new boards consistent with those numbers.

## How the owner wants work done

- Every screen, every button's destination and every popup (including system permission popups)
  is drawn as its own board. Expect the question "is everything designed?" and answer it with a
  check, not from memory: `design/build.py` lists boards nothing links to.
- Each screen keeps one main job. Cut secondary content instead of shrinking it.
- "Make no mistakes": verify by rendering (look at the PNGs) and by running the checks before
  reporting. Say plainly what was not verified.
- The owner confirmed screens, then specification, then gave the go-ahead to build. During the
  build, decisions are taken by the architect and recorded, not asked back (see `HARNESS.md`).
- Plain, short answers. The owner writes informally and in English; the app's copy is Turkish.
- **Commit and push every finished piece of work** (standing instruction, 17 December 2026) to
  the private repository `github.com/hafeez84/dilim-ai`, branch `main`. The local folder stays
  the working copy. Nothing goes to any other cloud service, with one exception the owner
  ordered: code is written through `opencode` with its free models, whose providers then
  receive the code and documents they work on.
- **Usage rule** (18 December 2026, evening, replacing the earlier ones): Fable is the harness
  master (orchestration and decisions only) and writes no code; all code is written through
  opencode's free models, and through `freebuff` if those run out (on 19 December evening the
  owner switched that session to Claude Code builders on Sonnet and Haiku, up to five at once,
  D99); work pauses when the five-hour session reaches 80% and stops at the week's line the owner
  sets each time (65% on 19 December), after which the app is opened for the owner. `python3 scripts/usage.py`
  says which applies; `HARNESS.md` has the procedure.
- `hafeez84` is the owner's personal GitHub account. This machine's default `gh` account is a
  work account and must not be used for this project. Pushing works over SSH (the default key
  is the personal one); for `gh` commands prefix `GH_TOKEN=$(gh auth token --user hafeez84)`.
  Commits use the identity set in this repository's own git config (a GitHub no-reply
  address); never the global one.

## Decided on 17 December 2026

- **Name**: Dilim AI (store searches clean; reasons in research.md section 13).
- **Prices**: 849.99 TL a year, 149.99 TL a month, a little under the market leader's 999.99 TL.
- **Result guarantee**: follow the plan for 30 days (meals logged on 24 days, a weigh-in every
  week); if less than half of the predicted change is reached, the first payment is refunded.
  FR-183 to FR-185, rule `guarantee`, boards 109 to 115.
- **Languages at launch**: Turkish, English and German (app, coach, food list).
- **Publisher**: the owner as a person, not a company.
- **Food list**: built by us from recipes and USDA data (`data/foods/`).
- Earlier the same day: free tracking by hand without a subscription (only the AI features are
  locked); sign-up of nine questions with the rest asked later; one subscription, first plate
  free, trial screen with full amounts and dates.

## Open decisions (owner said: later)

1. **An Anthropic API key and the owner's approval of evaluation cost.** Every model call is
   stubbed in tests; no real plate has been analysed yet.
2. **Scope of the first release**: proposed stories 1 to 8; themes, Ramadan mode, health data,
   groups, widget and invitations after. Ramadan 2027 starts around 8 February 2027 (my
   estimate, not verified), which may pull Ramadan mode forward.
3. **Which Claude model per route.** At 849.99 TL a year a subscriber brings in about $1.17 a
   month after the store's share, so only the cheapest setups cover their own AI cost; see
   `specs/001-ai-dietitian-app/research.md` section 3. No Anthropic API key is tied to this
   project yet.
4. **Trial length, invite reward, support answer time** (placeholders in [BRACKETS] on the
   boards).
5. **A lawyer**: (the AI's title is decided under D156: "beslenme koçu", never "diyetisyen", D159) the KVKK
   texts, transfer of health data abroad (Supabase has no region in Turkey), the wording of the
   result guarantee, and what publishing as a person means for tax, VERBİS and liability.
6. **A registered dietitian's sign-off** of the safety parameters and of `data/foods/dishes/`.
7. **Trademark search** for "Dilim AI" at TÜRKPATENT.
8. ~~Review of boards 109 to 123~~: decided by the architect at the owner's request on 18 December
   2026 (D75). Still the owner's: the placeholders (the privacy notice's full text, the data
   controller's name and address, the support address and answer time, the invite reward).
9. **Markets**: German and English are languages of the app; whether it is also sold outside
   Turkey (other currencies, EU data-protection law) is not decided.
10. **Real food photographs** for the welcome screen and store pages, or the drawings.

## Next steps

On 19 December 2026 the build reached the point where nothing more can be built and verified
without the owner: 153 of 167 tasks are ticked, and every open one needs an account, a key, a real
phone or a decision (`build-state/STATE.md`, section "Next", lists them in the order that unblocks
the most: an Anthropic key first, then the developer accounts and RevenueCat, then the open
decisions and texts, then the lawyer, the dietitian and a native German reader).
`specs/001-ai-dietitian-app/checklists/launch.md` lists every gate before the stores.

## Notes

- A Cal AI free trial was started on the owner's Apple account on 17 December 2026 to study the
  app; the owner cancelled it on 19 December 2026. No reminder is needed any more.
- `terminal-phone` (github.com/govijr/terminal-phone) is installed at `~/.local/bin/` and paired
  with the owner's iPhone; it was used to walk through Cal AI. The phone must be unlocked, and
  its helper is stopped with `pkill -f "xcodebuild test-without-building"`.
- The claude.ai canvas that first held the design was deleted on 17 December 2026.
- TürKomp (the national food composition database) could not be reached when the food list was
  built. If its terms allow commercial use, it should replace the USDA stand-ins for Turkish
  cheese, bread and cured meat.
