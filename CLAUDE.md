# Dilim AI

An AI dietitian app for Turkey, owned by one person (the "owner" in the specs). Everything about
the project is in this folder and in its private GitHub repository: nothing depends on a
claude.ai artifact, a Claude account, a memory store or a session folder. This file is the
hand-over for any new session.

## What it is

A Cal AI-style calorie app that behaves like a diyetisyen: a personal plan with three paces
(fastest safe, balanced, slow), a photo of the plate before each meal answered with "eat all,
half, leave" per item, a weekly Turkish menu that can be changed three times a week, a weekly
weigh-in that adapts the plan, four season and weather themes, and one AI dietitian persona that
knows each user. The per-user dietitian is the main marketing point. "Dilim" is Turkish for a
slice, which is what the logo shows.

## State (17 December 2026)

Design, specification and food list are done; no app code exists.

| Where | What |
|---|---|
| `design/index.html` | Open in a browser: all 114 boards, clickable |
| `design/screens/<Board>.html` | One plain HTML file per board (inline styles, Turkish copy); the source of truth for the UI |
| `design/boards.json` | The index: number, title, row, route, story |
| `design/build.py` | Checks links, rebuilds `index.html` and `screens.md`; `--png` renders `design/png/` |
| `.specify/memory/constitution.md` | Eight rules everything follows |
| `specs/001-ai-dietitian-app/` | spec (103 requirements), plan, research, data model, contracts, screens, quickstart, 167 tasks |
| `data/foods/` | The food list: 305 Turkish foods as recipes, computed from USDA data, in Turkish, English and German. Read its README |
| `research/market.md` | Competitors, prices and review analysis for Turkey, with a to-do list |
| `research/top5-complaints.md` | 1,186 low-star reviews of the top five apps, read and labelled; section 6 maps each complaint to the design change made for it |
| `research/calai-screens/` | Screenshots of Cal AI's own flow, used as the design reference |

The owner approved 107 boards on 17 December 2026: the first 84, the states added while writing
the spec (84 to 99), and the redesign after the competitor study (100 to 108 and edits to about
twenty earlier boards; boards 16 and 17 retired). Boards 109 to 115 (the result guarantee) were
drawn later that day on the owner's instruction and have not been reviewed by the owner yet.
`design/screens-before-redesign/` holds the 100 screens as they were before the redesign, for
reference only.

## Rules that matter most

- Every calorie number comes from the rules module, never from the model. The contract is
  `specs/001-ai-dietitian-app/contracts/rules.md`; `rules_check.py` next to it reproduces every
  number on the boards. Run it after any change to the rules or to a board that shows numbers.
- A food's nutrition is never typed in. It is computed from its recipe in `data/foods/dishes/`
  by `python3 data/foods/build_foods.py`, which must report no problems.
- A screen is drawn in `design/screens/` and added to `design/boards.json` before it is built.
  Run `python3 design/build.py` afterwards; it must report 0 problems.
- Design language: dark canvas `#0F1110`, cards `#181D1B`, lines `#2A302D`, lime `#A3E635` with
  dark text on it, Inter 400 to 700, phone boards 390×844. Board 00 is the brand sheet. Copy an
  existing board's markup instead of inventing styles.
- The sample user on the boards is Deniz (92.0 kg to 80.0 kg, 2,050 kcal, story day 28 December
  2026). Keep new boards consistent with those numbers.

## How the owner wants work done

- Every screen, every button's destination and every popup (including system permission popups)
  is drawn as its own board. Expect the question "is everything designed?" and answer it with a
  check, not from memory: `design/build.py` lists boards nothing links to.
- Each screen keeps one main job. Cut secondary content instead of shrinking it.
- "Make no mistakes": verify by rendering (look at the PNGs) and by running the checks before
  reporting. Say plainly what was not verified.
- The owner confirms each stage before the next starts: screens, then specification, then build.
- Plain, short answers. The owner writes informally and in English; the app's copy is Turkish.
- **Commit and push every finished piece of work** (standing instruction, 17 December 2026) to
  the private repository `github.com/hafeez84/dilim-ai`, branch `main`. The local folder stays
  the working copy. Nothing goes to any other cloud service.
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
- **Languages at launch**: Turkish, English and German (app, dietitian, food list).
- **Publisher**: the owner as a person, not a company.
- **Food list**: built by us from recipes and USDA data (`data/foods/`).
- Earlier the same day: free tracking by hand without a subscription (only the AI features are
  locked); sign-up of nine questions with the rest asked later; one subscription, first plate
  free, trial screen with full amounts and dates.

## Open decisions (owner said: later)

1. **Go-ahead to build, and the stack**: Expo (one codebase for iOS and Android), Supabase,
   Claude. Supabase was the owner's wish; Expo is proposed and not yet confirmed.
2. **Scope of the first release**: proposed stories 1 to 8; themes, Ramadan mode, health data,
   groups, widget and invitations after. Ramadan 2027 starts around 8 February 2027 (my
   estimate, not verified), which may pull Ramadan mode forward.
3. **Which Claude model per route.** At 849.99 TL a year a subscriber brings in about $1.17 a
   month after the store's share, so only the cheapest setups cover their own AI cost; see
   `specs/001-ai-dietitian-app/research.md` section 3. No Anthropic API key is tied to this
   project yet.
4. **Trial length, invite reward, support answer time** (placeholders in [BRACKETS] on the
   boards).
5. **A lawyer**: whether the AI may be called "diyetisyen" (fallback "beslenme koçu"), the KVKK
   texts, transfer of health data abroad (Supabase has no region in Turkey), the wording of the
   result guarantee, and what publishing as a person means for tax, VERBİS and liability.
6. **A registered dietitian's sign-off** of the safety parameters and of `data/foods/dishes/`.
7. **Trademark search** for "Dilim AI" at TÜRKPATENT.
8. **Review of boards 109 to 115** (the guarantee screens).
9. **Markets**: German and English are languages of the app; whether it is also sold outside
   Turkey (other currencies, EU data-protection law) is not decided.
10. **Real food photographs** for the welcome screen and store pages, or the drawings.

## Next steps once the owner confirms

1. `specs/001-ai-dietitian-app/tasks.md`, Phases 1 and 2: project setup, then the rules module
   and its tests (port `rules_check.py`).
2. User stories 1 and 2 (plan at sign-up, plate advice), then the dietitian agent
   (`contracts/agent.md`).
3. The spec-kit commands are installed for Claude Code in `.claude/skills/` (`/speckit-analyze`,
   `/speckit-implement`).

## Notes

- A Cal AI free trial was started on the owner's Apple account on 17 December 2026 to study the
  app (annual plan, ₺999.99, charged around 20 December 2026 unless cancelled). If that date has
  not passed and it is not confirmed cancelled, remind the owner.
- `terminal-phone` (github.com/govijr/terminal-phone) is installed at `~/.local/bin/` and paired
  with the owner's iPhone; it was used to walk through Cal AI. The phone must be unlocked, and
  its helper is stopped with `pkill -f "xcodebuild test-without-building"`.
- The claude.ai canvas that first held the design was deleted on 17 December 2026.
- TürKomp (the national food composition database) could not be reached when the food list was
  built. If its terms allow commercial use, it should replace the USDA stand-ins for Turkish
  cheese, bread and cured meat.
