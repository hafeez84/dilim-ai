# f97 icon boards (D149, D150) -- DONE, not committed
## Done
- mobile/assets/icons/make-svgs.py writes every icon SVG; make-icons.sh runs it, then renders all PNGs
- variants A dark / B lime / C white on board 00; B chosen
- seasonal: yilbasi star, ramazan crescent+lantern, ilkbahar blossom, yaz sunglasses, sonbahar leaf, kis scarf
- boards: 00 Marka (icon section), 31 Tema (row "Uygulama simgesi", board now 390x1024), 166 UygulamaSimgeleri (new), 167 SimgeDegisti (new)
- python3 design/build.py: 166 boards, 0 problems; PNGs for 00, 31, 166, 167 rendered and looked at
## Decided
- B: continues D126 lime tile, Android adaptive bg already colors.accent lime, farthest from Cal AI's charcoal; touches have ink outlines so they read on lime
- sizes: expo-alternate-app-icons README asks 1024 PNG per icon (iOS without alpha), Android foreground + bg colour
- Android foreground = same art at 0.68 about centre (inside the 66/108 safe circle); monochrome only for the default
- make-icons.sh: printf had ${4} inside single quotes (size never applied); fixed. Own --user-data-dir per Chrome call (a shared profile hung)
- Tema: board made taller (precedent: Profil 1210) instead of cutting; the screen scrolls
- iOS notice: text from the brief, button "Tamam"; icon tile shows yilbasi (story day 28 Dec)
## Commands
- sh mobile/assets/make-icons.sh   (about 25 s, 19 renders)
- python3 design/build.py
- montage: build-state/f97-shots/assets.png
