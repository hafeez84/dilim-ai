"""Board 185 (D162): the Android widget's ring, one vector image per step of the day's share.

Glance draws its circular indicator at a fixed small size (f109), so the ring is an image chosen by
`WidgetProps.ring` (widgetData.ts, 0 to RING_STEPS). Writes widget_ring_<look>_<step>.xml (Android
vector drawables, 41 per look, a few hundred bytes each), widget_camera.xml and widget_mark.png (the slice of board 00)
next to this file; withRings.ts copies them into the app's drawables at prebuild.
Run: python3 mobile/targets/widget/rings/make.py
"""
import math
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).parent
STEPS = 40  # widgetData.ts RING_STEPS
# Board 185: a 12-point ring 128 points wide, from 12 o'clock clockwise, round ends.
BOX, STROKE = 128, 12
C, R = BOX / 2, (BOX - STROKE) / 2
LOOKS = {"lime": "A3E635", "pink": "F472B6"}
TRACK = "40"  # the accent at 25 % (#AARRGGBB): the ring's track


def point(angle):
    return f"{C + R * math.sin(angle):.2f},{C - R * math.cos(angle):.2f}"


def arc(step):
    """The share as a path from the top, clockwise (a full circle as two halves)."""
    angle = 2 * math.pi * step / STEPS
    if step == STEPS:
        return f"M{point(0)} A{R},{R} 0 1,1 {point(math.pi)} A{R},{R} 0 1,1 {point(0)}"
    return f"M{point(0)} A{R},{R} 0 {1 if angle > math.pi else 0},1 {point(angle)}"


def ring(rgb, step):
    track = f"M{point(0)} A{R},{R} 0 1,1 {point(math.pi)} A{R},{R} 0 1,1 {point(0)}"
    path = (f'<path android:pathData="{arc(step)}" android:strokeColor="#FF{rgb}" android:strokeWidth="{STROKE}" android:strokeLineCap="round"/>'
            if step else
            # the morning's dot where the day starts
            f'<path android:pathData="M{C},{STROKE / 2} m-{STROKE / 2},0 a{STROKE / 2},{STROKE / 2} 0 1,0 {STROKE},0 a{STROKE / 2},{STROKE / 2} 0 1,0 -{STROKE},0" android:fillColor="#FF{rgb}"/>')
    return (f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{BOX}dp" android:height="{BOX}dp" '
            f'android:viewportWidth="{BOX}" android:viewportHeight="{BOX}">\n'
            f'<path android:pathData="{track}" android:strokeColor="#{TRACK}{rgb}" android:strokeWidth="{STROKE}"/>\n{path}\n</vector>\n')


# The camera of board 185's round button (the boards' camera icon, 24-unit box, ink #111412).
CAMERA = """<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
<path android:pathData="M4,8h3l2,-3h6l2,3h3v11H4z" android:strokeColor="#FF111412" android:strokeWidth="2" android:strokeLineJoin="round"/>
<path android:pathData="M12,9.5a3.5,3.5 0 1,0 0,7a3.5,3.5 0 1,0 0,-7z" android:strokeColor="#FF111412" android:strokeWidth="2"/>
</vector>
"""


MARK = """<!doctype html><html><body style="margin:0;background:transparent">
<svg width="96" height="96" viewBox="0 0 48 48" fill="none"><path d="M24 13C20 8.5 8.5 9 7 20.5C5.6 31.5 13 44 19.2 44C21.6 44 22.4 43 24 43C25.6 43 26.4 44 28.8 44C35 44 42.4 31.5 41 20.5C39.5 9 28 8.5 24 13Z" fill="#A3E635"/><path d="M24 17.5C21 14 12.5 14.2 11.3 22C10.2 29.8 15.6 39.5 19.8 39.5C21.6 39.5 22.6 38.7 24 38.7C25.4 38.7 26.4 39.5 28.2 39.5C32.4 39.5 37.8 29.8 36.7 22C35.5 14.2 27 14 24 17.5Z" fill="#F4F5F4"/><path d="M21.2 24C19.4 26.4 19.6 29.4 21.4 30.4C22.6 28.6 22.6 26 21.2 24Z" fill="#111412"/><path d="M26.8 24C28.6 26.4 28.4 29.4 26.6 30.4C25.4 28.6 25.4 26 26.8 24Z" fill="#111412"/><path d="M24 12.5C24 9 25 6.5 27.5 4.5" stroke="#A3E635" stroke-width="2.4" stroke-linecap="round"/></svg>
</body></html>"""


def mark():
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "mark.html"
        page.write_text(MARK)
        subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless=new", "--disable-gpu",
                        "--hide-scrollbars", "--default-background-color=00000000", "--window-size=96,96",
                        f"--screenshot={HERE / 'widget_mark.png'}", page.as_uri()], check=True, capture_output=True)


if __name__ == "__main__":
    for look, rgb in LOOKS.items():
        for step in range(STEPS + 1):
            (HERE / f"widget_ring_{look}_{step}.xml").write_text(ring(rgb, step))
    (HERE / "widget_camera.xml").write_text(CAMERA)
    mark()
    files = list(HERE.glob("widget_*"))
    print(len(files), "files,", sum(p.stat().st_size for p in files) // 1024, "KB")
