You are a builder in the Dilim AI build harness, working as a screen designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f87-calai-onboarding-boards.md` from the first minute.

## Your work package: redraw the onboarding as Cal AI's flow, in Dilim's design (decision D141)

Read D141 in `specs/001-ai-dietitian-app/decisions.md`. Look at every screenshot `research/calai-screens/03.png` to `33.png` (open each one; they are Cal AI's onboarding from the welcome screen to sign-in) and at our boards 01 to 20 (`design/png/`, `design/screens/`, `design/boards.json`, board 00 is the brand sheet).

**The rule**: same flow, same order, same kind of screen, same controls and same motion as Cal AI; Dilim's own colours (dark canvas, lime), typeface, apple-slice mark, icons and Turkish copy. Never Cal AI's name, text, illustrations or photos. Every number shown (kcal, dates, days, kg) comes from the rules module for Deniz (92.0 to 80.0 kg, 2,050 kcal, story day 28 December 2026; run `specs/001-ai-dietitian-app/contracts/rules_check.py` if you show a new number).

### The flow, Cal AI screenshot → our board
| Cal AI | Ours |
|---|---|
| 03 welcome: a phone showing the app, title, "Get started", sign-in link | board 01, redrawn: a phone frame showing our Today screen |
| 04 sex, icons | 02 |
| 05 workouts, icons, subtitle per option | 03 |
| 06 birth date, three wheels | 04 |
| 07 where did you hear about us, an icon per source | new: Instagram, TikTok, YouTube, Google, App Store, a friend, TV, other — our own simple icons, no brand logos |
| 08 tried other calorie apps, thumbs | new |
| 09 full-width chart "designed to help you stay on track" | new interstitial; our wording |
| 10 height wheel | 05 (cm only: our market is metric) |
| 11 weight ruler | 06 |
| 12 work with a trainer or registered dietitian | new |
| 13 goal, icons | 07 |
| 14 desired weight ruler | 08 |
| (none) | 09 health conditions stays here, restyled with icons |
| 15 interstitial "losing X kg starts with a plan" | new (12 kg for Deniz) |
| 16 pace slider with three icons, recommended label, info card | 10: our three paces as the slider's three stops; the card shows that pace's days, date and kcal from the rules |
| 17 interstitial with two bars, without and with the app | new |
| 18 what is stopping you, icons | 11, moved here |
| 19 diet, icons | 12 (our exclusions, multi-select), moved here |
| 20 what would you like to accomplish, icons | new |
| (none) | 13 meal times, moved here |
| 21 full-width chart "you have great potential" | new interstitial |
| 22 thank you for trusting us | new |
| 23 add calories burned back to the daily goal | new (D89's burned calories) |
| 24 connect health data | 14, moved here |
| 25 user count and reviews | **left out** (D141) |
| 26 notifications pre-prompt | 15, moved here |
| 27 referral code, optional, "Skip" | new (our invite code, D87) |
| 28 all done, time to generate your plan | new |
| 29 generating: big percentage, progress bar, checklist ticking | new |
| 30 plan ready: goal by date, chart, kcal and macros | 18 |
| 31 to 33 save your progress, sign in | 19 (Apple and Google only, D115) |

New boards get the next free numbers (after 140) in `design/boards.json` with their routes (`app/(onboarding)/<name>.tsx`); moved boards keep their numbers and get their new routes and links. Every board links to the next one in this order; the back arrow to the previous one.

### Controls and motion (draw them, and show the motion with CSS in the board)
- Option rows: full-width card, an icon on the left, title and optional subtitle, a round radio or check on the right; the chosen row lime-bordered. Draw the icons as inline SVG in the style of `mobile/src/components/Icon.tsx` (read it; reuse its icons where they fit, draw new ones in the same stroke style).
- Wheels (date, height): the centre row highlighted in a full-width band, rows above and below fading.
- Ruler (weights): the value large above, a full-width ruler with ticks and a centre line.
- Pace slider: three icons above (slow, balanced, fast; our own drawings), a track with the stop, the recommended label.
- Interstitial charts: page-wide (edge to edge inside the card), the line drawing itself from left to right with CSS `stroke-dashoffset` animation, the end point appearing after; numbers counting up where Cal AI's do.
- Generating screen: the percentage counting 0 to 100, the bar filling, checklist items ticking one after another (CSS animation).
- The progress bar at the top fills to the step's share of the flow.
Describe each animation (what moves, duration, easing) in an HTML comment at the top of its board, so the app can match it.

### Checks
- `python3 design/build.py` reports 0 problems; `python3 design/build.py --png` and look at every new and changed PNG beside its Cal AI screenshot (`scripts/compare.py` if it helps). Save side-by-side pictures for the architect.
- No Cal AI text, name, logo, photo or illustration on any board (grep the boards for "Cal").
- `bash scripts/check.sh` ends with "all checks passed".

### Files you own
`design/` (screens, boards.json, generated files), your notes. No app code: package f88 builds these boards.

### Report
The list of boards (number, title, route, Cal AI screenshot it follows), the side-by-side pictures' paths, the animations described, the gate's summary, and what you could not match and why.
