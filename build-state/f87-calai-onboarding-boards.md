# f87 Cal AI onboarding boards (decision D141; brief build-state/f87-calai-onboarding-boards.brief.md)
## Done
- 30 flow boards written by build-state/f87-shots/gen.py (run from root: python3 build-state/f87-shots/gen.py; reads HEAD copies of Saglik/Bildirim/Ogunler)
- boards.json: 141-153 added (row 1), routes of 11-15, 73, 74 updated; IzinSaglik/IzinBildirim/Deneme links edited by hand
- build.py 0 problems; PNGs of my boards rendered (build-state/f87-shots/render.py) and looked at; rules_check OK
- side-by-sides build-state/f87-shots/compare-1..4.png (left board, right Cal AI; compare.py labels them "board, app")
- full build.py --png: 152 boards, 0 problems, 152 PNGs (only my 17 changed + 13 new)
- check.sh: design, rules (rules_check), foods pass; stops at supabase _shared tests: Docker not running ("local stack not running: run supabase start"), 152 passed 6 failed; not caused by design/ changes
## Now
- done; report sent
## Left
- nothing in this package; f87 builder builds the boards
## Flow (order; % = progress bar)
Main01 > Cinsiyet02 4 > Spor03 7 > Dogum04 11 > Kaynak141 14 > DigerUygulama142 18 > AraTakip143 21 > Boy05 25 > Kilo06 29 > Uzman144 32 > Hedef07 36 > HedefKilo08 39 > SaglikDurumu09 43 > AraPlan145 46 > Plan10 50 > AraKolay146 54 > Engel11 57 > Beslenme12 61 > Amac147 64 > Ogunler13 68 > AraPotansiyel148 71 > Tesekkur149 75 > YakilanKalori150 79 > Saglik14 82 (>IzinSaglik) > Bildirim15 86 (>IzinBildirim) > DavetKodu151 89 > HazirHepsi152 93 > Hazirlaniyor153 (no bar) > PlanHazir18 (no bar) > Hesap19 96 > BugunBos
## Decisions
- Cal AI file numbers are brief's +1 (02.png is the welcome, 03 sex ... 32/33 sign-in); report it
- burned example: walk moderate 30 min 92.0 kg = 170; weights moderate 45 min = 350 (exerciseFactor 3.8/5.0); 2.050 -> 2.570
- welcome keeps FR-160 line with new count: 17 soru, ~3 dakika (conflicts SC-001 "under 2 minutes", FR-161 skippable) -> report
- Deneme's trial button now -> Bugun2 (notifications asked in onboarding)
- board PNG renders at virtual 3s: animations end <3s except generating (5s, PNG shows ~60%)
## Notes
- Tarti*.html are boards 138-140, not mine
## Commands
- python3 design/build.py ; python3 design/build.py --png ; bash scripts/check.sh
