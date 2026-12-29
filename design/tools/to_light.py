"""Move the boards from the dark palette to the light one (D144, build-state/light-palette.md).

  python3 design/tools/to_light.py           # convert design/screens/*.html in place, then check contrast
  python3 design/tools/to_light.py --check   # only the contrast check (WCAG AA) on every board

The mapping depends on where a colour sits: lime stays a fill but becomes accentInk as text or a thin
icon; light text becomes dark text unless its background stays dark (a black button, the camera).
A card loses its 1px border for Cal AI's soft shadow unless it sits on another white surface.
Running it on boards that are already light changes nothing.
"""
import pathlib, re, sys

SCREENS = pathlib.Path(__file__).parent.parent / "screens"
# Boards that are a camera view: dark everywhere (a camera is dark on every phone).
CAMERA = {"Tarama2", "Barkod", "EtiketModu", "BarkodBilinmiyor"}

INK, CANVAS, WHITE, ACCENT_INK, LIME_LINE = "#111412", "#F6F7F5", "#FFFFFF", "#4D7C0F", "#84CC16"
SHADOW = "box-shadow: 0 1px 3px rgba(17, 20, 18, 0.06)"
SCRIM = f"linear-gradient(rgba(17, 20, 18, 0.4), rgba(17, 20, 18, 0.4)), {CANVAS}"
LIGHT_TEXT = {"#F4F5F4": INK, "#E5E8E6": "#2A2F2C", "#D4D8D6": "#3F4541", "#C5CAC8": "#3F4541",
              "#9CA3A0": "#6B716D", "#7B8380": "#6B716D", "#6B7370": "#6B716D", "#6B7471": "#6B716D"}
MACRO = {"#60A5FA": ("#3B82F6", "#1D4ED8"), "#FBBF24": ("#F59E0B", "#B45309"), "#F472B6": ("#EC4899", "#BE185D")}
# The season date lines one step darker than light-palette.md says: its #DB2777, #CA8A04, #EA580C and #0284C7
# give 4.3, 2.7, 3.3 and 3.8 on the canvas, under AA's 4.5 for 12px text.
SEASON = {"#F9A8D4": "#BE185D", "#FDE047": "#A16207", "#FB923C": "#C2410C", "#BAE6FD": "#0369A1",
          "#E0F2FE": "#0369A1", "#93C5FD": "#0369A1"}
# Where a text colour misses AA on a tinted ground (a selected row, a chip), the next darker token.
STRONGER = {"#6B716D": "#3F4541", ACCENT_INK: "#3F6212", "#B45309": "#92400E"}
TINT = {"163, 230, 53": "163, 230, 53", "96, 165, 250": "59, 130, 246", "251, 191, 36": "245, 158, 11",
        "244, 114, 182": "236, 72, 153"}
SEASON_LINE = {"186, 230, 253": "2, 132, 199", "253, 224, 71": "202, 138, 4", "251, 146, 60": "234, 88, 12",
               "249, 168, 212": "219, 39, 119", "96, 165, 250": "2, 132, 199", "251, 191, 36": "202, 138, 4",
               "163, 230, 53": "132, 204, 22"}
DARK_KEEP = {"#050605", "#070908", INK, "#0F1110"}  # backgrounds that stay dark after the move


def rgb(c):
    c = c.strip()
    if c.startswith("#"):
        return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)), 1.0
    m = re.match(r"rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)", c)
    if not m:
        return None
    return tuple(float(m.group(i)) for i in (1, 2, 3)), float(m.group(4) or 1)


def over(top, bottom):
    (t, a), (b, _) = rgb(top), rgb(bottom)
    mixed = tuple(round(a * x + (1 - a) * y) for x, y in zip(t, b))
    return "#%02X%02X%02X" % mixed


def lum(c):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = rgb(c)[0]
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def is_dark(c):
    return c is not None and lum(c) < 0.18


def prop(style, name):
    m = re.search(rf"(?:^|;)\s*{name}:\s*([^;]+)", style)
    return m.group(1).strip() if m else None


def solid_bg(value):
    """The colour a background value paints, or None when it paints nothing we can read."""
    if not value:
        return None
    m = re.search(r"#[0-9A-Fa-f]{6}|rgba?\([^)]*\)", value)
    if not m:
        return None
    if "gradient" in value:  # the scrim: tint over a solid colour
        cols = re.findall(r"#[0-9A-Fa-f]{6}|rgba?\([^)]*\)", value)
        return over(cols[0], cols[-1]) if len(cols) > 1 and rgb(cols[-1])[1] == 1 else None
    return m.group(0).upper() if m.group(0).startswith("#") else m.group(0)


def new_text(old, bg_dark, bg_lime):
    o = old.upper()
    if bg_dark:  # a black button or a photo: colours made for a dark ground stay
        return WHITE if o == "#0F1110" else old
    if o in LIGHT_TEXT:
        return LIGHT_TEXT[o]
    if o == "#0F1110":
        return INK
    if o == "#A3E635":
        return INK if bg_lime else ACCENT_INK
    if o in MACRO:
        return MACRO[o][1]
    if o in SEASON:
        return SEASON[o]
    if o == "#4B5350":
        return "#6B716D"
    return old


def convert_tag(tag, parent_bg, parent_card):
    """Return (new tag text, this element's new background or None, whether it is a white surface)."""
    m = re.search(r'style="([^"]*)"', tag)
    style = m.group(1) if m else ""
    old_bg = solid_bg(prop(style, "background"))
    fg = prop(style, "color")
    new_bg = None
    card = False
    s = style
    if old_bg:
        ob = old_bg.upper()
        if ob == "#0F1110":
            new_bg = INK if parent_bg in ("#A3E635",) else CANVAS
        elif ob == "#181D1B":
            new_bg, card = WHITE, True
        elif ob == "#F4F5F4":
            new_bg = INK if (fg or "").upper() == "#0F1110" else WHITE
        elif ob == "#2A302D":
            new_bg = "#E6E8E4"
        elif ob == "#4B5350":
            new_bg = "#C9CDC8"
        elif ob == "#232A27":
            new_bg, card = WHITE, True
        elif ob == "#070908":
            new_bg = SCRIM
        elif ob in MACRO:
            new_bg = MACRO[ob][0]
        elif ob.startswith("RGBA") or ob.startswith("rgba"):
            pass
        if new_bg:
            s = re.sub(r"(background:\s*)[^;]+", lambda mm: mm.group(1) + new_bg, s, count=1)
        if ob == "#070908":
            new_bg = over("rgba(17, 20, 18, 0.4)", CANVAS)
    # rgba tints: lime selection a little stronger, macro tints in the darker hues at 14 %
    def tint(mm):
        key, a = mm.group(1), float(mm.group(2))
        if key == "7, 9, 8":
            return f"rgba(17, 20, 18, {mm.group(2)})"
        if key == "15, 17, 16":
            return "rgba(246, 247, 245, 0)"
        if key not in TINT:
            return mm.group(0)
        if key == "163, 230, 53":
            na = 0.18 if a >= 0.1 else 0.12
        else:
            na = 0.14
        return f"rgba({TINT[key]}, {na:g})"

    def border_tint(mm):
        key = mm.group(2)
        return f"{mm.group(1)}rgba({SEASON_LINE.get(key, key)}, 0.3)"
    s = re.sub(r"(border(?:-[a-z]+)?:\s*[^;#]*?)rgba\((\d+, \d+, \d+), 0\.(?:35|4)\)", border_tint, s)
    s = re.sub(r"rgba\((\d+, \d+, \d+), ([\d.]+)\)", tint, s)
    s = s.replace("#0F1110 40%)", f"{CANVAS} 40%)")
    own = solid_bg(prop(s, "background"))
    eff_bg = new_bg or (over(own, parent_bg) if own and rgb(own)[1] < 1 else own) or parent_bg
    dark = is_dark(eff_bg) if eff_bg else False
    lime = (eff_bg or "").upper() == "#A3E635"
    # borders
    if card and re.search(r"border:\s*1px solid #2A302D", s):
        if parent_card:
            s = s.replace("#2A302D", "#E6E8E4")
        else:
            s = re.sub(r"border:\s*1px solid #2A302D", "border: 0", s)
            if "box-shadow" not in s:
                s += "; " + SHADOW
    s = re.sub(r"#2A302D|#3A423F", "#E6E8E4", s)
    s = s.replace("#4B5350", "#C9CDC8") if "border" in s else s
    s = re.sub(r"(border(?:-[a-z]+)?:\s*[\d.]+px (?:solid|dashed) )#A3E635", rf"\g<1>{LIME_LINE}", s)
    s = s.replace("0 0 0 1px #A3E635", f"0 0 0 1px {LIME_LINE}")
    s = s.replace("0 24px 60px rgba(163, 230, 53, 0.12)", "0 24px 60px rgba(17, 20, 18, 0.12)")
    s = s.replace("color-scheme: dark", "color-scheme: light")
    s = re.sub(r"(border:\s*\d+px solid )#0F1110", rf"\g<1>{WHITE}", s)  # a ring cut out of the canvas
    s = s.replace("dashed #9CA3A0", "dashed #6B716D")
    if fg:
        def text(mm):
            c = new_text(mm.group(2).strip(), dark, lime)
            if c in STRONGER and eff_bg and rgb(eff_bg)[1] == 1 and ratio(c, eff_bg) < 4.5:
                c = STRONGER[c]
            return mm.group(1) + c
        s = re.sub(r"((?:^|;)\s*color:\s*)([^;]+)", text, s, count=1)
    out = tag.replace(f'style="{style}"', f'style="{s}"') if m else tag

    # SVG paint attributes
    def paint(mm):
        attr, col = mm.group(1), mm.group(2)
        c = col.upper()
        if dark:
            return mm.group(0)
        if c == "#A3E635":
            if attr == "stroke":
                w = re.search(r'stroke-width="([\d.]+)"', out)
                thin = (float(w.group(1)) if w else 1) < 3
                return f'{attr}="{ACCENT_INK if thin and not lime else (INK if lime else col)}"'
            return f'{attr}="{INK if lime else col}"'
        if c == "#0F1110" and attr == "fill" and 'stroke="' in out:  # a dot drawn as a hole in the line
            return f'fill="{WHITE}"'
        new = {"#0F1110": INK, "#F4F5F4": INK, "#9CA3A0": "#6B716D", "#4B5350": "#C9CDC8", "#2A302D": "#E6E8E4",
               "#181D1B": WHITE, "#6B7370": "#C9CDC8", "#6B7471": "#C9CDC8", "#E0F2FE": "#7DD3FC", "#BAE6FD": "#7DD3FC",
               "#93C5FD": "#60A5FA", "#FDE047": "#EAB308", "#F9A8D4": "#F472B6"}.get(c)
        if c in MACRO:
            new = MACRO[c][0]
        return f'{attr}="{new}"' if new else mm.group(0)
    out = re.sub(r'\b(fill|stroke|stop-color)="(#[0-9A-Fa-f]{6})"', paint, out)
    out = out.replace('fill="rgba(163, 230, 53, 0.12)"', 'fill="rgba(163, 230, 53, 0.18)"')
    return out, (eff_bg if (new_bg or eff_bg != parent_bg) else None), card


VOID = {"meta", "link", "br", "img", "input", "hr", "source", "path", "circle", "rect", "line", "polyline",
        "polygon", "ellipse", "stop", "use"}
TAG = re.compile(r"<(/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>")


def walk(html, convert=True):
    """Convert the body (or only read it) and collect (text, colour, background, size, weight) for each text run."""
    head, body = html.split("<body>", 1)
    stack = [("body", CANVAS, False, None, 16, 400)]
    parts, runs, pos = [], [], 0
    is_mark = 0
    for m in TAG.finditer(body):
        text = body[pos:m.start()]
        parts.append(text)
        if text.strip() and not text.strip().startswith("<!--") and stack[-1][0] not in ("style", "script", "svg"):
            _, bg, _, fg, size, weight = stack[-1]
            runs.append((text.strip()[:30], fg, bg, size, weight))
        pos = m.end()
        closing, name, rest = m.group(1), m.group(2).lower(), m.group(3)
        tag = m.group(0)
        if closing:
            while len(stack) > 1:
                if stack.pop()[0] == name:
                    break
            if name == "svg" and is_mark:
                is_mark -= 1
            parts.append(tag)
            continue
        parent = stack[-1]
        if name == "svg" and ("slice of an apple" in tag or 'd="M24 13C20 8.5' in body[m.end():m.end() + 60]):
            is_mark += 1
        if convert and not is_mark:
            new_tag, bg, card = convert_tag(tag, parent[1], parent[2])
        elif convert and is_mark:
            new_tag, bg, card = tag.replace('fill="#0F1110"', f'fill="{INK}"').replace('stroke="#0F1110"', f'stroke="{INK}"'), None, False
        else:
            new_tag, card = tag, False
            st = re.search(r'style="([^"]*)"', tag)
            b = solid_bg(prop(st.group(1), "background")) if st else None
            bg = (over(b, parent[1]) if b and rgb(b)[1] < 1 else b) if b else None
            card = bool(b and b.upper() == WHITE)
        parts.append(new_tag)
        st = re.search(r'style="([^"]*)"', new_tag)
        style = st.group(1) if st else ""
        fg = prop(style, "color")
        fg = fg if fg and fg.startswith(("#", "rgb")) else parent[3]
        size = prop(style, "font-size")
        size = float(size[:-2]) if size and size.endswith("px") else parent[4]
        weight = prop(style, "font-weight")
        weight = int(weight) if weight and weight.isdigit() else (700 if name in ("h1", "h2", "h3", "b", "strong") else parent[5])
        if not (rest.rstrip().endswith("/") or name in VOID):
            stack.append((name, bg or parent[1], card or (parent[2] and not bg), fg, size, weight))
    parts.append(body[pos:])
    return head + "<body>" + "".join(parts), runs


def check(path):
    html = path.read_text()
    root_fg = prop(re.search(r'<body>\s*<div style="([^"]*)"', html).group(1), "color") or INK
    _, runs = walk(html, convert=False)
    bad = []
    for text, fg, bg, size, weight in runs:
        fg = fg or root_fg
        if not fg.startswith("#") or not bg:
            continue
        need = 3.0 if size >= 18 or (size >= 14 and weight >= 700) else 4.5
        r = ratio(fg, bg if rgb(bg)[1] == 1 else over(bg, CANVAS))
        if r < need:
            bad.append(f"{path.stem}: {fg} on {bg} = {r:.2f} (needs {need}) '{text}'")
    return bad, {(fg or root_fg, bg) for _, fg, bg, _, _ in runs if bg}


def main():
    files = sorted(SCREENS.glob("*.html"))
    if "--check" not in sys.argv:
        for p in files:
            if p.stem in CAMERA or p.stem == "Marka":
                continue
            p.write_text(walk(p.read_text())[0])
    problems, pairs = [], set()
    for p in files:
        if p.stem in CAMERA:
            continue
        b, prs = check(p)
        problems += b
        pairs |= prs
    for fg, bg in sorted(pairs):
        if fg.startswith("#") and rgb(bg)[1] == 1:
            print(f"  {fg} on {bg}: {ratio(fg, bg):.2f}")
    print("\n".join(problems))
    print(f"{len(problems)} contrast problems on {len(files) - len(CAMERA)} boards (camera boards skipped: {', '.join(sorted(CAMERA))})")


if __name__ == "__main__":
    main()
