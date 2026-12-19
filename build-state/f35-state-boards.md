# f35: four state boards (D96)

## Brief
- 133 KameraKapali.html — camera permission refused — /scan?preset=denied
- 134 EtiketModu.html — camera label mode — /scan?mode=label
- 135 BarkodBilinmiyor.html — label mode, unknown barcode — /scan?mode=label&unknown=1
- 136 MenuHazirlanamadi.html — weekly menu could not be prepared — menu tab ?preset=failed
- Files owned: design/screens/<4 files>, design/boards.json, design/review.html, regenerated
  (design/index.html, specs/001-ai-dietitian-app/screens.md, design/png/), this notes file.
- Stories: 133 US2, 134 US2, 135 US6, 136 US4 (check boards 22 and 92 and follow them).

## Progress
- [x] read AGENTS.md, builder.md
- [x] read CLAUDE.md, HARNESS.md, decisions.md (D96), scan/index.tsx, menu.tsx
- [x] boards.json: board 22 Tarama2 (row 2 US2), 41 TaramaHata (row 5 US2), 45 Barkod,
      83 Baglanti, 92 MenuHazirlaniyor (row 8 US4), 132 YorumumMenu last
- [x] screenshots taken on iPhone 17e (signed in deniz-a@example.com):
      133 /scan?preset=denied -> /tmp/f35-133.png : opens as described (Notice, X, amber
          camera, title, 2 buttons "Ayarları aç" / "Yemeği yazarak ekle")
      134 /scan?mode=label -> /tmp/f35-134.png : opens; header "Ara öğün" / "Bütçe 270 kcal"
          (time-dependent: next meal at 15:23 is snack); frame empty dark preview with corner
          brackets; dev-only sample pills "label"/"no_label" at frame top (not drawn: dev only,
          production hides them, board 22 draws no dev controls either); hint
          "Besin değerleri tablosu kadrajda olsun"; Etiket active; shutter; "Elle ekle" right.
      135 /scan?mode=label&unknown=1 -> /tmp/f35-135.png : same; hint
          "Bu barkodu tanımıyorum. Etiketin fotoğrafını çek." (wider pill, covers the bottom
          corner brackets partly - that is the app).
      136 /menu?preset=failed -> /tmp/f35-136.png : header + subtitle 28 Aralık - 3 Ocak ·
          günde 2.050 kcal; centre title/text/retry button; nav Menü active.
- [x] draw 4 boards
- [x] boards.json rows
- [x] design/build.py (0 problems), build.py --png
- [x] compare.py each (see below)
- [x] review.html last section
- [x] final report

## Compare results (board left, app right)
- 133 KameraKapali=/tmp/f35-133.png (/tmp/f35-cmp-133.png): matches; only the status-bar
  offset of the app. Icon, title, 2-line text and both buttons are the same.
- 134 EtiketModu=/tmp/f35-134.png (/tmp/f35-cmp-134.png): header, frame, corners, hint,
  switch (Etiket white) and shutter + "Elle ekle" match. The app's frame is ~466 tall (the
  frame can shrink to fit the safe area) where board 22's is 500; the app also shows the
  dev-only "label"/"no_label" pills (not drawn).
- 135 BarkodBilinmiyor=/tmp/f35-135.png (/tmp/f35-cmp-135.png): same as 134; the wider hint
  pill covers the bottom corner brackets in both.
- 136 MenuHazirlanamadi=/tmp/f35-136.png (/tmp/f35-cmp-136.png): header, subtitle, centre
  title/text, full-width retry and the nav match; only the status-bar offset.

## What looked wrong in the app (drawn as it is)
- Camera frame shrinks from board 22's 500 to ~466 on the device (flexShrink: 1) so the
  shutter sits higher than on the board.
- Dev-only sample pills inside the frame (label/no_label) - development build only.
- Label-mode hint pill is drawn over the bottom corner brackets (both modes); same on board 22
  but more visible with the longer texts.
- The label budget line is time-dependent ("Ara öğün / Bütçe 270 kcal" at 15:23).

## Files changed
- design/screens/KameraKapali.html, EtiketModu.html, BarkodBilinmiyor.html, MenuHazirlanamadi.html (new)
- design/boards.json (4 entries after 132, row 10)
- design/review.html (4 figures in the last section)
- design/index.html, specs/001-ai-dietitian-app/screens.md (regenerated)
- design/png/133..136 (new), build-state/f35-state-boards.md (this file)

## Commands and output
- python3 design/build.py -> "135 boards, 0 problems; ..." (the 4 new ones in the not-linked list)
- python3 design/build.py --png -> "135 boards, 0 problems; ... 135 PNG files in design/png/"
- screenshots: /tmp/f35-133.png, /tmp/f35-134.png, /tmp/f35-135.png, /tmp/f35-136.png
- comparisons: /tmp/f35-cmp-133.png, -134, -135, -136

## Decisions
- Row of the 4 new entries in boards.json: 10 ("Found during the build"), with 116-124.
- Stories: 133 US2, 134 US2 (board 22 US2), 135 US6 (label is story 6), 136 US4 (board 92 US4).
- Dev-only sample pills in the camera frame are not drawn (production has none; board 22
  draws none either).
- Shutter link: 134/135 shutter -> BarkodSonuc.html (board 46, what a readable label opens);
  the failure path is board 41. "Ayarları aç" on 133 opens iOS settings: no board, a button.
  "Elle ekle" -> ElleEkle.html (board 50, /food/manual).

