You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it, except where this brief says otherwise: **this package edits files under `design/` only** (decision D96). Keep notes in `build-state/f35-state-boards.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: four boards for states the app shows and no board draws (D96)

The owner's rule: every screen state is drawn as its own board. The architect found four states the app already shows without a board. You draw each one **from the running app**: open the state on the simulator, take a screenshot, and draw the board so that it matches the screenshot, built from existing boards' markup (copy, do not invent styles). The texts are the app's Turkish texts, exactly (from `mobile/src/i18n/tr/*.json`).

| No. | File | Title | How to open it on "iPhone 17e" (development build; `python3 scripts/shot.py "<route>" <out.png> --wait 4`) | Copy the markup from |
|---|---|---|---|---|
| 133 | `KameraKapali.html` | Camera permission refused | `/scan?preset=denied` (read `mobile/app/scan/index.tsx`: a `Notice` with an X, the camera icon, two buttons) | board 41 `TaramaHata.html` (the `Notice` with an X and two buttons) and board 83 |
| 134 | `EtiketModu.html` | Camera, label mode | `/scan?mode=label` (read the top comment of `mobile/app/scan/index.tsx`; the "Etiket" tab of the mode switch is active) | board 22, the plate camera (find it in `design/boards.json` by its route `app/scan/index.tsx`) |
| 135 | `BarkodBilinmiyor.html` | Camera, label mode after an unknown barcode | `/scan?mode=label&unknown=1` (the same with the hint for a code nobody knows) | board 134 |
| 136 | `MenuHazirlanamadi.html` | Weekly menu, could not be prepared | the menu tab with `?preset=failed` (read `PresetMenu` at the end of `mobile/app/(tabs)/menu.tsx` for the exact route) | board 92 `MenuHazirlaniyor.html` (the app's comment: "board 92's place with a retry instead of the ring") |

For each:
1. Open the state, screenshot it, look at the picture. If the state does not open as described, read the screen's code for how it is reached and say so in your notes.
2. Draw the board in `design/screens/<File>.html` (390×844, inline styles, `<title><No> <Title> · Dilim AI</title>`), copying the markup of the board named. A camera board shows the camera's dark preview area as board 22 draws it (no photograph). Links: the X or back goes where board 22's X goes; "Tekrar dene" on 136 links to `Menu.html`; other buttons link to the board of the screen they open (look the route up in `design/boards.json`), or to nothing if no board exists for it (say which in your notes).
3. Add it to `design/boards.json` after board 132, in the shape of the rows there, with its route (e.g. `"app/scan/index.tsx (camera permission refused)"`) and its story (`US2` for 133 and 134, `US6` for 135, `US4` for 136; check the story of board 22 and board 92 and follow them).
4. `python3 design/build.py` must report 0 problems (a new board may appear in the "not linked from another board" list: that is fine), then `python3 design/build.py --png`.
5. Compare each new PNG with your screenshot: `python3 scripts/compare.py /tmp/f35-<no>.png <File>=<your screenshot>` and look at it. Be exact with the app's texts, sizes and colours; the status bar of the screenshot is not drawn on boards.

Also add the four to the last section of `design/review.html` ("Drawn during the build and not yet seen by you"), in the same markup as the figures there, each with one short line: 133 `Drawn from the app: the camera after permission was refused (D96)`; 134 `Drawn from the app: the label mode of the camera (D96)`; 135 `Drawn from the app: after a barcode nobody knows (D96)`; 136 `Drawn from the app: the first menu could not be prepared (D96)`.

### Touch nothing else
Only the four new files in `design/screens/`, `design/boards.json`, `design/review.html`, what `design/build.py` regenerates (`design/index.html`, `specs/001-ai-dietitian-app/screens.md`, `design/png/`), and your notes. No app code: if the app looks wrong somewhere, write it in your notes and draw what the app shows.

The local stack, the functions and Metro are running; the app on "iPhone 17e" is signed in as `deniz-a@example.com`. Do not reset the database. If a state needs the camera permission to be in a certain state, use only the `preset` the code offers; do not change the simulator's privacy settings.

### Report
Finish your notes with: the files you changed, the routes you opened and the screenshots' paths, the output of `python3 design/build.py`, what each comparison showed, and anything in the app that looked wrong.
