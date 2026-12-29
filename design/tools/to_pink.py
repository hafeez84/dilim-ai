"""Draw the pink twins of the light boards (D148, build-state/light-palette.md, section "Pink look").

  python3 design/tools/to_pink.py   # write design/screens/<Board>Pembe.html from <Board>.html, then check contrast

Lime becomes pink; the fat macro, pink in the lime look, becomes violet first so the two never mean the
same. The apple-slice mark keeps its colours. Canvas, cards, lines and text stay as they are.
The twins are generated, then BY_HAND fixes what a colour swap cannot (board 02 shows "Kadın" chosen).
"""
import pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from to_light import check  # noqa: E402  (the same WCAG AA check the light boards pass)

SCREENS = pathlib.Path(__file__).parent.parent / "screens"
TWINS = ["Bugun2", "Cinsiyet", "Plan", "PlanHazir", "Oneri2", "Menu", "Ilerleme", "Deneme"]
# One pass, so a colour that is the target of one swap is never swapped again.
SWAP = {
    "#EC4899": "#8B5CF6", "#BE185D": "#6D28D9", "236, 72, 153": "139, 92, 246",  # fat: pink -> violet
    "#A3E635": "#F472B6", "#4D7C0F": "#BE185D", "#3F6212": "#BE185D", "#84CC16": "#EC4899",  # accent
    "163, 230, 53": "244, 114, 182", "132, 204, 22": "236, 72, 153",
}
PATTERN = re.compile("|".join(re.escape(k) for k in SWAP), re.I)
MARK = re.compile(r"<svg[^>]*>(?:(?!</svg>).)*?M24 13C20 8\.5.*?</svg>", re.S)


def pink(html):
    marks = MARK.findall(html)
    html = MARK.sub("\0", html)
    html = PATTERN.sub(lambda m: SWAP[m.group(0).upper() if m.group(0).startswith("#") else m.group(0)], html)
    for mark in marks:
        html = html.replace("\0", mark, 1)
    return html


def kadin(html):
    """Board 02 right after the choice: the selected look moves from Erkek to Kadın."""
    buttons = re.findall(r'<button type="button" class="rise".*?</button>', html, re.S)
    erkek, kadin_ = buttons[0], buttons[1]
    sel_style = re.search(r'border: 1\.5px solid #EC4899; background: rgba\(244, 114, 182, 0\.18\)', erkek).group(0)
    plain_style = "border: 0; background: #FFFFFF"
    shadow = "; box-shadow: 0 1px 3px rgba(17, 20, 18, 0.06)"
    tick = re.search(r'<span style="display: flex; align-items: center; justify-content: center; width: 22px.*?</span>', erkek, re.S).group(0)
    ring = '<span style="width: 22px; height: 22px; box-sizing: border-box; flex-shrink: 0; border: 1.5px solid #C9CDC8; border-radius: 999px"></span>'
    new_e = (erkek.replace('aria-pressed="true"', 'aria-pressed="false"').replace(sel_style, plain_style)
             .replace('cursor: pointer">', f'cursor: pointer{shadow}">', 1).replace("color: #BE185D", "color: #111412")
             .replace("font-weight: 600\">Erkek", "font-weight: 500\">Erkek").replace(tick, ring))
    new_k = (kadin_.replace('aria-pressed="false"', 'aria-pressed="true"').replace(plain_style, sel_style)
             .replace(shadow, "").replace("background: #F6F7F5; color: #111412", "background: #F6F7F5; color: #BE185D")
             .replace("font-weight: 500\">Kadın", "font-weight: 600\">Kadın").replace(ring, tick))
    return html.replace(erkek, new_e).replace(kadin_, new_k)


BY_HAND = {"Cinsiyet": kadin}


def main():
    problems = []
    for name in TWINS:
        html = pink((SCREENS / f"{name}.html").read_text())
        html = re.sub(r"<title>[^<]*</title>", lambda m: m.group(0).replace(" · Dilim AI", " (pink) · Dilim AI"), html)
        html = BY_HAND.get(name, lambda h: h)(html)
        out = SCREENS / f"{name}Pembe.html"
        out.write_text(html)
        problems += check(out)[0]
    print("\n".join(problems))
    print(f"{len(problems)} contrast problems on {len(TWINS)} pink boards")


if __name__ == "__main__":
    main()
