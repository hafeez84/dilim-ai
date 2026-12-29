# The light palette (D144)

Shared by f88 (boards) and f89 (app). Cal AI's look: a near-white canvas, white cards with a soft
shadow, near-black text. Dilim keeps its lime. Lime is a fill only; lime as text or an icon on white
fails contrast, so it uses `accentInk`.

| Token | Dark (old) | Light (new) | Use |
|---|---|---|---|
| canvas | #0F1110 | #F6F7F5 | page background |
| card | #181D1B | #FFFFFF | cards, option rows; shadow 0 1px 3px rgba(17,20,18,.06) |
| line | #2A302D | #E6E8E4 | borders, dividers |
| lineStrong | #4B5350 | #C9CDC8 | unselected radio, grabber, dashed |
| text | #F4F5F4 | #111412 | titles, body |
| textReading | #E5E8E6 | #2A2F2C | long text |
| textSoft | #D4D8D6 | #3F4541 | secondary body |
| textMuted | #9CA3A0 | #6B716D | captions |
| accent | #A3E635 | #A3E635 | primary buttons, progress, ring fill |
| onAccent | #0F1110 | #111412 | text on lime |
| accentInk | (none) | #4D7C0F | lime meaning as text/icon/tick on light |
| selected | rgba(163,230,53,.1) | rgba(163,230,53,.18) | selected option fill, with a 1.5px #84CC16 border |
| scrim | #070908 | rgba(17,20,18,.4) | behind sheets |
| dialog | #232A27 | #FFFFFF | alert box |
| dialogLine | #3A423F | #E6E8E4 | |
| dialogText | #C5CAC8 | #3F4541 | |
| protein / carbs / fat | #60A5FA / #FBBF24 / #F472B6 | #3B82F6 / #F59E0B / #EC4899 | macro colours (darker for white) |
| pill text all / half / leave / info | lime / carbs / fat / protein | #4D7C0F / #B45309 / #BE185D / #1D4ED8 | on a 14 % tint of the macro colour |
| season date line | pastel | spring #DB2777, summer #CA8A04, autumn #EA580C, winter #0284C7 | |
| season card line | 35 % pastel | same hue at 30 % | |

Every text/background pair must pass WCAG AA (4.5:1 for body, 3:1 for 18px+ or bold 14px+).
The status bar is dark content. Photos and the camera screen stay dark (a camera is dark everywhere).

## Corrections from f88 (AA checked on every board; these win over the table above)

- Season date line: spring #BE185D, summer #A16207, autumn #C2410C, winter #0369A1.
- On the selected lime tint: accentInk becomes #3F6212 and textMuted #3F4541.
- Muted text on a #E6E8E4 chip: #3F4541.
- The "half" pill text: #92400E.
- Lime rings and chart lines stay lime though under 3:1 as graphics (brand); numbers beside them carry the meaning.

## Pink look (D148, f94)

Same as the light palette except these tokens. Canvas, cards, lines, text, protein, carbs and the
season colours do not change. The apple-slice mark keeps its lime. Ratios are WCAG, computed with
`design/tools/to_light.py`'s formula; "selected" is the tint over the canvas (the worse case).

| Token | Lime look | Pink look | Ratio |
|---|---|---|---|
| accent | #A3E635 | #F472B6 | onAccent on it 7.00; as a graphic on canvas 2.46 (like lime, a fill only) |
| onAccent | #111412 | #111412 | |
| accentInk | #4D7C0F (#3F6212 on the tint) | #BE185D everywhere | canvas 5.62, card 6.04, selected 4.79 |
| selected | rgba(163,230,53,.18) | rgba(244,114,182,.18) | text 14.71, textSoft 7.79; textMuted 3.96, so #3F4541 on it as in lime |
| selectedLine | #84CC16 | #EC4899 | 3.53 on white |
| fat | #EC4899 | #8B5CF6 (violet) | graphic 4.23 on white, 3.94 on canvas |
| fatInk (fat number, "Bırak" pill text) | #BE185D | #6D28D9 | card 7.10, canvas 6.61, on its 14 % tint 5.97 |
| fat tint (pill) | rgba(236,72,153,.14) | rgba(139,92,246,.14) | |

Why violet for fat: teal reads as "good" next to a pink accent; violet is apart from blue in hue
(258 vs 217) and from amber, and passes 3:1 as a bar. The "Bırak" pill follows fat as it does in
the lime look. Generated twins: `python3 design/tools/to_pink.py` (boards 158 to 165).
