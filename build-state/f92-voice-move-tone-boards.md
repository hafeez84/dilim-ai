# f92: boards for D145-D147 (screen designer)

Done:
- read brief, D145-D147, light palette, boards 146/58/15/74, reminders.json (tr/en/de)

Now: board 146, 58, new boards 154-157, copy deck

Plan (decided):
- 154 HareketBildirim: move reminder, lock screen, female + male tone
- 155 BildirimTon: meal reminder (board 15 text) in female + male tone, lock screen
- 156 HareketTeklif: sheet offering the move reminder after health data allowed (IzinSaglik "İzin ver" -> 156 -> Bildirim)
- 157 HareketAdim: sheet from board 58 when health data is off: needs step data -> Saglik (board 14)
- deck: specs/001-ai-dietitian-app/copy/notifications.md

Check: python3 design/build.py  (0 problems)
Render one board: see png() in design/build.py (Chrome headless, 390x844)

## Status: done (all steps)
- 146 AraKolay: title, subtitle, three bars (Elle/Sesle/Fotoğrafla), stagger 0/0.2/0.4 s, caption 1.3 s
- 58 Hatirlatma: move row (off, opens 157), "Bildirim dili" Bana göre/Nötr, "Örnekleri gör" -> 155
- new 154 HareketBildirim, 155 BildirimTon, 156 HareketTeklif, 157 HareketAdim (row 10)
- 74 IzinSaglik: "İzin ver" now -> 156 (was Bildirim)
- deck: specs/001-ai-dietitian-app/copy/notifications.md
- build.py: 156 boards, 0 problems; PNGs rendered and looked at
