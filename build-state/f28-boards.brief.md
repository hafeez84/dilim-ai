You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it, except where this brief says otherwise: **this package edits files under `design/` only** (the architect asked for it; decisions D91 and D92). Keep notes in `build-state/f28-boards.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: three new boards, and the review page

Boards are plain HTML files, one per screen, 390×844, inline styles, Turkish copy. Copy an existing board's markup; invent no style. Read `CLAUDE.md`, section "Rules that matter most", for the design language, and `design/build.py`'s top for how boards are indexed and rendered.

### Board 128 `BugunHata.html`: "Today, could not load" (decision D91)
What Today shows when its first load fails while the phone is online.
- Start from `design/screens/Baglanti.html` (board 83): the same amber circle with a 40-point icon, the same 26/1.15 bold title, the same 15/1.5 grey text, the same lime "Tekrar dene" button 52 high, the same spacing.
- Differences: the icon is a warning sign (a circle with an exclamation mark, drawn in the same stroke style as board 83's icon: 24×24 viewBox, stroke 2, round caps); and the screen keeps **Today's tab bar** at the bottom, copied exactly from `design/screens/Bugun2.html` (board 21), with "Bugün" as the active tab. The button sits above the tab bar, with the same gap to it as board 83's button has to the bottom edge of its screen.
- Texts, exactly: title `Bir sorun oldu`; text `Bugünün bilgilerini şu an getiremedik. Biraz sonra tekrar dene.`; button `Tekrar dene`.
- The button's link: `Bugun2.html`. The tab bar's links: the same as on board 21.
- `<title>128 Today, could not load · Dilim AI</title>`.

### Board 129 `GonderiSil.html`: "Popup: delete post" (decision D92)
- Copy `design/screens/GrubuSil.html` (board 127) exactly and change only the texts and links.
- Title `Gönderi silinsin mi?`; text `Gönderin ve altındaki yorumlar silinir. Bu geri alınamaz.`; buttons `Vazgeç` (link `GrupDetay.html`) and `Sil` (link `GrupDetay.html`).
- `<title>129 Popup: delete post · Dilim AI</title>`.

### Board 130 `YorumSil.html`: "Popup: delete comment" (decision D92)
- Copy board 127 the same way. Title `Yorum silinsin mi?`; text `Bu geri alınamaz.`; buttons `Vazgeç` and `Sil`, both linking to `Yorumlar.html`.
- `<title>130 Popup: delete comment · Dilim AI</title>`.

### The index and the links
- Add the three to `design/boards.json` after board 127, in the same shape as the rows beside them:
  - `{"no": "128", "file": "BugunHata", "title": "Today, could not load", "row": 2, "w": 390, "h": 844, "route": "app/(tabs)/index.tsx (the first load failed, online)", "story": "US2"}`
  - `{"no": "129", "file": "GonderiSil", "title": "Popup: delete post", "row": 6, "w": 390, "h": 844, "route": "src/components/ConfirmDialog.tsx, in src/components/ContentMenu.tsx", "story": "US12"}`
  - `{"no": "130", "file": "YorumSil", "title": "Popup: delete comment", "row": 6, "w": 390, "h": 844, "route": "src/components/ConfirmDialog.tsx, in src/components/ContentMenu.tsx", "story": "US12"}`
- Something must link to each new board, or `build.py` lists it as unreachable. Board 95 (`GonderiMenu.html`) and the comments board (`Yorumlar.html` or the comment menu drawn there) have a "Gönderiyi sil" / "Yorumu sil" row: point those rows' links to `GonderiSil.html` and `YorumSil.html` (change only the `href`). Board 128 is a state, like board 83, and is reached from no other board: it will appear in `build.py`'s list "not linked from another board", which is expected (it is not a problem).
- Run `python3 design/build.py` (must report 0 problems), then `python3 design/build.py --png`, and open the three new PNGs in `design/png/` with your image reading tool: check them against boards 83, 21 and 127 side by side. Be exact: same sizes, colours and spacing as the boards you copied.

### The review page `design/review.html`
It is hand-written. Add one section at the end, in the same markup as the sections above it: heading `Drawn during the build and not yet seen by you (19 December)`, then a grid with boards 124 to 130 (`png/124-RamazanDoktor.png`, `png/125-GrupMenu.png`, `png/126-GruptanAyril.png`, `png/127-GrubuSil.png`, and the three new ones), each picture linking to its `screens/<File>.html`, each caption with the board's number and title in bold and one short line under it: 124 `Ramadan mode with a health condition: the doctor first (D80)`; 125 `A group's own menu (D88)`; 126 `Leaving a group (D88)`; 127 `Deleting a group (D88)`; 128 `Today when its first load fails (D91)`; 129 `Deleting your own post asks first (D92)`; 130 `Deleting your own comment asks first (D92)`. Do not change the earlier sections.

### Touch nothing else
Only: the three new files in `design/screens/`, the two `href` changes, `design/boards.json`, `design/review.html`, what `design/build.py` regenerates (`design/index.html`, `design/screens.md`, `design/png/`), and your notes. No app code.

### Report
Finish your notes with: the files you changed, the output of `python3 design/build.py`, and what you saw when you compared the PNGs.
