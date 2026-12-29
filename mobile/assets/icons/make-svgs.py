"""Writes the app icon SVGs (D149, D150): the apple slice of D126 inside four rounded viewfinder corners.

  python3 mobile/assets/icons/make-svgs.py    (make-icons.sh runs it before rendering the PNGs)

Writes, next to this file: variant-a/b/c.svg (the three tiles compared on board 00), <season>.svg (iOS, opaque
1024 tile) and <season>-foreground.svg (Android adaptive foreground, transparent, inside the 66/108 safe circle)
for default and the six seasons; and ../icon.svg, ../android-icon-foreground.svg, ../android-icon-monochrome.svg
for the default icon. The chosen tile is B: lime, dark corners and skin (the app's adaptive background is lime).
"""
import math
import pathlib

HERE = pathlib.Path(__file__).parent
INK, LIME, FLESH, WHITE = "#111412", "#A3E635", "#F4F5F4", "#FFFFFF"

SKIN = "M24 13C20 8.5 8.5 9 7 20.5C5.6 31.5 13 44 19.2 44C21.6 44 22.4 43 24 43C25.6 43 26.4 44 28.8 44C35 44 42.4 31.5 41 20.5C39.5 9 28 8.5 24 13Z"
CORE = "M24 17.5C21 14 12.5 14.2 11.3 22C10.2 29.8 15.6 39.5 19.8 39.5C21.6 39.5 22.6 38.7 24 38.7C25.4 38.7 26.4 39.5 28.2 39.5C32.4 39.5 37.8 29.8 36.7 22C35.5 14.2 27 14 24 17.5Z"
SEEDS = "M21.2 24C19.4 26.4 19.6 29.4 21.4 30.4C22.6 28.6 22.6 26 21.2 24ZM26.8 24C28.6 26.4 28.4 29.4 26.6 30.4C25.4 28.6 25.4 26 26.8 24Z"
STEM = "M24 12.5C24 9 25 6.5 27.5 4.5"

# tile, corners, skin and stem, flesh
VARIANTS = {"a": (INK, LIME, LIME, FLESH), "b": (LIME, INK, INK, FLESH), "c": (WHITE, "#C9CDC8", INK, LIME)}
CHOSEN = "b"

# The viewfinder: four rounded corners on a 672 px square (inset 176), arms 150 px, stroke 52, radius 96.
I, A, R, W = 176, 150, 96, 52
FAR = 1024 - I
CORNERS = (f"M{I} {I + A}V{I + R}A{R} {R} 0 0 1 {I + R} {I}H{I + A}"
           f"M{FAR - A} {I}H{FAR - R}A{R} {R} 0 0 1 {FAR} {I + R}V{I + A}"
           f"M{FAR} {FAR - A}V{FAR - R}A{R} {R} 0 0 1 {FAR - R} {FAR}H{FAR - A}"
           f"M{I + A} {FAR}H{I + R}A{R} {R} 0 0 1 {I} {FAR - R}V{FAR - A}")

# The slice in its 48 box, scaled 14 and centred (the skin spans y 4.5 to 44).
SLICE = f'transform="translate({512 - 24 * 14} {512 - 24.25 * 14}) scale(14)"'

GOLD, OUT = "#FACC15", f'stroke="{INK}" stroke-width=".9" stroke-linejoin="round"'


def around(x: float, y: float, k: float, body: str) -> str:
    """Scales a touch by k about the point where it meets the slice, so it stays readable at 60 px."""
    return f'<g transform="translate({x} {y}) scale({k}) translate({-x} {-y})">{body}</g>'


def star(cx: float, cy: float, r: float) -> str:
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * 0.45
        pts.append(f"{cx + rr * math.cos(a):.2f},{cy + rr * math.sin(a):.2f}")
    return " ".join(pts)


# One touch per occasion, drawn over the slice in its 48 box.
TOUCHES = {
    "default": "",
    # Yılbaşı: a gold star on the stem, like the top of a tree.
    "yilbasi": f'<polygon points="{star(28.4, 4, 7)}" fill="{GOLD}" {OUT}/>',
    # Ramazan and Ramazan Bayramı: a crescent at the top left, a small lantern hanging from the stem.
    "ramazan": around(20, 9, 1.25, f'<path d="M18.6 2.4A5 5 0 1 0 22.4 10.6A4 4 0 1 1 18.6 2.4Z" fill="{GOLD}" {OUT}/>')
    + around(27.5, 4.5, 1.2, f'<path d="M27.5 4.5H31V6.4" stroke="{INK}" stroke-width="1" stroke-linecap="round" fill="none"/>'
             f'<path d="M29.1 7.2H32.9L34.1 9.4V13.6L32.9 15.4H29.1L27.9 13.6V9.4Z" fill="{GOLD}" {OUT}/>'
             f'<path d="M28.1 11.3H33.9" stroke="{INK}" stroke-width=".8"/>'),
    # İlkbahar: a pink blossom on the stem.
    "ilkbahar": around(28.6, 6, 1.35, "".join(f'<circle cx="{x}" cy="{y}" r="2.2" fill="#F472B6" {OUT}/>'
                                             for x, y in [(28.6, 1.9), (31.3, 3.9), (30.3, 7.1), (26.9, 7.1), (25.9, 3.9)])
                       + f'<circle cx="28.6" cy="4.8" r="1.3" fill="{GOLD}" {OUT}/>'),
    # Yaz: sunglasses over the seeds (the seeds are the eyes on board 00).
    "yaz": around(24, 27, 1.15, f'<path d="M16.4 25.6H31.6" stroke="{INK}" stroke-width="1.3"/>'
                                f'<rect x="16.6" y="24.6" width="6.6" height="5" rx="2.2" fill="{INK}"/>'
                                f'<rect x="24.8" y="24.6" width="6.6" height="5" rx="2.2" fill="{INK}"/>'
                                f'<path d="M18 26.2L19.6 25.6M26.2 26.2L27.8 25.6" stroke="{WHITE}" stroke-width=".8" stroke-linecap="round"/>'),
    # Sonbahar: an orange leaf on the stem.
    "sonbahar": around(25.6, 7.6, 1.45, f'<path d="M25.6 7.6C27.6 3.6 32.6 2 37.4 3.2C36.4 7.6 31.2 10.2 25.6 7.6Z" fill="#F97316" {OUT}/>'
                                        f'<path d="M26.6 7.2C29.6 6 32.4 4.8 35.4 3.8" stroke="{INK}" stroke-width=".7" stroke-linecap="round"/>'),
    # Kış: a blue scarf round the top of the slice, one end hanging.
    "kis": f'<path d="M33 18.6L37.8 18.2L39.2 30.4L34.8 31Z" fill="#0EA5E9" {OUT}/>'
    f'<path d="M35.2 31.2L35.4 32.8M37 31L37.2 32.6M38.6 30.8L38.8 32.4" stroke="{INK}" stroke-width=".8" stroke-linecap="round"/>'
    f'<path d="M7.6 16.4Q24 22 40.4 16.4L40.8 21.6Q24 27.2 7.2 21.6Z" fill="#0EA5E9" {OUT}/>'
    f'<path d="M8.2 19Q24 24.4 39.8 19" stroke="#7DD3FC" stroke-width="1.2" fill="none"/>',
}


def art(variant: str, touch: str) -> str:
    _, corners, skin, flesh = VARIANTS[variant]
    return (f'<path d="{CORNERS}" stroke="{corners}" stroke-width="{W}" stroke-linecap="round" fill="none"/>'
            f'<g {SLICE}><path d="{SKIN}" fill="{skin}"/><path d="{CORE}" fill="{flesh}"/>'
            f'<path d="{SEEDS}" fill="{INK}"/><path d="{STEM}" stroke="{skin}" stroke-width="2.4" stroke-linecap="round" fill="none"/>'
            f"{TOUCHES[touch]}</g>")


def svg(body: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">{body}</svg>\n'


def tile(variant: str, touch: str) -> str:
    return svg(f'<rect width="1024" height="1024" fill="{VARIANTS[variant][0]}"/>' + art(variant, touch))


# Android draws the adaptive layers at 108 dp and keeps only the inner 66 dp circle safe: the art at 0.68.
def foreground(touch: str) -> str:
    return svg(f'<g transform="translate(512 512) scale(.68) translate(-512 -512)">{art(CHOSEN, touch)}</g>')


MONO = svg('<g transform="translate(512 512) scale(.68) translate(-512 -512)">'
           f'<path d="{CORNERS}" stroke="#000" stroke-width="{W}" stroke-linecap="round" fill="none"/>'
           f'<mask id="m"><rect width="1024" height="1024" fill="#fff"/><path d="{CORE}" fill="#000" {SLICE}/></mask>'
           f'<g mask="url(#m)"><g {SLICE}><path d="{SKIN}" fill="#000"/>'
           f'<path d="{STEM}" stroke="#000" stroke-width="2.4" stroke-linecap="round" fill="none"/></g></g>'
           f'<path d="{SEEDS}" fill="#000" {SLICE}/></g>')

if __name__ == "__main__":
    for v in VARIANTS:
        (HERE / f"variant-{v}.svg").write_text(tile(v, "default"))
    for t in TOUCHES:
        (HERE / f"{t}.svg").write_text(tile(CHOSEN, t))
        (HERE / f"{t}-foreground.svg").write_text(foreground(t))
    (HERE.parent / "icon.svg").write_text(tile(CHOSEN, "default"))
    (HERE.parent / "android-icon-foreground.svg").write_text(foreground("default"))
    (HERE.parent / "android-icon-monochrome.svg").write_text(MONO)
    print("icon SVGs written")
