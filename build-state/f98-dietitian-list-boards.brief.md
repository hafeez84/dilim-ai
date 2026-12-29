You are a builder in the Dilim AI build harness, working as a screen designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f98-dietitian-list-boards.md` from the first minute.

## Your work package: boards for "I already have a dietitian" (D143, D151, D152)

Read D143, D151 and D152 in `specs/001-ai-dietitian-app/decisions.md`. A real list the owner supplied is at `~/.dilim-ai/samples/dietitian-list-1.jpg` with a transcription beside it (`.md`). **It is a person's health data: read it to understand the format, but never copy it, its names, its dietitian's name or logo, or a picture of it into the repository, the boards or your notes.** For the boards invent a **synthetic list in the same format** (a different week, different foods and amounts, a made-up client "Selin", no practice name). Selin's numbers come from the rules module and `data/foods/` (run `specs/001-ai-dietitian-app/contracts/rules_check.py` if a board shows calories you computed; write down how you computed each).

Boards are light (D144) and Selin is a woman, so draw them in the **pink look** (D148, `build-state/light-palette.md`, see boards 158 to 165). Copy existing boards' markup.

1. **Onboarding**: after board 144 (`Uzman`) answers "Evet": a question "Diyetisyeninin verdiği listeyi kullanmak ister misin?" with options like "Evet, listemi takip edeyim ve alternatif önersin" / "Hayır, Dilim AI planı yapsın"; then a screen inviting a photo of the list (camera or photo library, with tips: whole page, flat, good light; handwritten notes are fine).
2. **Reading**: a "listen okunuyor" screen in the style of board 153; then **"Listeni kontrol et"**: slots with times, each option with its items in household measures, frequencies, fixed items, notes; each line editable; lines the app could not read or match are marked; a confirm button.
3. **Today for a list user**: the current slot shows the dietitian's options for it (e.g. Kahvaltı: Seçenek 1 / 2 / 3), the user picks what they eat, logs it (photo or tap), and sees the day's calories computed from the matched foods.
4. **Alternative**: on an item or option, "Başka bir şey öner": a sheet with 3 to 5 swaps from the same exchange group and energy (±10 %), in household measures, each with its kcal, and a line that the dietitian's plan stays the same; picking one logs it as a swap. A board for when no swap fits.
5. **The list screen** replacing the weekly menu (board 32) for list users: the week by slot, frequencies tracked ("Akşam seçenek 1: 4 günden 2'si"), the dietitian's notes, "Yeni liste yükle" for next week's sheet, and a way back to the app's own plan.
6. **The rules shown kindly**: a reminder for "uyumadan 2 saat önce yemeyi bitir" and the water goal on Today, from the list's notes.
7. **Welcome / marketing** (D151): board 01's welcome gets the two lines as two short choices or a subtitle, without clutter; draw a variant and say which you prefer.

Add every new board to `design/boards.json` (next free numbers, a row "Diyetisyenimin listesi"), link them from where they are reached. `python3 design/build.py` reports 0 problems; render your boards and look at each.

### Files you own
Your new boards, `Uzman.html` (the link only), `Main.html` (board 01) only for point 7, `design/boards.json`, `design/index.html`, `specs/001-ai-dietitian-app/screens.md`, their PNGs, your notes, `build-state/f98-shots/`. Nothing in `mobile/` or `supabase/`.

### Report
Notes: the new board numbers and flow, how Selin's numbers were computed, the exchange groups used, what you were unsure about. **Do not commit**; list your files. The architect commits.
