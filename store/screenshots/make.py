"""Frames the raw screenshots for the stores (package f69). No dependency beyond Python and Chrome.
  python3 store/screenshots/make.py
Reads raw/<ios|android>/<lang>/NN-name.png, writes
  ios/<lang>/NN-name.png      1206 x 2622 (App Store, iPhone 6.3 inch)
  android/<lang>/NN-name.png  1080 x 2400 (Google Play phone)
  play/feature-graphic.png    1024 x 500, play/icon-512.png 512 x 512 (from mobile/assets/icon.svg)
and checks every pixel size. Headline and sub-line come from store/screenshots.md (the table there)."""
import pathlib, subprocess, sys, tempfile
from PIL import Image

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parents[1]
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FONTS = ROOT / "mobile/node_modules/@expo-google-fonts/inter"
SIZES = {"ios": (1206, 2622), "android": (1080, 2400)}
NAMES = ["plate", "plan", "menu", "chat", "progress", "widget", "guarantee", "groups"]
# A headline is at most 30 characters (the asterisks mark the one lime word and do not count).
TEXT = {
    "tr": [
        ("Hepsini ye, yarısını ye, *bırak*", "Tabağını çek; her yemek için net öneri."),
        ("Sana özel *plan*", "Kilona ve hedefine göre; hızlı, dengeli ya da yavaş."),
        ("Haftalık *Türk* mutfağı menüsü", "Kalori hedefine göre, haftada 3 kez değiştirilebilir."),
        ("Seni tanıyan *diyetisyen*", "Senin verinle cevap verir, her şeyi hatırlar."),
        ("Her hafta *planın* güncellenir", "Tartıl; aynı hızda devam et, hızlan ya da yavaşla."),
        ("Ana ekranda kalan *kalorin*", "Ana ve kilit ekranı araçları, tek bakışta."),
        ("30 gün *sonuç* garantisi", "Planı uygula; yeterli sonuç yoksa ilk ödeme iade."),
        ("Arkadaşlarınla *birlikte*", "Özel grup kur, davet bağlantısıyla çağır."),
    ],
    "en": [
        ("Eat all, half, or *leave* it", "Photograph your plate, get a clear call per item."),
        ("A plan made for *you*", "From your weight and goal: fast, balanced or slow."),
        ("Your week of *Turkish* meals", "Fits your calorie target; change it 3 times a week."),
        ("A dietitian who *knows* you", "Answers from your own data and remembers it all."),
        ("Your plan *adapts* every week", "Weigh in; keep the pace, speed up or slow down."),
        ("Calories left, on your *screen*", "Home and lock-screen widgets, at a glance."),
        ("30-day *result* guarantee", "Follow the plan; too little result, first payment back."),
        ("Do it *together*", "Start a private group, invite friends with a link."),
    ],
    "de": [
        ("*Alles*, halb oder liegen lassen", "Teller fotografieren, für jedes Gericht ein klarer Rat."),
        ("Ein Plan nur für *dich*", "Aus Gewicht und Ziel: schnell, ausgewogen oder langsam."),
        ("Dein Wochenmenü, *türkisch*", "Passt zu deinem Kalorienziel, 3 Änderungen pro Woche."),
        ("Ein Berater, der *dich* kennt", "Antwortet mit deinen Daten und merkt sich alles."),
        ("Dein *Plan* passt sich an", "Wiegen; Tempo halten, schneller oder langsamer."),
        ("*Restkalorien* im Blick", "Widgets für Home- und Sperrbildschirm."),
        ("30 Tage *Ergebnisgarantie*", "Plan befolgt, zu wenig Ergebnis: erste Zahlung zurück."),
        ("Gemeinsam statt *allein*", "Private Gruppe gründen, Freunde per Link einladen."),
    ],
}
# The stub answers in Turkish whatever the language, so these two pictures mix languages until the real model runs.
STUB_TURKISH = {"plate", "chat"}

CSS = f"""
@font-face {{ font-family: Inter; font-weight: 400; src: url('{(FONTS / "400Regular/Inter_400Regular.ttf").as_uri()}'); }}
@font-face {{ font-family: Inter; font-weight: 700; src: url('{(FONTS / "700Bold/Inter_700Bold.ttf").as_uri()}'); }}
html, body {{ margin: 0; background: #0F1110; font-family: Inter, sans-serif; }}
"""


def chrome(html, out, w, h):
    with tempfile.TemporaryDirectory() as d:
        page = pathlib.Path(d) / "p.html"
        page.write_text(html, encoding="utf-8")
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                        "--force-device-scale-factor=1", "--virtual-time-budget=3000", f"--window-size={w},{h}",
                        f"--screenshot={out}", page.as_uri()], check=True, capture_output=True)
    img = Image.open(out).convert("RGB")  # no alpha channel (App Store)
    if img.size != (w, h):  # headless Chrome can add a strip; keep the top left
        img = img.crop((0, 0, w, h))
    img.save(out)


def mark(text):
    a, b, c = text.split("*")
    return f'{a}<span style="color:#A3E635">{b}</span>{c}'


def framed(platform, lang, i):
    w, h = SIZES[platform]
    head, sub = TEXT[lang][i]
    assert len(head.replace("*", "")) <= 30, head
    raw = HERE / "raw" / platform / lang / f"{i + 1:02d}-{NAMES[i]}.png"
    name = f"{i + 1:02d}-{NAMES[i]}" + ("_stub-turkish-text" if NAMES[i] in STUB_TURKISH and lang != "tr" else "")
    out = HERE / platform / lang / f"{name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    band = round(h * 0.215)
    shot_h = h - band - round(h * 0.03)
    shot_w = round(shot_h * 1206 / 2622) if platform == "ios" else round(shot_h * 1080 / 2400)
    html = f"""<style>{CSS}</style>
<div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;background:#0F1110">
  <div style="position:absolute;left:{round(w*.07)}px;right:{round(w*.07)}px;top:{round(h*.03)}px;height:{band - round(h*.03)}px;text-align:center;display:flex;flex-direction:column;justify-content:center">
    <div style="font-weight:700;font-size:{round(w*.072)}px;line-height:1.08;text-wrap:balance;letter-spacing:-0.02em;color:#fff">{mark(head)}</div>
    <div style="margin-top:{round(h*.011)}px;font-weight:400;font-size:{round(w*.036)}px;line-height:1.3;text-wrap:balance;color:#9CA3A0">{sub}</div>
  </div>
  <img src="{raw.as_uri()}" style="position:absolute;left:{(w - shot_w) // 2}px;top:{band}px;width:{shot_w}px;height:{shot_h}px;border-radius:{round(w*.05)}px;border:2px solid #2A302D;box-sizing:border-box">
</div>"""
    chrome(html, out, w, h)
    return out


def play_assets():
    icon = (ROOT / "mobile/assets/icon.svg").as_uri()
    out = HERE / "play"
    out.mkdir(exist_ok=True)
    chrome(f'<style>{CSS}</style><img src="{icon}" style="display:block;width:512px;height:512px">', out / "icon-512.png", 512, 512)
    chrome(f"""<style>{CSS}</style>
<div style="width:1024px;height:500px;display:flex;align-items:center;justify-content:center;gap:56px;background:#0F1110">
  <img src="{icon}" style="width:260px;height:260px;border-radius:58px">
  <div><div style="font-weight:700;font-size:112px;line-height:1;letter-spacing:-0.04em;color:#F4F5F4">Dilim <span style="color:#A3E635">AI</span></div>
  <div style="margin-top:18px;font-weight:400;font-size:34px;color:#9CA3A0">Sana özel yapay zekâ diyetisyen</div></div>
</div>""", out / "feature-graphic.png", 1024, 500)


def check():
    bad, n = [], 0
    for platform, size in SIZES.items():
        for f in sorted((HERE / platform).glob("*/*.png")):
            n += 1
            im = Image.open(f)
            if im.size != size or im.mode != "RGB":
                bad.append((f, im.size, im.mode))
    for f, size in (("play/icon-512.png", (512, 512)), ("play/feature-graphic.png", (1024, 500))):
        n += 1
        im = Image.open(HERE / f)
        if im.size != size or im.mode != "RGB":
            bad.append((f, im.size, im.mode))
    print(n, "files checked;", "all sizes right" if not bad else f"WRONG: {bad}")
    return not bad


if __name__ == "__main__":
    for platform in SIZES:
        for lang in TEXT:
            for i in range(8):
                if (HERE / "raw" / platform / lang / f"{i + 1:02d}-{NAMES[i]}.png").exists():
                    print(framed(platform, lang, i))
    play_assets()
    sys.exit(0 if check() else 1)
