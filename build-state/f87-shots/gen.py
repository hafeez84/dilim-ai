# Writes the onboarding boards of package f87 (D141) into design/screens/. Run from the project root.
import pathlib, re, subprocess

OUT = pathlib.Path("design/screens")
LIME, CANVAS, CARD, LINE, TEXT, MUTED = "#A3E635", "#0F1110", "#181D1B", "#2A302D", "#F4F5F4", "#9CA3A0"


def head_of(name):
    return subprocess.run(["git", "show", f"HEAD:design/screens/{name}.html"], capture_output=True, text=True, check=True).stdout


# ---------- icons: 24x24, stroke 2, round caps, the style of mobile/src/components/Icon.tsx ----------
I = {
    "male": "M4 15a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12.6 11.4L19 5M14.5 5H19v4.5",
    "female": "M7 9a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 14v7M9 18h6",
    "person": "M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5 21a7 7 0 0 1 14 0",
    "bars1": "M5 20v-5",
    "bars2": "M5 20v-5M12 20v-9",
    "bars3": "M5 20v-5M12 20v-9M19 20V5",
    "image": "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 16l5-5 4 4 2-2 5 5M15 8.5h.01",
    "music": "M9 18V5l10-2v13M6 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M16 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
    "play": "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4.5-2.5z",
    "search": "M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M20 20l-4.5-4.5",
    "store": "M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2",
    "people": "M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20a6 6 0 0 1 12 0M15 5.2a3 3 0 0 1 0 5.6M17 14.3a6 6 0 0 1 5 5.7",
    "tv": "M4 7h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 3l4 4 4-4",
    "dots": "M5 12h.01M12 12h.01M19 12h.01",
    "thumbUp": "M7 11v9H4v-9zM7 11l4-7c1.4 0 2.4 1.1 2.1 2.5L12.6 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7",
    "thumbDown": "M7 13V4H4v9zM7 13l4 7c1.4 0 2.4-1.1 2.1-2.5L12.6 14H18a2 2 0 0 0 2-2.3l-1.2-6A2 2 0 0 0 16.8 4H7",
    "down": "M12 5v14M6 13l6 6 6-6",
    "minus": "M5 12h14",
    "up": "M12 19V5M6 11l6-6 6 6",
    "drop": "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z",
    "pulse": "M3 12h4l2-5 4 10 2-5h6",
    "heart": "M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7C19.5 15.9 12 20.5 12 20.5z",
    "pill": "M10.5 20.5l-7-7a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7zM7 10l7 7",
    "baby": "M10 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 21v-4c-1.5-1-2-2.5-2-4a5 5 0 0 1 9-3M16 10a3 3 0 0 1 0 6M9 21h6",
    "bowl": "M3 11h18a9 9 0 0 1-18 0zM8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3",
    "checkCircle": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 12.5l2.5 2.5 4.5-5",
    "calendar": "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4",
    "forkKnife": "M5 3v5a2 2 0 0 0 4 0V3M7 10v11M17 21V3c-2.2 1.5-3 4.5-3 9h3",
    "cake": "M4 21h16M5 21v-8h14v8M5 16.5c2.3 1.6 4.7 1.6 7 0s4.7-1.6 7 0M9 13v-3M15 13v-3M9 6.5v.5M15 6.5v.5",
    "pot": "M3 10h18M5 10v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8M9 6c0-1.2 1-1.2 1-2.5M14 6c0-1.2 1-1.2 1-2.5",
    "drumstick": "M14.5 3a6.5 6.5 0 0 1 0 13c-1.6 0-3-.6-4-1.4L7.6 17.5a2 2 0 1 1-2.6 2.6 2 2 0 1 1-1.4-3.4L6.5 14a6.5 6.5 0 0 1 8-11z",
    "steak": "M4 13c0-5 5-9 11-9 3.5 0 5 2 5 5 0 6-6 11-12 11-2.5 0-4-2.5-4-7zM13.5 10.5a1.5 1.5 0 1 0 0.01 0",
    "fish": "M3 12c3.5-5 10-6 14 0-4 6-10.5 5-14 0zM17 12l4-3.5v7zM8.5 11.5h.01",
    "wheat": "M12 21V9M12 9c-2.2-1-3.2-3-3-6 2.2 1 3.2 3 3 6zm0 0c2.2-1 3.2-3 3-6-2.2 1-3.2 3-3 6zM12 14c-2-2-4.2-2.2-6-1.6 1 2 3.5 2.6 6 1.6zm0 0c2-2 4.2-2.2 6-1.6-1 2-3.5 2.6-6 1.6zM12 18.5c-2-2-4.2-2.2-6-1.6 1 2 3.5 2.6 6 1.6zm0 0c2-2 4.2-2.2 6-1.6-1 2-3.5 2.6-6 1.6z",
    "milk": "M9 3h6M10 3v3L8 9.5V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9.5L14 6V3M8 13h8",
    "nut": "M5 10h14c0 5.5-3 10-7 10s-7-4.5-7-10zM5 10c0-3 3-4.5 7-4.5s7 1.5 7 4.5M12 5.5V3",
    "leaf": "M5 19C5 10 11 5 20 4c0 9-5 15-15 15zM5 19l8-8",
    "sun": "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4",
    "clock": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2",
    "smile": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8.5 14.5c2 2 5 2 7 0M9 9.5h.01M15 9.5h.01",
    "walk": "M12 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M13 8l-2 6 3 3v4M11 14l-2.5 7M12.5 9l3 2.5 3-.5M12.5 9L9 11l-1 3",
    "run": "M15 4.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M14 8l-3 4.5 4 3-1 5.5M11 12.5l-1.5 3H5M14 8l3.5 3 3.5-1M14 8l-4.5.5L7 11",
    "turtle": "M4 16a8 7 0 0 1 16 0zM20 14.5h.5a1.5 1.5 0 0 0 0-3H19M7 16v2.5M17 16v2.5M9 12l3-3 3 3",
    "dumbbell": "M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10",
    "lock": "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    "flame": "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z",
    "camera": "M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0",
    "pencil": "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
    "check": "M5 12l5 5 9-10",
    "chart": "M4 20V4M4 20h16M8 16l4-5 3 3 5-7",
    "trophy": "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9.5 20l.5-3h4l.5 3",
    "bell": "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
}


def icon(name, size=22, color="currentColor", width=2):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{width}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{I[name]}"/></svg>')


MARK_EYES = ('<path d="M24 13C20 8.5 8.5 9 7 20.5C5.6 31.5 13 44 19.2 44C21.6 44 22.4 43 24 43C25.6 43 26.4 44 28.8 44C35 44 42.4 31.5 41 20.5C39.5 9 28 8.5 24 13Z" fill="#A3E635"/>'
             '<path d="M24 17.5C21 14 12.5 14.2 11.3 22C10.2 29.8 15.6 39.5 19.8 39.5C21.6 39.5 22.6 38.7 24 38.7C25.4 38.7 26.4 39.5 28.2 39.5C32.4 39.5 37.8 29.8 36.7 22C35.5 14.2 27 14 24 17.5Z" fill="#F4F5F4"/>')
EYES = ('<path d="M21.2 24C19.4 26.4 19.6 29.4 21.4 30.4C22.6 28.6 22.6 26 21.2 24Z" fill="#0F1110"/><path d="M26.8 24C28.6 26.4 28.4 29.4 26.6 30.4C25.4 28.6 25.4 26 26.8 24Z" fill="#0F1110"/>'
        '<path d="M21.4 33.4C22.8 34.9 25.2 34.9 26.6 33.4" stroke="#0F1110" stroke-width="1.6" stroke-linecap="round"/>')
HAPPY = ('<path d="M18.8 28.2C19.6 25.8 21.8 25.8 22.6 28.2M25.4 28.2C26.2 25.8 28.4 25.8 29.2 28.2" stroke="#0F1110" stroke-width="1.6" stroke-linecap="round"/>'
         '<path d="M20.8 32.8C22.4 35.8 25.6 35.8 27.2 32.8" stroke="#0F1110" stroke-width="1.6" stroke-linecap="round"/>')
STEM = '<path d="M24 12.5C24 9 25 6.5 27.5 4.5" stroke="#A3E635" stroke-width="2.4" stroke-linecap="round"/>'


def mascot(size, happy=False, style=""):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 48 48" fill="none" aria-hidden="true" style="{style}">'
            f'{MARK_EYES}{HAPPY if happy else EYES}{STEM}</svg>')


# ---------- shared styles and motion ----------
STYLE = """<style>
/* Motion used on the onboarding boards (D141); the comment at the top of each board says which parts move. */
@property --n { syntax: '<integer>'; inherits: false; initial-value: 0; }
@keyframes bar { from { width: var(--from); } }
@keyframes rise { from { opacity: 0; transform: translateY(14px); } }
@keyframes fade { from { opacity: 0; } }
@keyframes draw { from { stroke-dashoffset: 1; } }
@keyframes pop { from { opacity: 0; transform: scale(0.3); } }
@keyframes grow { from { transform: scaleY(0); } }
@keyframes slide { from { transform: translateX(var(--dx)); } }
@keyframes count { from { --n: 0; } to { --n: var(--to); } }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes dim { from { opacity: 0.4; } }
.rise { animation: rise 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.draw { stroke-dasharray: 1; animation: draw 1.2s cubic-bezier(0.4, 0, 0.2, 1) 0.2s both; }
.pop { transform-box: fill-box; transform-origin: center; animation: pop 0.3s cubic-bezier(0.2, 0.8, 0.2, 1.4) 1.4s both; }
.count { counter-reset: n var(--n); animation: count 1s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both; }
.count::before { content: counter(n); }
</style>"""

ROOT = ("width: 390px; height: 844px; box-sizing: border-box; padding: {pad}; display: flex; flex-direction: column; "
        "justify-content: space-between; background: #0F1110; color: #F4F5F4; font-family: 'Inter', Arial, sans-serif{extra}")


def page(no, title, motion, body, pad="16px 20px 24px", extra=""):
    return f"""<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{no} {title} · Dilim AI</title>
<link rel="stylesheet" href="../base.css">
<!-- Motion (D141), for the app to match:
{motion}
-->
{STYLE}
</head>
<body>
<div style="{ROOT.format(pad=pad, extra=extra)}">
{body}
</div>
</body>
</html>
"""


BAR_MOTION = "- Progress bar: the lime fill grows from the previous step's share ({frm}%) to this step's ({to}%), 400 ms, ease-out (cubic-bezier(0.2, 0.8, 0.2, 1)); the small mark rides on its end."
ROWS_MOTION = "- Option rows: fade in and rise 14 px, 350 ms ease-out, each 60 ms after the one above. Tapping a row moves the lime border and the check to it in 150 ms; Devam et stays at the bottom."


def header(back, to, frm, mark=True):
    m = mascot(28, style="position: absolute; right: -14px; top: -13px") if mark else ""
    return f"""<div style="display: flex; align-items: center; gap: 14px">
<a href="{back}.html" aria-label="Geri" style="display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex-shrink: 0; box-sizing: border-box; border: 1px solid #2A302D; border-radius: 999px; background: #181D1B; color: #F4F5F4; text-decoration: none">
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
</a>
<div style="flex-grow: 1; height: 4px; border-radius: 999px; background: #2A302D"><div style="position: relative; width: {to}%; height: 4px; border-radius: 999px; background: #A3E635; --from: {frm}%; animation: bar 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both">{m}</div></div>
</div>"""


def titles(h1, p=None, center=False, size=28):
    align = "; text-align: center" if center else ""
    sub = f'\n<p style="margin: 0; font-size: 15px; line-height: 1.45; font-weight: 400; color: #9CA3A0{align}">{p}</p>' if p else ""
    return f"""<div style="display: flex; flex-direction: column; gap: 8px">
<h1 style="margin: 0; font-size: {size}px; line-height: 1.15; font-weight: 700; letter-spacing: -0.02em{align}">{h1}</h1>{sub}
</div>"""


def top(back, to, frm, h1, p=None, gap=24):
    return f'<div style="display: flex; flex-direction: column; gap: {gap}px">\n{header(back, to, frm)}\n{titles(h1, p)}\n</div>'


def button(href, label, secondary=None):
    main = (f'<a href="{href}.html" style="display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 16px; '
            f'background: #A3E635; color: #0F1110; font-size: 16px; font-weight: 600; text-decoration: none">{label}</a>')
    if not secondary:
        return main
    href2, label2 = secondary
    return (f'<div style="display: flex; flex-direction: column; gap: 8px">\n{main}\n'
            f'<a href="{href2}.html" style="display: flex; align-items: center; justify-content: center; height: 44px; color: #F4F5F4; font-size: 15px; font-weight: 500; text-decoration: none">{label2}</a>\n</div>')


CHECK_ON = ('<span style="display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; flex-shrink: 0; border-radius: {r}; background: #A3E635">'
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0F1110" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></span>')
CHECK_OFF = '<span style="width: 22px; height: 22px; box-sizing: border-box; flex-shrink: 0; border: 1.5px solid #4B5350; border-radius: {r}"></span>'


def option(ic, title, sub=None, on=False, multi=False, i=0, h=60):
    r = "7px" if multi else "999px"
    border = "border: 1.5px solid #A3E635; background: rgba(163, 230, 53, 0.1)" if on else "border: 1px solid #2A302D; background: #181D1B"
    icol = "#A3E635" if on else "#F4F5F4"
    text = (f'<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-size: 16px; line-height: 1.3; font-weight: {600 if on else 500}">{title}</span>'
            + (f'<span style="font-size: 13px; line-height: 1.35; font-weight: 400; color: #9CA3A0">{sub}</span>' if sub else "") + "</span>")
    return (f'<button type="button" class="rise" aria-pressed="{"true" if on else "false"}" style="animation-delay: {i * 60}ms; display: flex; align-items: center; gap: 14px; '
            f'min-height: {h}px; padding: 8px 16px 8px 10px; {border}; border-radius: 16px; color: #F4F5F4; font-family: inherit; text-align: left; cursor: pointer">\n'
            f'<span style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: #0F1110; color: {icol}">{icon(ic, 20)}</span>\n'
            f'{text}\n{(CHECK_ON if on else CHECK_OFF).format(r=r)}\n</button>')


def options(items, multi=False, gap=10, h=60):
    rows = [option(ic, t, s, on, multi, i, h) for i, (ic, t, s, on) in enumerate(items)]
    return f'<div style="display: flex; flex-direction: column; gap: {gap}px">\n' + "\n".join(rows) + "\n</div>"


def question(f):
    """A board with header, titles, a body in the middle and one bottom button."""
    return f"{top(f['back'], f['to'], f['frm'], f['h1'], f.get('p'))}\n{f['mid']}\n{f['btn']}"


boards = {}

# ---------- the flow: (file, back, next, bar %) ----------
FLOW = ["Main", "Cinsiyet", "Spor", "Dogum", "Kaynak", "DigerUygulama", "AraTakip", "Boy", "Kilo", "Uzman", "Hedef", "HedefKilo",
        "SaglikDurumu", "AraPlan", "Plan", "AraKolay", "Engel", "Beslenme", "Amac", "Ogunler", "AraPotansiyel", "Tesekkur",
        "YakilanKalori", "Saglik", "Bildirim", "DavetKodu", "HazirHepsi", "Hazirlaniyor", "PlanHazir", "Hesap"]
BARRED = [f for f in FLOW if f not in ("Main", "Hazirlaniyor", "PlanHazir")]
PCT = {f: round((k + 1) / (len(BARRED) + 1) * 100) for k, f in enumerate(BARRED)}


def nav(f):
    i = FLOW.index(f)
    prev = BARRED[BARRED.index(f) - 1] if f in BARRED and BARRED.index(f) > 0 else None
    return dict(back=FLOW[i - 1], next=FLOW[i + 1] if i + 1 < len(FLOW) else None, to=PCT.get(f), frm=PCT.get(prev, 0))


def q(no, f, title, h1, p, mid, label="Devam et", extra_motion="", rows=True, nxt=None, secondary=None):
    n = nav(f)
    motion = BAR_MOTION.format(frm=n["frm"], to=n["to"]) + ("\n" + ROWS_MOTION if rows else "") + (("\n" + extra_motion) if extra_motion else "")
    body = question(dict(back=n["back"], to=n["to"], frm=n["frm"], h1=h1, p=p, mid=mid,
                         btn=button(nxt or n["next"], label, secondary)))
    boards[f] = page(no, title, motion, body)


# ---------- 01 Welcome ----------
mini = """<div class="rise" style="position: relative; align-self: center; width: 232px; height: 420px; box-sizing: border-box; padding: 9px; border: 1px solid #2A302D; border-radius: 40px; background: #050605; box-shadow: 0 24px 60px rgba(163, 230, 53, 0.08)">
<div style="position: relative; width: 214px; height: 402px; overflow: hidden; border-radius: 32px; background: #0F1110">
<iframe src="Bugun2.html" title="Bugün ekranı" tabindex="-1" style="width: 390px; height: 708px; margin-top: 14px; border: 0; display: block; transform: scale(0.5487); transform-origin: 0 0; pointer-events: none"></iframe>
<div style="position: absolute; top: 7px; left: 50%; width: 62px; height: 18px; margin-left: -31px; border-radius: 999px; background: #050605"></div>
</div>
</div>"""
boards["Main"] = page("01", "Welcome", """- Phone frame: fades in and rises 14 px, 350 ms ease-out. Inside it is the Today screen (board 21) as a still picture.
- Nothing else moves. Başla opens board 02; "Giriş yap" opens board 70; the language pill opens board 60.""", f"""<div style="display: flex; align-items: center; justify-content: space-between">
<div style="display: flex; align-items: center; gap: 8px; font-size: 18px; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em">{mascot(24).replace('style=""', '')}Dilim AI</div>
<a href="Dil.html" aria-label="Dil: Türkçe" style="display: flex; align-items: center; height: 32px; padding: 0 12px; box-sizing: border-box; border: 1px solid #2A302D; border-radius: 999px; background: #181D1B; color: #F4F5F4; font-size: 13px; font-weight: 600; text-decoration: none">TR</a>
</div>
{mini}
<div style="display: flex; flex-direction: column; gap: 14px">
<h1 style="margin: 0; font-size: 32px; line-height: 1.12; font-weight: 700; letter-spacing: -0.03em; text-align: center">Sana özel<br><span style="color: #A3E635">yapay zekâ diyetisyen</span></h1>
<p style="margin: 0; font-size: 12px; line-height: 1.5; font-weight: 400; color: #D4D8D6; text-align: center">17 soru, yaklaşık 3 dakika. İlk tabak önerin ücretsiz. Devamı [DENEME SÜRESİ] gün ücretsiz, sonra yılda 849,99 TL. 30 gün sonuç garantisi.</p>
<a href="Cinsiyet.html" style="display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 16px; background: #A3E635; color: #0F1110; font-size: 16px; font-weight: 600; text-decoration: none">Başla</a>
<p style="margin: 0; font-size: 15px; line-height: 1.4; font-weight: 400; color: #9CA3A0; text-align: center">Hesabın var mı? <a href="Giris.html" style="color: #F4F5F4; font-weight: 600; text-decoration: none">Giriş yap</a></p>
<p style="margin: 0; font-size: 11px; line-height: 1.5; font-weight: 400; color: #7B8380; text-align: center">Dilim AI tıbbi tavsiye yerine geçmez. Bir sağlık sorunun varsa önce hekimine danış.</p>
</div>""", pad="20px 20px 20px")

# ---------- questions with option rows ----------
q("02", "Cinsiyet", "Sex", "Cinsiyetin nedir?", "Günlük kalori ihtiyacını hesaplamak için kullanırız.",
  options([("male", "Erkek", None, True), ("female", "Kadın", None, False), ("person", "Belirtmek istemiyorum", None, False)]))
q("03", "Spor", "Workouts per week", "Haftada kaç gün spor yapıyorsun?", "Planını buna göre ayarlarız.",
  options([("walk", "0-2 gün", "Ara sıra hareket ediyorum", True), ("run", "3-5 gün", "Düzenli spor yapıyorum", False),
           ("dumbbell", "6 gün ve üzeri", "Yoğun antrenman yapıyorum", False)], h=68))
q("141", "Kaynak", "Where did you hear about us", "Dilim AI'ı nereden duydun?", None,
  options([("image", "Instagram", None, False), ("music", "TikTok", None, False), ("play", "YouTube", None, False),
           ("search", "Google", None, False), ("store", "Uygulama mağazası", None, False), ("people", "Arkadaş ya da aile", None, True),
           ("tv", "Televizyon", None, False), ("dots", "Başka bir yer", None, False)], gap=8, h=54))
q("142", "DigerUygulama", "Tried other calorie apps", "Daha önce kalori sayan bir uygulama kullandın mı?", None,
  options([("thumbUp", "Evet", None, False), ("thumbDown", "Hayır", None, True)]))
q("144", "Uzman", "Working with a dietitian or trainer", "Şu an bir diyetisyen ya da antrenörle çalışıyor musun?", None,
  options([("thumbUp", "Evet", None, False), ("thumbDown", "Hayır", None, True)]))
q("07", "Hedef", "Goal", "Hedefin nedir?", "Kalori planını bu hedefe göre kurarız.",
  options([("down", "Kilo vermek", None, True), ("minus", "Kilomu korumak", None, False), ("up", "Kilo almak", None, False)]))
q("09", "SaglikDurumu", "Health conditions", "Dikkat etmemiz gereken bir durum var mı?", "Birden fazla seçebilirsin.",
  options([("drop", "Diyabet", None, False), ("pulse", "Yüksek tansiyon", None, False), ("heart", "Kalp ya da böbrek hastalığı", None, False),
           ("pill", "Tiroid", None, False), ("baby", "Gebelik ya da emzirme", None, False), ("bowl", "Yeme bozukluğu geçmişi", None, False),
           ("checkCircle", "Hiçbiri", None, True)], multi=True, gap=8, h=52)
  + '\n<p class="rise" style="animation-delay: 420ms; margin: 0; padding: 12px 14px; border: 1px solid #2A302D; border-radius: 14px; background: #181D1B; font-size: 12px; line-height: 1.5; font-weight: 400; color: #D4D8D6">Bunlardan biri varsa hızlı planı kapatır, önerileri daha temkinli veririz. Dilim AI tanı koymaz, tedavi önermez. Hekiminin söylediği her zaman önce gelir.</p>')
boards["SaglikDurumu"] = boards["SaglikDurumu"].replace(
    '<div style="display: flex; flex-direction: column; gap: 8px">\n<button', '<div style="display: flex; flex-direction: column; gap: 8px">\n<div style="display: flex; flex-direction: column; gap: 8px">\n<button', 1)
# wrap rows and note together so the page keeps three blocks (top, middle, button)
boards["SaglikDurumu"] = re.sub(r'(Hekiminin söylediği her zaman önce gelir\.</p>)', r'\1\n</div>', boards["SaglikDurumu"], count=1)

q("11", "Engel", "Obstacles", "Seni en çok ne zorluyor?", "Diyetisyenin sana buna göre destek olur.",
  options([("calendar", "Düzenli olamıyorum", None, False), ("bowl", "Porsiyonu ayarlayamıyorum", None, True),
           ("forkKnife", "Dışarıda çok yiyorum", None, False), ("cake", "Tatlıdan vazgeçemiyorum", None, False),
           ("pot", "Ne pişireceğimi bilmiyorum", None, False)]))
q("12", "Beslenme", "Food exclusions", "Menünde ne olmasın?", "Haftalık menünü buna göre hazırlarız. Birden fazla seçebilirsin.",
  options([("steak", "Et ve tavuk", None, False), ("fish", "Deniz ürünü", None, True), ("wheat", "Glüten", None, False),
           ("milk", "Laktoz", None, False), ("nut", "Kuruyemiş", None, False), ("bowl", "Her şeyi yerim", None, False)], multi=True, gap=8, h=56))
q("147", "Amac", "What you want to achieve", "Neyi başarmak istiyorsun?", None,
  options([("leaf", "Daha dengeli beslenmek", None, False), ("sun", "Gün içinde daha enerjik olmak", None, True),
           ("clock", "Yemekte bir düzen kurmak", None, False), ("smile", "Kendimi daha iyi hissetmek", None, False)]))

# ---------- wheels ----------
def wheel(columns, centre_index=2):
    """columns: list of (values, width fr). Draws five visible rows, the centre one on a full-width band."""
    rows_h = 44
    sizes = [(13, 0.25), (17, 0.5), (20, 1), (17, 0.5), (13, 0.25)]
    cols = []
    for k, (vals, fr) in enumerate(columns):
        cells = "".join(
            f'<span style="display: flex; align-items: center; justify-content: center; height: {rows_h}px; font-size: {s}px; font-weight: {700 if j == 2 else 500}; opacity: {o}; color: {"#F4F5F4" if j == 2 else "#9CA3A0"}">{v}</span>'
            for j, (v, (s, o)) in enumerate(zip(vals, sizes)))
        cols.append(f'<div style="flex: {fr} 1 0; display: flex; flex-direction: column; --dx: 0; animation: rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) {k * 80}ms both">{cells}</div>')
    return (f'<div style="position: relative; height: {rows_h * 5}px">\n'
            f'<div style="position: absolute; left: 0; right: 0; top: {rows_h * 2}px; height: {rows_h}px; border-radius: 12px; background: #181D1B; border: 1px solid #2A302D; box-sizing: border-box"></div>\n'
            f'<div style="position: relative; display: flex; gap: 8px">{"".join(cols)}</div>\n</div>')


WHEEL_MOTION = ("- Wheels: each column fades in and rises 14 px, 500 ms ease-out, 80 ms apart. In use a column scrolls with momentum and snaps "
                "to a row (iOS picker feel, a light haptic on each row); the row on the band is white 20 px bold, rows further out shrink and fade (17 px at 50%, 13 px at 25%).")
q("04", "Dogum", "Birth date", "Doğum tarihin nedir?", "Yaşın, günlük kalori ihtiyacını etkiler.",
  wheel([(["12", "13", "14", "15", "16"], 1), (["Ocak", "Şubat", "Mart", "Nisan", "Mayıs"], 1.6), (["1994", "1995", "1996", "1997", "1998"], 1.2)]),
  rows=False, extra_motion=WHEEL_MOTION)
q("05", "Boy", "Height", "Boyun kaç?", "Günlük kalori ihtiyacını hesaplamak için kullanırız.",
  wheel([(["176 cm", "177 cm", "178 cm", "179 cm", "180 cm"], 1)]), rows=False, extra_motion=WHEEL_MOTION)


# ---------- rulers ----------
def ruler(label, value, shade_to=None):
    """A full-width ruler: one tick per 0.1 kg (8 px apart), a taller tick each 0.5 kg and each 1 kg, the lime centre line fixed.
    shade_to: number of 0.1 kg steps to the right of centre that are shaded (the way from target to current weight)."""
    ticks = []
    for k in range(-30, 31):
        x = 195 + k * 8
        hgt = 40 if k % 10 == 0 else (28 if k % 5 == 0 else 18)
        ticks.append(f'<rect x="{x - 0.75}" y="{60 - hgt}" width="1.5" height="{hgt}" rx="0.75" fill="#4B5350"/>')
    shade = f'<rect x="195" y="0" width="{shade_to * 8}" height="60" fill="rgba(163, 230, 53, 0.12)"/>' if shade_to else ""
    return f"""<div style="display: flex; flex-direction: column; align-items: center; gap: 14px">
<span style="font-size: 15px; line-height: 1.4; font-weight: 500; color: #9CA3A0">{label}</span>
<span class="rise" style="font-size: 44px; line-height: 1; font-weight: 700; letter-spacing: -0.03em">{value} <span style="font-size: 22px; font-weight: 600; color: #9CA3A0">kg</span></span>
<div style="width: 390px; margin: 10px -20px 0; overflow: hidden">
<svg width="390" height="72" viewBox="0 0 390 72" aria-hidden="true" style="display: block">
<g style="--dx: 64px; animation: slide 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both">{shade}{''.join(ticks)}</g>
<rect x="193.5" y="0" width="3" height="64" rx="1.5" fill="#A3E635"/>
</svg>
</div>
</div>"""


RULER_MOTION = ("- Ruler: on arrival the ticks slide 64 px into place under the fixed lime line, 600 ms ease-out. In use the ruler scrolls under the line "
                "with momentum and snaps to 0.1 kg (8 px per step, taller ticks each 0.5 kg and 1 kg, a light haptic on each whole kilogram); the value above updates as it moves.")
q("06", "Kilo", "Weight", "Şu an kaç kilosun?", "Sabah aç karnına tartıldığın kiloyu seç.", ruler("Şu anki kilon", "92,0"), rows=False, extra_motion=RULER_MOTION)
q("08", "HedefKilo", "Target weight", "Hedef kilon kaç?", "Şu an 92,0 kg'sın.",
  '<div style="display: flex; flex-direction: column; gap: 28px">\n' + ruler("Kilo vermek", "80,0", shade_to=30)
  + '\n<div class="rise" style="animation-delay: 200ms; display: flex; flex-direction: column; gap: 6px; padding: 16px; border: 1px solid #2A302D; border-radius: 20px; background: #181D1B">'
  '<span style="font-size: 17px; line-height: 1.3; font-weight: 700">Hedefin: <span style="color: #A3E635">12 kg</span> vermek</span>'
  '<span style="font-size: 13px; line-height: 1.5; font-weight: 400; color: #D4D8D6">Vücut kitle indeksin 29,0\'dan 25,2\'ye inecek. Sağlıklı aralık 18,5 ile 24,9 arasıdır.</span></div>\n</div>',
  rows=False, extra_motion=RULER_MOTION + " The shaded part runs from the target to the current weight (here 80,0 to 92,0 kg; the ruler shows 3 kg each side, so the shade leaves the frame).")

# ---------- 10 pace slider ----------
pace = """<div style="display: flex; flex-direction: column; gap: 22px">
<div style="display: flex; flex-direction: column; align-items: center; gap: 6px">
<span style="font-size: 15px; line-height: 1.4; font-weight: 500; color: #9CA3A0">Haftalık kilo kaybı</span>
<span style="font-size: 40px; line-height: 1.1; font-weight: 700; letter-spacing: -0.03em">0,5 kg</span>
</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: center">
<span style="display: flex; flex-direction: column; align-items: center; gap: 6px; color: #A3E635">{turtle}<span style="font-size: 14px; font-weight: 700">Yavaş</span></span>
<span style="display: flex; flex-direction: column; align-items: center; gap: 6px; color: #9CA3A0">{walk}<span style="font-size: 14px; font-weight: 600">Dengeli</span><span style="font-size: 12px; font-weight: 600; color: #A3E635">Önerilen</span></span>
<span style="display: flex; flex-direction: column; align-items: center; gap: 6px; color: #9CA3A0">{run}<span style="font-size: 14px; font-weight: 600">Hızlı</span></span>
</div>
<div style="position: relative; height: 28px; margin: 0 calc(16.67% - 14px)">
<div style="position: absolute; left: 14px; right: 14px; top: 12px; height: 4px; border-radius: 999px; background: #2A302D"></div>
<span style="position: absolute; left: 50%; top: 9px; width: 10px; height: 10px; margin-left: -5px; border-radius: 999px; background: #4B5350"></span>
<span style="position: absolute; right: 9px; top: 9px; width: 10px; height: 10px; border-radius: 999px; background: #4B5350"></span>
<span style="position: absolute; left: 0; top: 0; width: 28px; height: 28px; box-sizing: border-box; border: 4px solid #0F1110; border-radius: 999px; background: #A3E635; box-shadow: 0 0 0 1px #A3E635; --dx: 106px; animation: slide 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both"></span>
</div>
<div class="rise" style="animation-delay: 150ms; display: flex; flex-direction: column; gap: 6px; padding: 16px; border: 1px solid #2A302D; border-radius: 20px; background: #181D1B">
<span style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px"><span style="font-size: 16px; line-height: 1.35; font-weight: 600">Hedefine <span style="color: #A3E635">3 Haziran 2027</span>'de ulaşırsın</span><span style="font-size: 15px; font-weight: 700; white-space: nowrap">168 gün</span></span>
<span style="font-size: 13px; line-height: 1.45; font-weight: 400; color: #D4D8D6">En kolay yol. Günde 2.050 kcal · haftada yaklaşık 0,5 kg</span>
</div>
<p style="margin: 0; font-size: 12px; line-height: 1.5; font-weight: 400; color: #9CA3A0">En kısa süre güvenli sınıra göre hesaplanır: günlük açık en fazla 1.000 kcal, günlük alım en az 1.500 kcal.</p>
</div>""".format(turtle=icon("turtle", 34), walk=icon("walk", 34), run=icon("run", 34))
q("10", "Plan", "Pace", "Hedefine ne kadar hızlı ulaşmak istersin?", "92 kg'dan 80 kg'a inmek için üç hız var.", pace, rows=False,
  extra_motion="""- Pace slider: three stops (Yavaş, Dengeli, Hızlı), no values between them. On arrival the knob slides from the Dengeli stop to the saved one, 450 ms ease-out (here Yavaş, Deniz's choice).
  Dragging snaps to the nearest stop with a light haptic; the chosen pace's icon and label turn lime; "Önerilen" stays under Dengeli.
  The value above and the card cross-fade (200 ms) to the chosen pace's numbers from the rules: Yavaş 0,5 kg, 3 Haziran 2027, 168 gün, 2.050 kcal; Dengeli 0,7 kg, 20 Nisan 2027, 124 gün, 1.850 kcal; Hızlı 0,9 kg, 20 Mart 2027, 93 gün, 1.600 kcal.
  The card's first words follow the pace: "En kolay yol." (Yavaş), "Önerilen yol." (Dengeli), "En zor yol." (Hızlı). A health condition or the minimum intake disables Hızlı as on boards 84 to 87.""")

# ---------- interstitials ----------
def inter(no, f, title, motion, mid, h1, p=None, label="Devam et"):
    n = nav(f)
    body = f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'])}
{titles(h1, p)}
</div>
{mid}
{button(n['next'], label)}"""
    boards[f] = page(no, title, BAR_MOTION.format(frm=n["frm"], to=n["to"]) + "\n" + motion, body)


CARD = 'display: flex; flex-direction: column; gap: 14px; padding: 20px 0 20px; border: 1px solid #2A302D; border-radius: 24px; background: #181D1B; overflow: hidden'
inter("143", "AraTakip", "Interstitial: a plan that lasts", """- Chart: the lime line (Dilim planı) draws itself from left to right, 1.2 s, ease-in-out, starting 200 ms after arrival; the pink line (Kısa diyet) draws at the same time.
  The lime area under the line fades in over the same 1.2 s. The end points pop in (scale 0.3 to 1, 300 ms, slight overshoot) at 1.4 s. The chart is the card's full width, edge to edge.""",
f"""<div class="rise" style="{CARD}">
<span style="padding: 0 20px; font-size: 17px; line-height: 1.3; font-weight: 600">Kilonun seyri</span>
<svg width="348" height="170" viewBox="0 0 348 170" aria-hidden="true" style="display: block">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A3E635" stop-opacity="0.22"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></linearGradient></defs>
<path d="M0 44H348M0 94H348M0 144H348" stroke="#2A302D" stroke-dasharray="3 5"/>
<path d="M22 34C90 36 120 120 200 132S290 144 326 144V170H22Z" fill="url(#g)" style="animation: fade 1.2s ease 0.2s both"/>
<path class="draw" pathLength="1" d="M22 34C70 34 90 100 130 104S190 40 250 30S310 24 326 22" stroke="#F472B6" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path class="draw" pathLength="1" d="M22 34C90 36 120 120 200 132S290 144 326 144" stroke="#A3E635" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle class="pop" cx="22" cy="34" r="6" fill="#0F1110" stroke="#F4F5F4" stroke-width="2.5"/>
<circle class="pop" cx="326" cy="144" r="6" fill="#0F1110" stroke="#A3E635" stroke-width="2.5"/>
<circle class="pop" cx="326" cy="22" r="5" fill="#F472B6"/>
</svg>
<div style="display: flex; justify-content: space-between; padding: 0 20px; font-size: 13px; font-weight: 500; color: #9CA3A0"><span>1. ay</span><span>6. ay</span></div>
<div style="display: flex; gap: 16px; padding: 0 20px; font-size: 13px; font-weight: 600"><span style="display: flex; align-items: center; gap: 6px"><span style="width: 10px; height: 10px; border-radius: 999px; background: #A3E635"></span>Dilim planı</span><span style="display: flex; align-items: center; gap: 6px; color: #D4D8D6"><span style="width: 10px; height: 10px; border-radius: 999px; background: #F472B6"></span>Kısa diyet</span></div>
<p style="margin: 0; padding: 0 20px; font-size: 14px; line-height: 1.5; color: #D4D8D6">Her hafta tartını görür, planını sana göre ayarlarız. Verdiğin kilo geri gelmesin diye.</p>
</div>""", "Kısa bir diyet değil, kalıcı bir plan")

inter("145", "AraPlan", "Interstitial: the plan starts", """- The number counts up from 0 to the kilograms to lose (here 12), 1 s, ease-out, starting 200 ms after arrival. Title and text fade in and rise 14 px, 350 ms.
- 12 is the current weight minus the target weight (92,0 - 80,0); with a gain goal the title says "almak".""",
"""<div class="rise" style="display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 0 8px; margin-top: -120px">
<h2 style="margin: 0; font-size: 30px; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; text-align: center"><span style="color: #A3E635"><span class="count" style="--to: 12"></span> kg</span> vermek bir planla başlar</h2>
<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #9CA3A0; text-align: center">Kilona, hızına ve günlük düzenine göre sana özel bir plan kuracağız.</p>
</div>""", "")
# the interstitial has no question title: drop the empty heading block
boards["AraPlan"] = re.sub(r'<div style="display: flex; flex-direction: column; gap: 8px">\n<h1[^>]*></h1>\n</div>\n', "", boards["AraPlan"])

inter("146", "AraKolay", "Interstitial: logging is quicker", """- Bars: each grows up from the baseline (scaleY 0 to 1), 800 ms ease-out; the photo bar starts 200 ms after the hand bar. The caption fades in at 1.1 s.""",
f"""<div class="rise" style="{CARD}; padding: 24px 20px">
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: end; height: 250px">
<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; height: 100%; justify-content: flex-end">
<span style="font-size: 14px; font-weight: 600; text-align: center">Elle hesap</span>
<div style="display: flex; align-items: flex-end; justify-content: center; width: 100%; height: 200px; padding-bottom: 16px; box-sizing: border-box; border-radius: 18px; background: #2A302D; transform-origin: bottom; animation: grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both; color: #9CA3A0">{icon('pencil', 26)}</div>
</div>
<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; height: 100%; justify-content: flex-end">
<span style="font-size: 14px; font-weight: 600; text-align: center; color: #A3E635">Fotoğrafla</span>
<div style="display: flex; align-items: flex-end; justify-content: center; width: 100%; height: 64px; padding-bottom: 16px; box-sizing: border-box; border-radius: 18px; background: #A3E635; transform-origin: bottom; animation: grow 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both; color: #0F1110">{icon('camera', 26)}</div>
</div>
</div>
<span style="display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 14px; color: #D4D8D6; animation: fade 0.4s ease 1.1s both">{icon('clock', 16, '#9CA3A0')}Bir öğünü kaydetmek için harcanan zaman</span>
</div>""", "Tabağını çek, hesabı biz yapalım", "Her öğünde ne kadar yiyeceğini tek tek hesaplamakla uğraşma.")

inter("148", "AraPotansiyel", "Interstitial: the first thirty days", """- Chart: the lime line draws itself left to right, 1.2 s ease-in-out from 200 ms; the area under it fades in over the same time.
  The three day markers pop in one after another at 0.5 s, 0.9 s and 1.4 s (scale 0.3 to 1, 300 ms); the trophy at the end pops last. Full card width, edge to edge.""",
f"""<div class="rise" style="{CARD}">
<span style="padding: 0 20px; font-size: 17px; line-height: 1.3; font-weight: 600">Alışkanlığın</span>
<svg width="348" height="170" viewBox="0 0 348 170" aria-hidden="true" style="display: block">
<defs><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A3E635" stop-opacity="0.22"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></linearGradient></defs>
<path d="M0 50H348M0 100H348" stroke="#2A302D" stroke-dasharray="3 5"/>
<path d="M0 148H348" stroke="#4B5350"/>
<path d="M22 126C60 124 90 122 112 118S160 96 196 82S290 34 322 28V148H22Z" fill="url(#g2)" style="animation: fade 1.2s ease 0.2s both"/>
<path class="draw" pathLength="1" d="M22 126C60 124 90 122 112 118S160 96 196 82S290 34 322 28" stroke="#A3E635" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle class="pop" style="animation-delay: 0.5s" cx="22" cy="126" r="6" fill="#0F1110" stroke="#F4F5F4" stroke-width="2.5"/>
<circle class="pop" style="animation-delay: 0.9s" cx="112" cy="118" r="6" fill="#0F1110" stroke="#F4F5F4" stroke-width="2.5"/>
<circle class="pop" style="animation-delay: 1.4s" cx="196" cy="82" r="6" fill="#0F1110" stroke="#F4F5F4" stroke-width="2.5"/>
<g class="pop" style="animation-delay: 1.6s"><circle cx="322" cy="28" r="15" fill="#A3E635"/><g transform="translate(312 18) scale(0.8333)"><path d="{I['trophy']}" stroke="#0F1110" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>
</svg>
<div style="position: relative; height: 18px; font-size: 13px; font-weight: 500; color: #9CA3A0"><span style="position: absolute; left: 22px; transform: translateX(-50%)">3 gün</span><span style="position: absolute; left: 112px; transform: translateX(-50%)">7 gün</span><span style="position: absolute; left: 196px; transform: translateX(-50%)">30 gün</span></div>
<p style="margin: 0; padding: 0 20px; font-size: 14px; line-height: 1.5; color: #D4D8D6">İlk günler alışma dönemi. Bir ay boyunca her öğünü kaydedersen bu iş kendiliğinden yapılan bir alışkanlığa döner.</p>
</div>""", "İlk ay, en çok fark yaratan ay")

# ---------- 149 thank you ----------
n = nav("Tesekkur")
boards["Tesekkur"] = page("149", "Thank you", BAR_MOTION.format(frm=n["frm"], to=n["to"]) + """
- Ring: a lime-to-blue gradient ring turns slowly (one turn in 12 s, linear, endless); the mark inside pops in (scale 0.3 to 1, 300 ms, slight overshoot) at 200 ms.
- Title, text and card fade in and rise 14 px, 350 ms ease-out, 100 ms apart.""", f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'])}
</div>
<div style="display: flex; flex-direction: column; align-items: center; gap: 20px">
<div style="position: relative; width: 200px; height: 200px">
<div style="position: absolute; inset: 0; border-radius: 999px; background: conic-gradient(from 0deg, #A3E635, #60A5FA, #A3E635); opacity: 0.55; animation: spin 12s linear infinite"></div>
<div style="position: absolute; inset: 16px; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: #0F1110">{mascot(104, happy=True, style="animation: pop 0.3s cubic-bezier(0.2, 0.8, 0.2, 1.4) 0.2s both")}</div>
</div>
<h1 class="rise" style="margin: 0; font-size: 30px; line-height: 1.15; font-weight: 700; letter-spacing: -0.02em; text-align: center">Seni tanımaya başladık</h1>
<p class="rise" style="animation-delay: 100ms; margin: 0; font-size: 16px; line-height: 1.5; color: #9CA3A0; text-align: center">Şimdi diyetisyenini sana göre ayarlayalım.</p>
<div class="rise" style="animation-delay: 200ms; display: flex; align-items: center; gap: 12px; width: 100%; box-sizing: border-box; padding: 14px 16px; border: 1px solid #2A302D; border-radius: 18px; background: #181D1B">
<span style="display: flex; align-items: center; justify-content: center; width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: #0F1110; color: #A3E635">{icon('lock', 20)}</span>
<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 600">Sana göre kurulur</span><span style="font-size: 13px; line-height: 1.45; color: #9CA3A0">Cevaplarınla planını, menünü ve önerilerini sana göre hazırlarız.</span></span>
</div>
</div>
{button(n['next'], 'Devam et')}""")

# ---------- 150 burned calories ----------
n = nav("YakilanKalori")
row = lambda ic, t, s, k: (f'<div style="display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #2A302D">'
                           f'<span style="display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex-shrink: 0; border-radius: 999px; background: #0F1110">{icon(ic, 18)}</span>'
                           f'<span style="display: flex; flex-direction: column; gap: 1px; flex-grow: 1"><span style="font-size: 15px; font-weight: 600">{t}</span><span style="font-size: 12px; color: #9CA3A0">{s}</span></span>'
                           f'<span style="font-size: 15px; font-weight: 700; color: #A3E635">{k}</span></div>')
boards["YakilanKalori"] = page("150", "Add burned calories", BAR_MOTION.format(frm=n["frm"], to=n["to"]) + """
- Card rows fade in and rise 14 px, 350 ms ease-out, 80 ms apart; the total row last. Then the new daily target counts up from 2.050 to 2.570, 800 ms ease-out, at 600 ms.
- Evet sets profiles.add_burned (D89) and opens board 14; Hayır leaves it off and opens board 14.
- Numbers: exerciseKcal for 92,0 kg, moderate walk 30 min = 170, moderate weights 45 min = 350; 2.050 + 520 = 2.570. Steps add nothing (D89).""", f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'])}
{titles('Yaktığın kaloriyi günlük hedefine ekleyelim mi?', 'Kaydettiğin egzersizlerin kalorisini o günün hedefine ekleriz. Adımlar eklenmez.')}
</div>
<div style="display: flex; flex-direction: column; gap: 18px">
<div style="display: flex; flex-direction: column; padding: 4px 16px 16px; border: 1px solid #2A302D; border-radius: 20px; background: #181D1B">
<div class="rise">{row('walk', 'Yürüyüş', '30 dk · orta tempo', '+170 kcal')}</div>
<div class="rise" style="animation-delay: 80ms">{row('dumbbell', 'Ağırlık', '45 dk · orta tempo', '+350 kcal')}</div>
<div class="rise" style="animation-delay: 160ms; display: flex; align-items: center; justify-content: space-between; margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: rgba(163, 230, 53, 0.1)"><span style="font-size: 14px; font-weight: 600">Bugünkü hedefe eklenen</span><span style="font-size: 15px; font-weight: 700; color: #A3E635">+520 kcal</span></div>
</div>
<div style="display: flex; align-items: baseline; justify-content: center; gap: 10px">
<span style="font-size: 14px; color: #9CA3A0">Günlük hedef</span>
<span style="font-size: 16px; color: #9CA3A0; text-decoration: line-through">2.050</span>
<span style="color: #A3E635">{icon('up', 16, '#A3E635').replace('M12 19V5M6 11l6-6 6 6', 'M5 12h14M13 6l6 6-6 6')}</span>
<span style="font-size: 26px; font-weight: 700; letter-spacing: -0.02em">2.570 <span style="font-size: 14px; font-weight: 600; color: #9CA3A0">kcal</span></span>
</div>
</div>
{button('Saglik', 'Evet', ('Saglik', 'Hayır'))}""")

# ---------- 14 health sync, 15 notifications (content kept, moved into the flow) ----------
def moved(f, no, title, motion, old_back, old_links):
    html = head_of(f)
    n = nav(f)
    old_header = re.search(r'<div style="display: flex; align-items: center; gap: 14px">\n<a href="[A-Za-z0-9]+\.html" aria-label="Geri".*?</a>\n</div>', html, re.S).group(0)
    html = html.replace(old_header, header(n["back"], n["to"], n["frm"]))
    for a, b in old_links:
        html = html.replace(a, b)
    html = html.replace("</title>\n", "</title>\n", 1).replace('<link rel="stylesheet" href="../base.css">',
        '<link rel="stylesheet" href="../base.css">\n<!-- Motion (D141), for the app to match:\n' + BAR_MOTION.format(frm=n["frm"], to=n["to"]) + "\n" + motion + "\n-->\n" + STYLE, 1)
    boards[f] = html


moved("Saglik", "14", "Health sync", "- The sample-day card fades in and rises 14 px, 350 ms ease-out. Both buttons go on to board 15 (through the system sheet, board 74, for Sağlık verisini bağla).", "Profil",
      [('href="Profil.html" style="display: flex; align-items: center; justify-content: center; height: 44px', 'href="Bildirim.html" style="display: flex; align-items: center; justify-content: center; height: 44px'),
       ("Yaktığın kaloriyi günlük hedefine geri eklemeyiz. Böylece planın şaşmaz.", "Adımların ve buradaki dakikalar günlük hedefine eklenmez."),
       ('<div style="display: flex; flex-direction: column; gap: 14px; padding: 20px;', '<div class="rise" style="display: flex; flex-direction: column; gap: 14px; padding: 20px;')])
moved("Bildirim", "15", "Notifications", "- The two sample notifications slide down 14 px and fade in, 350 ms ease-out, 120 ms apart. Both buttons go on to board 151 (through the system popup, board 73, for Bildirimlere izin ver).", "Saglik",
      [('href="Bugun2.html" style="display: flex; align-items: center; justify-content: center; height: 44px', 'href="DavetKodu.html" style="display: flex; align-items: center; justify-content: center; height: 44px')])
moved("Ogunler", "13", "Meal times", "- The card fades in and rises 14 px, 350 ms ease-out. A time opens the time picker (board 77).", "Profil",
      [('href="Bugun2.html" style="display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 16px; background: #A3E635; color: #0F1110; font-size: 16px; font-weight: 600; text-decoration: none">Kaydet</a>',
        'href="AraPotansiyel.html" style="display: flex; align-items: center; justify-content: center; height: 52px; border-radius: 16px; background: #A3E635; color: #0F1110; font-size: 16px; font-weight: 600; text-decoration: none">Devam et</a>'),
       ('<div style="display: flex; flex-direction: column; padding: 0 8px 0 16px;', '<div class="rise" style="display: flex; flex-direction: column; padding: 0 8px 0 16px;')])

# ---------- 151 invite code ----------
n = nav("DavetKodu")
boards["DavetKodu"] = page("151", "Invite code", BAR_MOTION.format(frm=n["frm"], to=n["to"]) + """
- Nothing else moves. The field takes 8 letters and digits (D87), upper case; Gönder turns lime when 8 are typed. A wrong code shows a line under the field and never stops sign-up.
- Geç goes on to board 152; so does a sent code.""", f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'])}
{titles('Davet kodun var mı?', 'İstersen bu adımı geçebilirsin.')}
</div>
<div class="rise" style="display: flex; align-items: center; gap: 10px; height: 60px; padding: 0 8px 0 16px; border: 1px solid #2A302D; border-radius: 16px; background: #181D1B; margin-top: -120px">
<label for="kod" style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)">Davet kodu</label>
<input id="kod" type="text" placeholder="Davet kodu" maxlength="8" style="flex-grow: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: #F4F5F4; font-family: inherit; font-size: 16px; font-weight: 500; letter-spacing: 0.04em">
<span style="display: flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 12px; background: #2A302D; color: #7B8380; font-size: 15px; font-weight: 600">Gönder</span>
</div>
{button(n['next'], 'Geç')}""")

# ---------- 152 all done ----------
n = nav("HazirHepsi")
boards["HazirHepsi"] = page("152", "All set, plan next", BAR_MOTION.format(frm=n["frm"], to=n["to"]) + """
- Ring turns slowly (one turn in 12 s, linear, endless); the happy mark pops in at 200 ms (scale 0.3 to 1, 300 ms, slight overshoot); the check pill and the title fade in and rise 14 px, 350 ms, 100 ms apart.""", f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'])}
</div>
<div style="display: flex; flex-direction: column; align-items: center; gap: 22px; margin-top: -40px">
<div style="position: relative; width: 220px; height: 220px">
<div style="position: absolute; inset: 0; border-radius: 999px; background: conic-gradient(from 90deg, #A3E635, #60A5FA, #A3E635); opacity: 0.55; animation: spin 12s linear infinite"></div>
<div style="position: absolute; inset: 16px; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: #0F1110">{mascot(116, happy=True, style="animation: pop 0.3s cubic-bezier(0.2, 0.8, 0.2, 1.4) 0.2s both")}</div>
</div>
<span class="rise" style="display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600"><span style="display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 999px; background: #A3E635">{icon('check', 14, '#0F1110', 3)}</span>Hepsi bu kadar</span>
<h1 class="rise" style="animation-delay: 100ms; margin: 0; font-size: 32px; line-height: 1.15; font-weight: 700; letter-spacing: -0.02em; text-align: center">Şimdi planını kuralım</h1>
</div>
{button(n['next'], 'Planımı kur')}""")

# ---------- 153 generating ----------
items = ["Kalori ihtiyacın", "Hızın ve hedef tarihin", "Protein, karbonhidrat ve yağ", "Öğün bütçelerin", "Diyetisyeninin notları"]
checks = "\n".join(
    f'<div style="display: flex; align-items: center; gap: 12px; font-size: 15px; line-height: 1.4"><span style="position: relative; display: flex; width: 22px; height: 22px; flex-shrink: 0">'
    f'<span style="position: absolute; inset: 0; box-sizing: border-box; border: 1.5px solid #4B5350; border-radius: 999px"></span>'
    f'<span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 999px; background: #A3E635; animation: pop 0.3s cubic-bezier(0.2, 0.8, 0.2, 1.4) {0.6 + k:.1f}s both">{icon("check", 14, "#0F1110", 3)}</span></span>'
    f'<span style="color: #F4F5F4; animation: dim 0.3s ease {0.6 + k:.1f}s both">{t}</span></div>'
    for k, t in enumerate(items))
boards["Hazirlaniyor"] = page("153", "Generating the plan", """- Percentage (Turkish order, "%60"): counts 0 to 100 in 5 s, linear; the bar under it fills 0 to 100% with the same timing.
- Checklist: the five lines tick one after another at 0.6, 1.6, 2.6, 3.6 and 4.6 s (the lime check pops in, scale 0.3 to 1, 300 ms, slight overshoot; the text brightens).
- At 100% and after the server has returned the plan (rules.ts, onboarding-complete), the screen moves to board 18 by itself. No back button, no progress bar.
- The board's picture is taken at 3 s, so it shows the screen part way (%60, three lines ticked).""", f"""<a href="PlanHazir.html" aria-label="Plan hazır ekranına geç" style="position: absolute; inset: 0; z-index: 1"></a>
<div style="display: flex; flex-direction: column; align-items: center; gap: 18px; margin-top: 120px">
<span style="font-size: 64px; line-height: 1; font-weight: 700; letter-spacing: -0.04em; font-variant-numeric: tabular-nums">%<span class="count" style="--to: 100; animation-duration: 5s; animation-delay: 0s; animation-timing-function: linear"></span></span>
<h1 style="margin: 0; font-size: 24px; line-height: 1.25; font-weight: 700; letter-spacing: -0.02em; text-align: center">Planını hazırlıyoruz</h1>
<div style="width: 100%; height: 8px; border-radius: 999px; background: #2A302D; overflow: hidden"><div style="width: 100%; height: 8px; border-radius: 999px; background: #A3E635; --from: 0%; animation: bar 5s linear both"></div></div>
<span style="font-size: 14px; color: #9CA3A0">Kilona, hızına ve öğünlerine göre hesaplanıyor</span>
</div>
<div style="display: flex; flex-direction: column; gap: 14px; padding: 20px; border: 1px solid #2A302D; border-radius: 24px; background: #181D1B; margin-bottom: 120px">
<span style="font-size: 15px; font-weight: 600">Günlük önerin için</span>
{checks}
</div>""", pad="16px 20px 24px", extra="; position: relative")

# ---------- 18 plan ready ----------
boards["PlanHazir"] = page("18", "Plan ready", """- The check pops in (scale 0.3 to 1, 300 ms, slight overshoot). The chart's line draws itself left to right, 1.2 s ease-in-out from 200 ms; the area under it fades in;
  the start point and the target label pop in at 1.4 s. The cards below fade in and rise 14 px, 350 ms, 100 ms apart. The page scrolls; Başlayalım stays pinned at the bottom over a fade.
- Every number is from the rules for the chosen pace (Yavaş: 3 Haziran 2027, 168 gün, 0,5 kg a week, 2.050 kcal; macros 140 / 220 / 68 g).""", f"""<div style="display: flex; flex-direction: column; gap: 18px; overflow: hidden">
<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; padding-top: 8px">
<span style="display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 999px; background: #A3E635; animation: pop 0.3s cubic-bezier(0.2, 0.8, 0.2, 1.4) both">{icon('check', 20, '#0F1110', 3)}</span>
<h1 style="margin: 0; font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; text-align: center">Hedef: 3 Haziran 2027'ye kadar <span style="color: #A3E635">12 kg</span> vermek</h1>
<p style="margin: 0; font-size: 14px; line-height: 1.45; color: #9CA3A0">Yavaş plan · 168 gün · haftada yaklaşık 0,5 kg</p>
</div>
<div class="rise" style="{CARD}; gap: 10px; padding: 18px 0 14px">
<span style="padding: 0 18px; font-size: 16px; font-weight: 600">Tahmini ilerlemen</span>
<svg width="348" height="130" viewBox="0 0 348 130" aria-hidden="true" style="display: block">
<defs><linearGradient id="g3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A3E635" stop-opacity="0.2"/><stop offset="1" stop-color="#A3E635" stop-opacity="0"/></linearGradient></defs>
<path d="M0 30H348M0 70H348" stroke="#2A302D" stroke-dasharray="3 5"/>
<path d="M0 110H348" stroke="#4B5350"/>
<path d="M20 22C60 40 110 62 180 80S290 104 322 108V110H20Z" fill="url(#g3)" style="animation: fade 1.2s ease 0.2s both"/>
<path class="draw" pathLength="1" d="M20 22C60 40 110 62 180 80S290 104 322 108" stroke="#A3E635" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle class="pop" cx="20" cy="22" r="6" fill="#0F1110" stroke="#F4F5F4" stroke-width="2.5"/>
<circle class="pop" cx="322" cy="108" r="6" fill="#0F1110" stroke="#A3E635" stroke-width="2.5"/>
<g class="pop"><rect x="246" y="52" width="88" height="40" rx="10" fill="#0F1110" stroke="#A3E635"/><text x="290" y="68" text-anchor="middle" fill="#9CA3A0" font-size="11" font-family="Inter, Arial" font-weight="500">Hedef</text><text x="290" y="84" text-anchor="middle" fill="#F4F5F4" font-size="13" font-family="Inter, Arial" font-weight="700">80,0 kg</text></g>
<g class="pop"><text x="34" y="18" fill="#F4F5F4" font-size="12" font-family="Inter, Arial" font-weight="600">92,0 kg</text></g>
</svg>
<div style="display: flex; justify-content: space-between; padding: 0 18px; font-size: 12px; font-weight: 500; color: #9CA3A0"><span>Bugün</span><span>3 Haziran 2027</span></div>
</div>
<div class="rise" style="animation-delay: 100ms; display: flex; flex-direction: column; gap: 12px; padding: 18px; border: 1px solid #2A302D; border-radius: 24px; background: #181D1B">
<div style="display: flex; align-items: baseline; justify-content: space-between">
<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 16px; font-weight: 600">Günlük önerin</span><span style="font-size: 12px; color: #9CA3A0">İstediğin zaman değiştirebilirsin</span></span>
<span style="font-size: 30px; line-height: 1.1; font-weight: 700; letter-spacing: -0.02em">2.050 <span style="font-size: 15px; font-weight: 600; color: #9CA3A0">kcal</span></span>
</div>
<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px">
<div style="display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 14px; background: #0F1110"><span style="font-size: 18px; line-height: 1.2; font-weight: 700; color: #60A5FA">140 g</span><span style="font-size: 12px; line-height: 1.3; font-weight: 500; color: #9CA3A0">Protein</span></div>
<div style="display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 14px; background: #0F1110"><span style="font-size: 18px; line-height: 1.2; font-weight: 700; color: #FBBF24">220 g</span><span style="font-size: 12px; line-height: 1.3; font-weight: 500; color: #9CA3A0">Karbonhidrat</span></div>
<div style="display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 14px; background: #0F1110"><span style="font-size: 18px; line-height: 1.2; font-weight: 700; color: #F472B6">68 g</span><span style="font-size: 12px; line-height: 1.3; font-weight: 500; color: #9CA3A0">Yağ</span></div>
</div>
</div>
<div class="rise" style="animation-delay: 200ms; display: flex; flex-direction: column; gap: 12px; padding: 18px; border: 1px solid #2A302D; border-radius: 24px; background: #181D1B">
<h2 style="margin: 0; font-size: 16px; line-height: 1.4; font-weight: 600">Hedefine nasıl ulaşırsın?</h2>
<div style="display: flex; align-items: center; gap: 12px"><span style="color: #A3E635; display: flex">{icon('camera', 22)}</span><span style="font-size: 15px">Her öğünden önce tabağını çek</span></div>
<div style="display: flex; align-items: center; gap: 12px"><span style="color: #A3E635; display: flex">{icon('check', 22)}</span><span style="font-size: 15px">Diyetisyenin porsiyon önerisine uy</span></div>
<div style="display: flex; align-items: center; gap: 12px"><span style="color: #A3E635; display: flex">{icon('calendar', 22)}</span><span style="font-size: 15px">Haftalık menünü takip et</span></div>
<div style="display: flex; align-items: center; gap: 12px"><span style="color: #A3E635; display: flex">{icon('chart', 22)}</span><span style="font-size: 15px">Her pazartesi tartıl, planını güncelle</span></div>
</div>
</div>
<div style="position: absolute; left: 0; right: 0; bottom: 0; padding: 40px 20px 24px; background: linear-gradient(rgba(15, 17, 16, 0), #0F1110 40%)">
{button('Hesap', 'Başlayalım')}
</div>""", pad="24px 20px 24px", extra="; position: relative; overflow: hidden; justify-content: flex-start")

# ---------- 19 save account ----------
n = nav("Hesap")
cb = lambda i, text, on: (f'<label for="{i}" style="display: flex; align-items: flex-start; gap: 12px; min-height: 40px; padding: 4px 0; box-sizing: border-box; font-size: 13px; line-height: 1.45; color: #D4D8D6; cursor: pointer">'
                          f'<input id="{i}" type="checkbox"{" checked" if on else ""} style="width: 20px; height: 20px; margin: 0; accent-color: #A3E635; color-scheme: dark; flex-shrink: 0">{text}</label>')
boards["Hesap"] = page("19", "Save account", BAR_MOTION.format(frm=n["frm"], to=n["to"]) + """
- The two sign-in buttons fade in and rise 14 px, 350 ms ease-out, 80 ms apart. They work once the first two boxes are ticked (drawn ticked here); before that they are greyed (#2A302D, text #7B8380).
- The iPhone shows both buttons; Android shows Google only (D115). Both open the system sheet, then Today in its first-day state (board 27).""", f"""<div style="display: flex; flex-direction: column; gap: 24px">
{header(n['back'], n['to'], n['frm'], mark=False)}
{titles('İlerlemeni kaydet', 'Planın ve kayıtların hesabında saklanır.')}
</div>
<div style="display: flex; flex-direction: column; gap: 12px">
<a href="BugunBos.html" class="rise" style="display: flex; align-items: center; justify-content: center; height: 54px; border-radius: 999px; background: #F4F5F4; color: #0F1110; font-size: 16px; font-weight: 600; text-decoration: none">Apple ile devam et</a>
<a href="BugunBos.html" class="rise" style="animation-delay: 80ms; display: flex; align-items: center; justify-content: center; height: 54px; box-sizing: border-box; border: 1px solid #2A302D; border-radius: 999px; background: #181D1B; color: #F4F5F4; font-size: 16px; font-weight: 600; text-decoration: none">Google ile devam et</a>
<div style="display: flex; flex-direction: column; margin-top: 10px">
{cb('kosul', "Kullanım Koşulları'nı ve Gizlilik Politikası'nı kabul ediyorum.", True)}
{cb('kvkk', 'Sağlık verilerimin KVKK kapsamında işlenmesine açık rıza veriyorum.', True)}
{cb('haber', 'Yenilik ve kampanyalardan haberdar olmak istiyorum.', False)}
</div>
</div>
<p style="margin: 0; font-size: 12px; line-height: 1.5; font-weight: 400; color: #9CA3A0; text-align: center">Dilim AI tıbbi tavsiye yerine geçmez.</p>""")

for f, html in boards.items():
    (OUT / f"{f}.html").write_text(html)
print(len(boards), "boards written:", ", ".join(boards))
print({f: PCT[f] for f in BARRED})
