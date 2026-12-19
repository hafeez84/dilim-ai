You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it, except where this brief says otherwise: **this package edits files under `design/` only**. You continue package f28: read your notes `build-state/f28-boards.md`, and keep them up to date under a new heading "f28b".

## What happened, and the correction
You found that no board draws the options sheet of the user's **own** post or comment, and added "Gönderiyi sil" and "Yorumu sil" to board 95. Board 95 is the sheet for **someone else's** post (Elif's): it never offers delete, so that change was wrong. The architect has undone it (`design/screens/GonderiMenu.html` and `design/png/95-GonderiMenu.png` are back as they were). Your finding is right, though: the own-content sheet is a missing board. Draw it.

### Board 131 `GonderimMenu.html`: "Popup: your own post's options"
- Copy board 95 (`design/screens/GonderiMenu.html`) exactly: the dimmed feed behind, the sheet, its title, the card, the "Vazgeç" under it.
- What the app shows for one's own post (`mobile/src/components/ContentMenu.tsx`, the `own` branch, and the texts `feed.menu.mine` and `feed.menu.delete` of `mobile/src/i18n/tr/groups.json`): the title `Gönderin`, and in the card **one** row `Gönderiyi sil` in the pink of the destructive rows (`#F472B6`), with no icon (the app's own row has none), the same height, padding and font as board 95's rows. Its link: `GonderiSil.html`. "Vazgeç" links to `GrupDetay.html`. The post behind the dim is one of the user's own (Deniz's), if board 95 shows the post the sheet is about; keep everything else of the background as it is.
- `<title>131 Popup: your own post's options · Dilim AI</title>`.

### Board 132 `YorumumMenu.html`: "Popup: your own comment's options"
- Copy board 131. The title `Yorumun`, the one row `Yorumu sil` linking to `YorumSil.html`; "Vazgeç" links to `Yorumlar.html`. The background is the comments board's (`design/screens/Yorumlar.html`) dimmed, the way board 95 dims the feed; if that is more than a copy, keep board 131's background and say so in your notes.
- `<title>132 Popup: your own comment's options · Dilim AI</title>`.

### The rest
- `design/boards.json`, after board 130:
  - `{"no": "131", "file": "GonderimMenu", "title": "Popup: your own post's options", "row": 6, "w": 390, "h": 844, "route": "src/components/ContentMenu.tsx, in groups/[id].tsx", "story": "US12"}`
  - `{"no": "132", "file": "YorumumMenu", "title": "Popup: your own comment's options", "row": 6, "w": 390, "h": 844, "route": "src/components/ContentMenu.tsx, in groups/comments.tsx", "story": "US12"}`
- Boards 131 and 132 may appear in `build.py`'s "not linked from another board" list: that is fine (do not add links to other boards).
- `design/review.html`: in the section you added, two more figures for 131 (`Your own post's menu (D92)`) and 132 (`Your own comment's menu (D92)`).
- `python3 design/build.py` (0 problems), `python3 design/build.py --png`, then look at `design/png/131-GonderimMenu.png` and `132-YorumumMenu.png` beside `95-GonderiMenu.png` with your image tool. Be exact with board 95's sizes and colours.

Touch nothing outside `design/` and your notes. No app code. Do not use the simulator.

### Report
Add to your notes: the files you changed, the output of `python3 design/build.py`, and what you saw comparing the PNGs.
