You are a builder in the Dilim AI build harness, working as a screen designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f94-pink-boards.md` from the first minute.

## Your work package: the pink look for women (D148), on the boards

Read D144 and D148 in `specs/001-ai-dietitian-app/decisions.md` and `build-state/light-palette.md` (with its corrections).

1. **The pink palette**: add a section "Pink look (D148)" to `build-state/light-palette.md`: an accent fill (a clear, friendly pink, e.g. around #F472B6 to #EC4899; choose by contrast with dark text on it, at least 4.5:1), `onAccent`, `accentInk` (pink as text/icon on the canvas, card and on the selected tint, all AA), `selected` and `selectedLine`, and a new colour for the fat macro (fat is pink today; pick one that is distinct from protein blue and carbs amber, e.g. a violet or teal, with its ink and pill colours, all AA). Canvas, cards, lines and text stay as in the light palette.
2. **Board 00 (`Marka.html`)**: a second row of swatches for the pink look, with the token names.
3. **Boards in pink**: draw pink twins of the boards that show the accent most, so the look can be judged: Today (21), a question with options (02 with "Kadın" selected, as it would look right after the choice), the pace screen (10), the plan ready (18), the plate result (24), the weekly menu (32), progress, the paywall (20). Name them `<Board>Pembe.html`, give them numbers after the highest in `design/boards.json`, put them in their own row "Pembe görünüm", and say on each (in the board's title in boards.json) which board it twins. Generate them with a small script from the light boards (keep it at `design/tools/to_pink.py`) and fix by hand.
4. **Board Tema** (the theme screen): add the choice "Renk: Yeşil / Pembe" (a two-swatch control in the board's style) with a line that it changes the app's colour.
5. Check AA on the pink boards (`design/tools/to_light.py --check` style, or extend it), `python3 design/build.py` reports 0 problems, render your boards to PNG and look at each. Put side-by-side pictures (light lime left, pink right) of four of them in `build-state/f94-shots/`.

### Files you own
The new pink boards, `Marka.html`, `Tema.html`, `design/boards.json`, `design/index.html` and `specs/001-ai-dietitian-app/screens.md` as build.py writes them, `design/png/` for your boards, `design/tools/to_pink.py`, `build-state/light-palette.md` (your section only), your notes, `build-state/f94-shots/`. Nothing in `mobile/` or `supabase/`.

### Report
Notes: the pink palette with ratios, the new board numbers, what you were unsure about. The owner allows commits: commit only your files ("f94:", ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git pull --rebase --autostash`, push to main; never force-push. If the commit is refused, stop and say so.
