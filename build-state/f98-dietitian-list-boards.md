# f98: boards for "I already have a dietitian" (D143, D151, D152)

## Done
- read brief, decisions, light/pink palette, sample list (format only; nothing copied)

## Now
- writing the boards (168-180), then boards.json, links, build, render

## Left
- all boards, boards.json, links, build.py, render, look

## Decided
- numbers: build-state/f98-shots/selin.py (synthetic list, every kcal from data/foods; run it)
- exchange group = food list category (bread/grain ekmek, protein et, dairy süt, fruit meyve, fat yağ, vegetable sebze); mixed/sweet/drink: none
- swap = same group + same meal slot + kcal within ±10 %, portion x1 or x1/2
- boards: 168 ListeSoru, 169 ListeFoto, 170 ListeKamera, 171 ListeOkunuyor, 172 ListeKontrol, 173 ListeSatir,
  174 BugunListe, 175 ListeAlternatif, 176 ListeAlternatifYok, 177 ListeHafta, 178 ListeBirak, 179 BugunListeGece, 180 MainIkiYol
- row 12 "12. Diyetisyenimin listesi (D143, D151, D152)"
- Main (01) gets a one-line subtitle (preferred); 180 is the two-choice variant
- Today ring for a list user: eaten / (eaten + the picked options still to come), not a rules target

## Commands
- python3 design/build.py   (must say 0 problems)

## Progress 2
- boards 168-180 written (generator kept outside the repo), boards.json row 12, Uzman Evet -> ListeSoru, Main subtitle
- build.py: 179 boards, 0 problems
- render only mine: see command below

## Done (final)
- 13 boards 168-180 rendered and looked at; fixes: label wrap, icon shrink, chronological meal rows, explicit "Dilim AI planına dön", Main phone 420->392 px for the subtitle
- build.py: 179 boards, 0 problems; unlinked new boards: BugunListeGece (time state of Today), MainIkiYol (variant)
- render mine: python loop over boards no>=168 + Main + Uzman with the Chrome call from design/build.py png()
