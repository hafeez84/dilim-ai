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
