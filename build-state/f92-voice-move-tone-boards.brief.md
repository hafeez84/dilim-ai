You are a builder in the Dilim AI build harness, working as a screen designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f92-voice-move-tone-boards.md` from the first minute.

## Your work package: boards for D145, D146 and D147

Read D145 to D147 in `specs/001-ai-dietitian-app/decisions.md`. The boards are light now (D144, `build-state/light-palette.md` with its corrections at the end); copy existing boards' markup. **The boards of f88 are on disk but may not be committed yet: do not revert, stash or check out anything in `design/`.**

1. **Board 146 (`AraKolay.html`)**: title "Sen söyle, ben hesaplayayım", a fitting subtitle, and three bars: "Elle" (tall), "Sesle" (short, microphone icon), "Fotoğrafla" (short, camera icon), with the same grow animation staggered. Keep the caption honest (time to log one meal; no invented figures beyond the board's existing claim).
2. **Board 58 (`Hatirlatma.html`)**: a new row "Hareket hatırlatması · 2 saat hareketsiz kalınca" (off by default), and a row for the tone: "Bildirim dili" with "Bana göre" / "Nötr".
3. **New boards** (next free numbers after the highest in `design/boards.json`, added there, linked from where they are reached):
   - the move reminder as a lock-screen notification (copy the markup of board 15 `Bildirim.html`), one female-tone and one male-tone example;
   - the meal reminder of board 15 in the female and the male tone (one board showing both lock-screen variants is fine);
   - the prompt that offers the move reminder the first time health data is allowed (or from board 58 if health data is off: a sheet saying it needs step data, with a button to board 14).
4. **The copy deck**: `specs/001-ai-dietitian-app/copy/notifications.md` (create the folder if needed): for every reminder (meal before, missed meal, weigh-in, evening summary, water, move), three Turkish lines: neutral (today's text from the boards/app: grep `mobile/src` i18n for the current strings), female tone, male tone. Warm and playful for women (e.g. "kızım"-free, no diminutives that patronise; think a friend texting), matey and sporty for men (e.g. "hocam", "kaptan"); never about looks, weight shaming or body shape; same facts in each; at most one emoji. Add English and German neutral lines only (the tones are Turkish-only for now; say so in the deck).
5. `python3 design/build.py` reports 0 problems; render the changed and new boards to PNG and look at each.

### Files you own
The boards named above and the new ones, `design/boards.json`, `design/index.html`/`screens.md` as build.py writes them, `design/png/` for your boards, the copy deck, your notes. Nothing in `mobile/` or `supabase/`.

### Report
Notes: the new board numbers, the copy deck's path, what you were unsure about. **Do not commit** (commits from builders are being refused right now); leave everything on disk and list your files.
