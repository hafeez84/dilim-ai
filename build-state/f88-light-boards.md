# f88 light boards (D144) notes

## State: done (commit "f88: ...")

## Commands
- python3 design/tools/to_light.py --check   -> 0 contrast problems on 148 boards (camera boards skipped)
- python3 design/build.py                    -> 152 boards, 0 problems
- python3 specs/001-ai-dietitian-app/contracts/rules_check.py -> all design numbers reproduced
- grep -rlE "0F1110|181D1B|2A302D" design/screens -> Barkod, BarkodBilinmiyor, EtiketModu, Tarama2 only
- WARNING: design/tools/to_light.py converts the DARK originals; do not rerun it without --check on the light boards
  (git checkout design/screens would also wipe the hand-made board 00 and the hand fixes below)

## Board 00 (Marka.html), by hand
- light canvas; three rows of swatches with token names: canvas, card (+shadow), line, lineStrong, text, textSoft,
  textMuted / accent, onAccent, accentInk, selected, protein, carbs, fat / spring, summer, autumn, winter, scrim, dialog, textReading
- note: lime is a fill only; accentInk #4D7C0F for lime meaning as text/icon; cards white + shadow; camera stays dark
- components: secondary button white + shadow, pills on 14 % tints, toast black
- mark unchanged (lime skin, #F4F5F4 flesh, lime stem); seeds/face strokes #0F1110 -> #111412 (same look);
  the dark app-icon tile #181D1B -> #111412 (same look); the light icon tile white + shadow. Readable on white, nothing else changed

## Mapping (design/tools/to_light.py)
- bg #0F1110 -> #F6F7F5 (inside a lime card -> #111412: the black button); #181D1B -> #FFFFFF; #F4F5F4 button with dark text -> #111412 (text white), else #FFFFFF
- bg #2A302D -> #E6E8E4; #4B5350 -> #C9CDC8; dialog #232A27 -> #FFFFFF; popup ground #070908 -> scrim rgba(17,20,18,.4) over #F6F7F5
- card with 1px #2A302D border -> border 0 + box-shadow 0 1px 3px rgba(17,20,18,.06); card on a white surface keeps a #E6E8E4 line
- lines #2A302D/#3A423F -> #E6E8E4; #4B5350 borders -> #C9CDC8; lime borders -> #84CC16; ring cut-outs (border #0F1110) -> #FFFFFF
- text #F4F5F4 -> #111412, #E5E8E6 -> #2A2F2C, #D4D8D6/#C5CAC8 -> #3F4541, #9CA3A0/#7B8380/#6B7370 -> #6B716D, #0F1110 -> #111412
- text on a ground that stays dark (black button, photo) keeps its light colour; #0F1110 text there -> #FFFFFF
- lime text -> #4D7C0F (on lime -> #111412); lime strokes under 3px (icons, ticks) -> #4D7C0F; lime strokes >= 3px (rings, progress, chart line) and lime fills stay
- macros: fill #60A5FA/#FBBF24/#F472B6 -> #3B82F6/#F59E0B/#EC4899; text -> #1D4ED8/#B45309/#BE185D; tints -> 14 %
- lime selection tint .1/.16/.12 -> .18, .08 -> .12; season card lines -> same hue at 30 %
- season date text: spring #BE185D, summer #A16207, autumn #C2410C, winter #0369A1; season drawings: snow #7DD3FC, sun #EAB308, petals #F472B6, rain #60A5FA, leaves kept orange
- SVG dots drawn as holes (fill #0F1110 + stroke) -> fill #FFFFFF; color-scheme dark -> light (native checkboxes)
- where a mapped text colour misses AA on a tint: #6B716D -> #3F4541, #4D7C0F -> #3F6212, #B45309 -> #92400E

## Deviations from build-state/light-palette.md (tell f89 / the architect)
- season date colours one step darker: the palette's #DB2777/#CA8A04/#EA580C/#0284C7 give 4.28/2.73/3.31/3.81 on canvas (< 4.5)
- accentInk #4D7C0F on the selected lime 18 % tint = 4.34 and textMuted #6B716D on it = 4.34 (< 4.5): darker #3F6212 / #3F4541 used there
- pill "half" #B45309 on its 14 % tint = 4.25 to 4.37 (< 4.5): #92400E used on board 00
- textMuted #6B716D on the #E6E8E4 chip = 4.05: #3F4541 used there

## Boards fixed by hand
- 00 Marka (rewritten, above)
- 125 GrupMenu: feed overlay rgba(..,.8) -> .4 (same as the scrim)
- 19 Hesap: the comment that described greyed buttons -> light colours
- the post-run fixes (mark face strokes, knob ring of the pace slider, dashed plan line on 34) were folded into the script

## Camera boards kept dark (whole screen is the camera view, as on every phone)
- 22 Tarama2, 45 Barkod, 134 EtiketModu, 135 BarkodBilinmiyor
- photo areas inside light screens stay as drawn: 23, 33, 40, 44, 48, meal thumbnails

## Looked at every PNG (contact sheets of all 152). Unsure about
- 153 Hazirlaniyor: the two pending rows are pale on purpose (opacity); the check does not count opacity
- lime chart lines (18, 143, 148) and rings on white are below 3:1 as graphics (WCAG 1.4.11); kept lime as the palette says
- the white card shadow is faint on #F6F7F5 (as specified)
- the meal thumbnails on Today stay dark tiles (photos)

## Screenshots: build-state/f88-shots/1-today .. 8-paywall (Dilim board left, nearest Cal AI screen right)

## Not verified
- PNGs rendered with the same Chrome flags as build.py --png but by a parallel scratch script (build.py --png serial run takes > 2 min; one Chrome hung once on Amac)
- no native-device check; contrast check reads inline hex colours only (not opacity, not SVG text)
